/** What the browser remembers about the AI. None of it goes in the database: a file received from someone must not give its own instructions. The key is never saved: see `ai.svelte.ts`. */
const MODEL = 'ai.model', SCOPE = 'ai.scope', INSTRUCTIONS = 'ai.instructions';

/** `inputPrice` is in dollars for a million tokens. `hasFallback`: another model can answer when this one declines. */
export const models = [
    { id: 'claude-opus-5-6', label: 'Claude Opus 5.6', inputPrice: () => 4, hasFallback: true },
    { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6', inputPrice: () => 2, hasFallback: true },
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', inputPrice: (tokens: number) => tokens > 100_000 ? 0.5 : 0.1, hasFallback: false }
] as const;
export type Model = (typeof models)[number];
export type ModelId = Model['id'];

/** What the AI reads of the graph. */
export type Scope = 'graph' | 'subgraph';

export const DEFAULT_INSTRUCTIONS = `Un nœud est un concept : soit une seule proposition vraie (définition, théorème, postulat, implication, égalité…), soit un titre qui regroupe d'autres concepts.

- Écris les propositions en Markdown, avec d'abord leur propre titre, court et unique : « ### Nom du théorème ou de l'objet défini ».
- Une seule proposition par nœud. Préfère beaucoup de petits nœuds à quelques gros.
- Les titres ont leur propre classe.
- Un lien va du nœud qui a besoin vers celui dont il a directement besoin : d'un titre vers ce qu'il regroupe, d'un théorème vers sa démonstration et les définitions qu'il emploie, d'un concept vers ses exemples. Il n'y a jamais de cercle.
- Le niveau d'un nœud vaut 1 + le plus haut niveau parmi ceux vers lesquels il pointe. Le nombre de niveaux n'est pas limité.
- N'écris que ce dont tu es sûr.`;

export const getModel = (id = localStorage.getItem(MODEL)): Model => models.find((model) => model.id === id) ?? models[0];
export const setModel = (id: ModelId) => localStorage.setItem(MODEL, id);

export const getScope = (): Scope => localStorage.getItem(SCOPE) === 'subgraph' ? 'subgraph' : 'graph';
export const setScope = (scope: Scope) => localStorage.setItem(SCOPE, scope);

export const getInstructions = () => localStorage.getItem(INSTRUCTIONS) ?? DEFAULT_INSTRUCTIONS;
/** The example is not saved: whoever keeps it follows its later versions. */
export function setInstructions(text: string) {
    if (text === DEFAULT_INSTRUCTIONS) localStorage.removeItem(INSTRUCTIONS);
    else localStorage.setItem(INSTRUCTIONS, text);
}
