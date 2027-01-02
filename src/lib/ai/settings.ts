/** What the browser remembers about the AI. None of it goes in the database: a file received from someone must neither hold a key nor give its own instructions. */
const KEY = 'ai.key', MODEL = 'ai.model', SCOPE = 'ai.scope', INSTRUCTIONS = 'ai.instructions';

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
- Le nombre de niveaux n'est pas limité : il suit la profondeur réelle du sujet.
- Relie chaque concept à ceux dont il dépend directement ou qu'il détaille.
- N'écris que ce dont tu es sûr.`;

/** Kept until the tab is closed or, if the user asks for it, until they forget it. */
export const getKey = () => sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY) ?? '';
export const isKeyRemembered = () => localStorage.getItem(KEY) !== null;

export function setKey(key: string, isRemembered: boolean) {
    forgetKey();
    (isRemembered ? localStorage : sessionStorage).setItem(KEY, key);
}

export function forgetKey() {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
}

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
