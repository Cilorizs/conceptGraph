import type { Class, Node } from "$lib/db/schema";
import { conceptGraph, global } from "../global.svelte";
import { unselect } from "./nodeSelection";

/** The levels shown. A null end has no limit: it also shows the levels that do not exist yet. */
export type LevelRange = { min : number | null, max : number | null };

/** Where the browser remembers what is hidden, and of which database. */
const HIDDEN_KEY = "hiddenClasses";

export const isClassHidden = ({ class : name } : Pick<Node, "class">) => name !== null && global.hiddenClasses.has(name);

export function isLevelHidden({ lvl } : Pick<Node, "lvl">){
    const { min, max } = global.levelRange, level = lvl ?? 1;
    return (min !== null && level < min) || (max !== null && level > max);
}

/** Whether a node is left out of the graph. It stays in the database, and keeps its place. */
export const isNodeHidden = (node : Pick<Node, "class" | "lvl">) => isClassHidden(node) || isLevelHidden(node);

/** Hides again what was hidden in this database. To call before the graph is drawn. */
export function restoreFilters(){
    conceptGraph.isFiltered = isNodeHidden;
    global.hiddenClasses.clear();
    global.levelRange = { min : null, max : null };
    try {
        const { database, names = [], min, max } = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "{}");
        if(database !== global.data.database.id) return;
        for(const { name } of global.data.classes) if(names.includes(name)) global.hiddenClasses.add(name);
        const toLimit = (value : unknown) => Number.isSafeInteger(value) ? value as number : null;
        global.levelRange = { min : toLimit(min), max : toLimit(max) };
    }
    catch { /* nothing readable: everything is shown */ }
}

/** Hides these classes, and shows all the others. */
export function setHiddenClasses(names : Iterable<string>){
    const wanted = [...names];
    global.hiddenClasses.clear();
    for(const name of wanted) global.hiddenClasses.add(name);
    refreshHiddenNodes();
}

export function toggleClass(name : string){
    setHiddenClasses(global.hiddenClasses.has(name)
        ? [...global.hiddenClasses].filter((other) => other !== name)
        : [...global.hiddenClasses, name]);
}

/** The levels of the nodes, hidden or not, from the lowest. */
export const getLevels = () => [...new Set<number>(global.data.nodes.map(({ lvl } : Node) => lvl ?? 1))].sort((a, b) => a - b);

/** Shows only the nodes from one level to another. An end that hides nothing has no limit. */
export function setLevelRange(min : number, max : number){
    const levels = getLevels();
    global.levelRange = { min : min <= levels[0] ? null : min, max : max >= levels[levels.length - 1] ? null : max };
    refreshHiddenNodes();
}

/** Shows the nodes of this class and level, by changing as little as possible what is hidden. */
export function reveal({ class : name, lvl } : { class : string, lvl : number }){
    const { min, max } = global.levelRange;
    if(!isNodeHidden({ class : name, lvl })) return;
    global.hiddenClasses.delete(name);
    global.levelRange = { min : min === null ? null : Math.min(min, lvl), max : max === null ? null : Math.max(max, lvl) };
    refreshHiddenNodes();
}

/** To call after classes, or the class or the level of some nodes, changed. */
export function refreshHiddenNodes(){
    const known = new Set(global.data.classes.map(({ name } : Class) => name));
    for(const name of [...global.hiddenClasses]) if(!known.has(name)) global.hiddenClasses.delete(name);
    localStorage.setItem(HIDDEN_KEY, JSON.stringify({ database : global.data.database.id, names : [...global.hiddenClasses], ...global.levelRange }));
    // Otherwise the next action would change nodes that the user does not see.
    unselect(isNodeHidden);
    conceptGraph.refilter();
}
