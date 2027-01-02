import { cleanStyle, NEW_CLASS_STYLE, type ClassStyle } from '$lib/db/classStyle';
import type { Node } from '$lib/db/schema';

const TYPES = ['md', 'text', 'latex', 'plot'] as const;
type TextType = (typeof TYPES)[number];

const object = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const list = (items: unknown) => ({ type: 'array', items });
const string = { type: 'string' }, color = { type: 'string', description: '#rrggbb' };
const orNull = (schema: unknown) => ({ anyOf: [schema, { type: 'null' }] });
const type = { type: 'string', enum: TYPES };
const ends = object({ from: string, to: string });

/** What the AI must answer. `readProposal` checks what a schema cannot tell. */
export const PROPOSAL_SCHEMA = object({
    classes: list(object({ name: string, background: color, color, borderColor: color })),
    add: list(object({ id: string, type, level: { type: 'integer' }, class: string, text: string })),
    update: list(object({ id: string, type: orNull(type), level: orNull({ type: 'integer' }), class: orNull(string), text: orNull(string) })),
    remove: list(string),
    link: list(ends),
    unlink: list(ends),
    message: string
});

/** The end of a link: the id of an existing node, or the name of a new one. */
export type End = number | string;
export type Proposal = {
    /** Only the classes that do not exist yet. */
    classes: { name: string; style: ClassStyle }[];
    add: { name: string; type: TextType; lvl: number; class: string; data: string }[];
    update: { id: number; changes: Partial<Pick<Node, 'type' | 'lvl' | 'class' | 'data'>> }[];
    remove: number[];
    link: [End, End][];
    unlink: [End, End][];
    message: string;
};

/** An error told to the user. */
export class ProposalError extends Error { name = 'ProposalError'; }
const refuse = (reason: string): never => { throw new ProposalError(`Réponse inutilisable : ${reason}. Le graphe n'a pas changé.`); };

/** The part of the graph that the answer may be about. */
type Known = { nodes: Pick<Node, 'id' | 'type'>[]; classNames: string[] };

/**
 * Checks the whole answer before anything is applied: it is either entirely usable, or refused.
 * `unfold` puts back the files that were shortened in the texts.
 */
export function readProposal(json: string, known: Known, unfold: (text: string) => string = (text) => text): Proposal {
    let answer: any;
    try {
        answer = JSON.parse(json);
    } catch {
        refuse('elle est incomplète ou mal écrite');
    }
    if (typeof answer !== 'object' || answer === null) refuse('elle est mal écrite');
    const items = (name: string): any[] => Array.isArray(answer[name]) ? answer[name] : refuse(`« ${name} » manque`);
    const text = (value: unknown) => typeof value === 'string' ? value : refuse('un texte manque');
    const level = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0 ? value as number : refuse(`« ${value} » n'est pas un niveau`);
    const textType = (value: unknown) => TYPES.includes(value as TextType) ? value as TextType : refuse(`le type « ${value} » est inconnu`);

    const existing = new Map(known.nodes.map((node) => [String(node.id), node]));
    const find = (id: unknown) => existing.get(String(id)) ?? refuse(`le nœud « ${id} » n'existe pas`);

    const classNames = new Set(known.classNames);
    const classes: Proposal['classes'] = [];
    const addClass = (wanted: unknown, colors?: Record<string, unknown>) => {
        const name = text(wanted).trim() || refuse("une classe n'a pas de nom");
        if (!classNames.has(name)) {
            classNames.add(name);
            classes.push({ name, style: colors ? cleanStyle({ ...NEW_CLASS_STYLE, background: colors.background, color: colors.color, borderColor: colors.borderColor }) : { ...NEW_CLASS_STYLE } });
        }
        return name;
    };
    for (const cls of items('classes')) addClass(cls?.name, cls);

    const names = new Set<string>();
    const add = items('add').map((node): Proposal['add'][number] => {
        const name = text(node?.id);
        if (names.has(name) || existing.has(name)) refuse(`le nœud « ${name} » est ajouté deux fois`);
        names.add(name);
        return { name, type: textType(node.type), lvl: level(node.level), class: addClass(node.class), data: unfold(text(node.text)) };
    });

    const removed = new Set<number>(items('remove').map((id) => find(id).id));
    const updated = new Set<number>();
    const update = items('update').map((node): Proposal['update'][number] => {
        const { id, type } = find(node?.id);
        if (removed.has(id) || updated.has(id)) refuse(`le nœud « ${id} » est changé deux fois`);
        updated.add(id);
        const changes: Proposal['update'][number]['changes'] = {};
        if (node.level !== null) changes.lvl = level(node.level);
        if (node.class !== null) changes.class = addClass(node.class);
        // The others hold a file, which the AI does not see.
        if (TYPES.includes(type as TextType)) {
            if (node.type !== null) changes.type = textType(node.type);
            if (node.text !== null) changes.data = unfold(text(node.text));
        }
        return { id, changes };
    });

    const end = (value: unknown): End => {
        if (names.has(value as string)) return value as string;
        const { id } = find(value);
        return removed.has(id) ? refuse(`le nœud « ${id} » est supprimé mais relié`) : id;
    };
    const link = items('link').map((ends): [End, End] => [end(ends?.from), end(ends?.to)]).filter(([from, to]) => from !== to);
    // The links of a removed node go with it: the answer may list them too.
    const unlink = items('unlink').filter((ends) => ![ends?.from, ends?.to].some((value) => removed.has(Number(value))))
        .map((ends): [End, End] => [end(ends?.from), end(ends?.to)]);
    return { classes, add, update, remove: [...removed], link, unlink, message: typeof answer.message === 'string' ? answer.message : '' };
}
