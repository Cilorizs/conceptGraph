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

/** Whether a node is not in the subgraph that is shown alone, if any. */
export const isOutsideSubgraph = ({ id } : Pick<Node, "id">) => global.subgraphNodes !== null && !global.subgraphNodes.has(id);

/** What the filters look at. */
type Filtered = Pick<Node, "id" | "class" | "lvl">;

/** Whether a node is left out of the graph. It stays in the database, and keeps its place. */
export const isNodeHidden = (node : Filtered) => isOutsideSubgraph(node) || isClassHidden(node) || isLevelHidden(node);

/** Hides again what was hidden in this database. To call before the graph is drawn. */
export function restoreFilters(){
    conceptGraph.isFiltered = isNodeHidden;
    global.hiddenClasses.clear();
    global.levelRange = { min : null, max : null };
    global.subgraphStarts = [];
    global.subgraphNodes = null;
    try {
        const { database, names = [], min, max, subgraph } = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "{}");
        if(database !== global.data.database.id) return;
        for(const { name } of global.data.classes) if(names.includes(name)) global.hiddenClasses.add(name);
        const toLimit = (value : unknown) => Number.isSafeInteger(value) ? value as number : null;
        global.levelRange = { min : toLimit(min), max : toLimit(max) };
        const known = new Set(global.data.nodes.map(({ id } : Node) => id));
        const starts = subgraph?.starts.filter((id : number) => known.has(id));
        if(!starts?.length) return;
        global.subgraphStarts = starts;
        global.subgraphAdded = subgraph.added;
        global.subgraphNodes = new Set<number>([...starts, ...subgraph.nodes]);
        conceptGraph.holdLayout();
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

/** Shows these nodes, which may not be in the graph yet, by changing as little as possible what is hidden. */
export function reveal(nodes : Filtered[]){
    const hidden = nodes.filter(isNodeHidden);
    if(!hidden.length) return;
    for(const { class : name } of hidden) if(name !== null) global.hiddenClasses.delete(name);
    const { min, max } = global.levelRange, levels = hidden.map(({ lvl }) => lvl ?? 1);
    global.levelRange = { min : min === null ? null : Math.min(min, ...levels), max : max === null ? null : Math.max(max, ...levels) };
    if(global.subgraphNodes){
        const added = hidden.filter(isOutsideSubgraph).map(({ id }) => id);
        global.subgraphAdded = [...global.subgraphAdded, ...added];
        global.subgraphNodes = new Set([...global.subgraphNodes, ...added]);
    }
    refreshHiddenNodes();
}

/** To call after classes, or the class or the level of some nodes, changed. */
export function refreshHiddenNodes(){
    const known = new Set(global.data.classes.map(({ name } : Class) => name));
    for(const name of [...global.hiddenClasses]) if(!known.has(name)) global.hiddenClasses.delete(name);
    const subgraph = global.subgraphNodes ? { starts : global.subgraphStarts, nodes : [...global.subgraphNodes], added : global.subgraphAdded } : undefined;
    localStorage.setItem(HIDDEN_KEY, JSON.stringify({ database : global.data.database.id, names : [...global.hiddenClasses], ...global.levelRange, subgraph }));
    // Otherwise the next action would change nodes that the user does not see.
    unselect(isNodeHidden);
    conceptGraph.refilter();
}
