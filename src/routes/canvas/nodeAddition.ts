import { DEFAULT_CLASS } from "$lib/db/classStyle";
import type { Node } from "$lib/db/schema";
import { conceptGraph, global, pendingModifStorer} from "../global.svelte";
import { reveal } from "./nodeFilters";
import { makeLinks } from "./links";
import {editableTypes, startEditing} from "./nodeEditing";
import {clearSelectedSource, selectSources, toggleSource} from "./nodeSelection";
import { discardLast } from "./undo";

export function addNode(){
    const sources : Node[] = [...global.selectedNode.sources];
    const id = ++global.data.sqliteSequence[0].seq;
    const lvl = sources.length ? Math.max(0, (sources[0].lvl ?? 1) - 1) : clampToRange(4);
    reveal([{ id, class : DEFAULT_CLASS, lvl }]); // the new node must be seen
    const index = global.data.nodes.push({id, type : "text", data : "", lvl, class : DEFAULT_CLASS}) - 1;
    const node = global.data.nodes[index]; // reactive, unlike what was pushed
    pendingModifStorer.addNode(id);
    pendingModifStorer.modifyNode(node); // its level is not the one of the database

    if(sources.length)
        makeLinks(sources, [node]);
    else
        conceptGraph.update(global.data);

    clearSelectedSource();
    toggleSource(node);
    // A new node takes the last type used, unless it is one that can only be displayed.
    const type = editableTypes.some(([known]) => known === global.editedNodeType) ? global.editedNodeType : "text";
    startEditing(node, type, () => cancelAddition(sources));
}

/** The nearest of the levels shown. */
const clampToRange = (lvl : number) => Math.max(global.levelRange.min ?? lvl, Math.min(global.levelRange.max ?? lvl, lvl));

/** Removes the node just added, and selects again the former sources. */
function cancelAddition(sources : Node[]){
    discardLast();
    if(sources.length === 1) toggleSource(sources[0]); // with its links
    else selectSources(sources, true);
}
