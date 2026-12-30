import { conceptGraph, global, pendingModifStorer} from "../global.svelte";
import { makeLinks } from "./links";
import {startEditing} from "./nodeEditing";
import {clearSelectedSource, toggleSource} from "./nodeSelection";

export function addNode(){
    let id = ++global.data.sqliteSequence[0].seq;
    let node = {id : id, type : "text", data: "", lvl: 4, class: "default"};
    let newLength = global.data.nodes.push(node);
    let nodeIndex = newLength - 1;
    pendingModifStorer.addNode(id);

    if(global.selectedNode.sources.size != 0){
        let firstSelected = global.selectedNode.sources.values().next().value;
        conceptGraph.syncPosition(firstSelected);
        global.data.nodes[nodeIndex].x = firstSelected.x+10;
        global.data.nodes[nodeIndex].y = firstSelected.y+10;
        global.data.nodes[nodeIndex].z = firstSelected.z+10;
        global.data.nodes[nodeIndex].lvl = firstSelected.lvl-1;
        makeLinks(global.selectedNode.sources, [global.data.nodes[nodeIndex]]);
    }
    else
        conceptGraph.update(global.data);

    clearSelectedSource();
    toggleSource(global.data.nodes[nodeIndex]);
    // A new node takes the last type used.
    startEditing(global.data.nodes[nodeIndex], global.editedNodeType);
}
