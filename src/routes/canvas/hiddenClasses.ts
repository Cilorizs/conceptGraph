import type { Class, Node } from "$lib/db/schema";
import { conceptGraph, global } from "../global.svelte";
import { unselect } from "./nodeSelection";

/** Where the browser remembers the hidden classes, and of which database. */
const HIDDEN_KEY = "hiddenClasses";

/** Whether the class of a node is hidden. Its nodes stay in the database, and keep their place. */
export const isNodeHidden = ({ class : name } : Pick<Node, "class">) => name !== null && global.hiddenClasses.has(name);

/** Hides again what was hidden in this database. To call before the graph is drawn. */
export function restoreHiddenClasses(){
    conceptGraph.isFiltered = isNodeHidden;
    global.hiddenClasses.clear();
    try {
        const { database, names } = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "{}");
        if(database !== global.data.database.id) return;
        for(const { name } of global.data.classes) if(names.includes(name)) global.hiddenClasses.add(name);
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

/** To call after classes, or those of some nodes, changed. */
export function refreshHiddenNodes(){
    const known = new Set(global.data.classes.map(({ name } : Class) => name));
    for(const name of [...global.hiddenClasses]) if(!known.has(name)) global.hiddenClasses.delete(name);
    localStorage.setItem(HIDDEN_KEY, JSON.stringify({ database : global.data.database.id, names : [...global.hiddenClasses] }));
    // Otherwise the next action would change nodes that the user does not see.
    unselect(isNodeHidden);
    conceptGraph.refilter();
}
