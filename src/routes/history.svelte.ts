import { getDefinition, type ConfigurationId } from '$lib/configurations';
import type { Class, Node } from '$lib/db/schema';

/** The type and data are never edited, but a link that comes back must be the same. */
export type PlainLink = { source : number, target : number, type : string, data : string | null };
/** Of one configuration. */
export type Setting = { id : ConfigurationId, key : string, value : number };
type Items = { nodes : Node, links : PlainLink, classes : Class, settings : Setting };
export type Kind = keyof Items;
export type Key = number | string;
/** Undefined where the item does not exist. */
type Change<Item> = { before? : Item, after? : Item };
type Changes = { [K in Kind] : Map<Key, Change<Items[K]>> };
export type Entry = Changes & { label : string, time : number };
/** The links hold the ids of their nodes, or the nodes themselves once drawn. */
type GraphData = { nodes : Node[], links : { source : number | Node, target : number | Node, type : string, data : string | null }[], classes : Class[], settings : Setting[] };

const KINDS : Kind[] = ['nodes', 'links', 'classes', 'settings'];
const MAX_ENTRIES = 100;
/** Milliseconds between two moves of a slider that are undone together. */
const SAME_GESTURE = 1000;

const idOf = (end : number | Node) => typeof end === 'object' ? end.id : end;
export const linkKey = (source : number | Node, target : number | Node) => `${idOf(source)},${idOf(target)}`;

export const settingKey = (id : ConfigurationId, key : string) => `${id} ${key}`;

const readers : { [K in Kind] : (data : GraphData) => Iterable<[Key, () => Items[K]]> } = {
    nodes : ({ nodes }) => nodes.map((node) => [node.id, () => ({ ...node })]),
    links : ({ links }) => links.map(({ source, target, type, data }) =>
        [linkKey(source, target), () => ({ source : idOf(source), target : idOf(target), type, data })]),
    classes : ({ classes }) => classes.map((cls) => [cls.name, () => ({ ...cls })]),
    settings : ({ settings }) => settings.map((setting) => [settingKey(setting.id, setting.key), () => setting])
};

