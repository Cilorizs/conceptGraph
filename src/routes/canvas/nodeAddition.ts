import { global , pendingModifStorer} from "../global.svelte";
import { makeLinks } from "./links";
import {startEditing} from "./nodeEditing";
import {clearSelectedSource, toggleSource} from "./nodeSelection";

export function addNode(){
    let id = ++global.data.sqliteSequence[0].seq;
    let node = {id : id, type : "text", data: "", tags: "", class: "default"};
    let newLength = global.data.nodes.push(node);
    let nodeIndex = newLength - 1;
    pendingModifStorer.addNode(id);
    global.conceptGraph.update(global.data);
    if(global.selectedNode.sources.size != 0) makeLinks(global.selectedNode.sources, [global.data.nodes[nodeIndex]]);
    clearSelectedSource();
    toggleSource(global.data.nodes[nodeIndex]);
    startEditing(global.data.nodes[nodeIndex]);
}
