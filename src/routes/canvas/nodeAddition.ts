import { DEFAULT_CLASS } from "$lib/db/classStyle";
import type { Node } from "$lib/db/schema";
import { conceptGraph, global, pendingModifStorer} from "../global.svelte";
import { makeLinks } from "./links";
import {startEditing} from "./nodeEditing";
import {clearSelectedSource, toggleSource} from "./nodeSelection";

export function addNode(){
    let id = ++global.data.sqliteSequence[0].seq;
    let node : Node = {id : id, type : "text", data: "", lvl: 4, class: DEFAULT_CLASS};
    let newLength = global.data.nodes.push(node);
    let nodeIndex = newLength - 1;
    pendingModifStorer.addNode(id);

    if(global.selectedNode.sources.size != 0){
        let [firstSelected] = global.selectedNode.sources;
        global.data.nodes[nodeIndex].lvl = Math.max(0, (firstSelected.lvl ?? 1) - 1);
        makeLinks(global.selectedNode.sources, [global.data.nodes[nodeIndex]]);
    }
    else
        conceptGraph.update(global.data);

    clearSelectedSource();
    toggleSource(global.data.nodes[nodeIndex]);
    // A new node takes the last type used.
    startEditing(global.data.nodes[nodeIndex], global.editedNodeType);
}