const isSame = (a : unknown, b : unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What the user changed in the nodes, links, classes and settings, to go back and forth. It is told which items
 * may have changed and compares them with the last known state, so that no action has to describe itself.
 */
export class GraphHistory {
    undone : Entry[] = $state.raw([]);
    done : Entry[] = $state.raw([]);
    private known : { [K in Kind] : Map<Key, Items[K]> } = { nodes : new Map(), links : new Map(), classes : new Map(), settings : new Map() };
    private touched : Record<Kind, Set<Key>> = { nodes : new Set(), links : new Set(), classes : new Set(), settings : new Set() };

    /** Starts again from this state, with nothing to undo. */
    start(data : GraphData){
        for(const kind of KINDS){
            this.known[kind] = new Map([...readers[kind](data)].map(([key, read]) => [key, read()])) as any;
            this.touched[kind].clear();
        }
        this.done = [];
        this.undone = [];
    }

    touch(kind : Kind, key : Key){ this.touched[kind].add(key); }

    /** Makes one entry of everything that changed since the last call. With a label, it is never part of another gesture. */
    commit(data : GraphData, time = Date.now(), label? : string){
        const changes = Object.fromEntries(KINDS.map((kind) => [kind, this.compare(kind, data)])) as Changes;
        if(isEmpty(changes)) return;
        const last = this.done.at(-1);
        const isContinued = !label && last && !this.undone.length && continues(last, changes, time);
        const merged = isContinued ? merge(last, changes) : changes;
        const others = isContinued ? this.done.slice(0, -1) : this.done;
        this.done = isEmpty(merged) ? others : [...others, { ...merged, label : label ?? describe(merged), time : label ? 0 : time }].slice(-MAX_ENTRIES);
        this.undone = [];
    }

    /** The entry to revert, which then becomes the next one to redo. */
    undo(){
        const entry = this.done.at(-1);
        if(!entry) return;
        this.done = this.done.slice(0, -1);
        this.undone = [...this.undone, entry];
        this.know(entry, 'before');
        return entry;
    }

    /** Like `undo`, but the entry cannot be redone. */
    discard(){
        const entry = this.undo();
        this.undone = this.undone.slice(0, -1);
        return entry;
    }

    redo(){
        const entry = this.undone.at(-1);
        if(!entry) return;
        this.undone = this.undone.slice(0, -1);
        // Closed: what comes next is another gesture.
        this.done = [...this.done, { ...entry, time : 0 }];
        this.know(entry, 'after');
        return entry;
    }

    private compare<K extends Kind>(kind : K, data : GraphData){
        const changes = new Map<Key, Change<Items[K]>>(), touched = this.touched[kind], known = this.known[kind];
        if(!touched.size) return changes;
        const current = new Map<Key, Items[K]>();
        for(const [key, read] of readers[kind](data)) if(touched.has(key)) current.set(key, read());
        for(const key of touched){
            const before = known.get(key), after = current.get(key);
            if(isSame(before, after)) continue;
            changes.set(key, { before, after });
            if(after) known.set(key, after);
            else known.delete(key);
        }
        touched.clear();
        return changes;
    }

    private know(entry : Entry, side : 'before' | 'after'){
        for(const kind of KINDS)
            for(const [key, change] of entry[kind]){
                const item = change[side];
                if(item) (this.known[kind] as Map<Key, unknown>).set(key, item);
                else this.known[kind].delete(key);
            }
    }
}

const isEmpty = (changes : Changes) => KINDS.every((kind) => !changes[kind].size);

/** Whether only this property of existing items changed. */
function onlyChanges<Item extends object>(changes : Map<Key, Change<Item>>, property : keyof Item){
    return [...changes.values()].every(({ before, after }) => before && after && isSame({ ...before, [property] : null }, { ...after, [property] : null }));
}

/** Whether the changes belong to the gesture of the last entry: a slider still moving, or the text of a node just added. */
function continues(last : Entry, next : Changes, time : number){
    const hasSameItems = KINDS.every((kind) => last[kind].size === next[kind].size && [...next[kind].keys()].every((key) => last[kind].has(key)));
    const isSlider = ({ nodes, links, classes } : Changes) => !links.size && !classes.size && onlyChanges(nodes, 'lvl');
    if(time - last.time < SAME_GESTURE && hasSameItems && isSlider(last) && isSlider(next)) return true;

    if(next.links.size || next.classes.size || next.settings.size) return false;
    return [...next.nodes.keys()].every((key) => {
        const added = last.nodes.get(key);
        return added && !added.before && added.after && !added.after.data && next.nodes.get(key)!.after;
    });
}

function merge(last : Changes, next : Changes) : Changes {
    return Object.fromEntries(KINDS.map((kind) => {
        const merged = new Map<Key, Change<unknown>>(last[kind]);
        for(const [key, { after }] of next[kind]){
            const before = last[kind].get(key)?.before;
            if(isSame(before, after)) merged.delete(key);
            else merged.set(key, { before, after });
        }
        return [kind, merged];
    })) as Changes;
}

const quantity = (n : number, name : string) => n === 1 ? `d'un ${name}` : `de ${n} ${name}s`;

/** Names the changes for the user, by the largest thing they touch. */
function describe({ nodes, links, classes, settings } : Changes){
    const [setting] = settings.values();
    if(setting){
        const { id, key } = setting.after!, { label, settings : definitions } = getDefinition(id);
        return `réglage « ${definitions.find((definition) => definition.key === key)?.label ?? key} »` + (settings.size > 1 ? '' : ` de la vue ${label}`);
    }
    const split = <Item>(changes : Map<Key, Change<Item>>) => {
        const all = [...changes.values()];
        return { added : all.filter(({ before }) => !before), removed : all.filter(({ after }) => !after) };
    };
    const cls = split(classes), node = split(nodes), link = split(links);
    if(cls.added.length && cls.removed.length) return `nom de la classe « ${cls.added[0].after!.name} »`;
    if(cls.added.length) return `création de la classe « ${cls.added[0].after!.name} »`;
    if(cls.removed.length) return `suppression de la classe « ${cls.removed[0].before!.name} »`;
    if(classes.size) return onlyChanges(classes, 'position') ? 'ordre des classes' : `style de la classe « ${[...classes.keys()][0]} »`;
    if(node.added.length) return `ajout ${quantity(node.added.length, 'nœud')}`;
    if(node.removed.length) return `suppression ${quantity(node.removed.length, 'nœud')}`;
    if(nodes.size) return `${onlyChanges(nodes, 'lvl') ? 'niveau' : onlyChanges(nodes, 'class') ? 'classe' : 'contenu'} ${quantity(nodes.size, 'nœud')}`;
    return `${link.removed.length ? link.added.length ? 'changement' : 'suppression' : 'ajout'} ${quantity(links.size, 'lien')}`;
}
