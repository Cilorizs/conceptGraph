import { conceptGraph, global , graphHTMLElementDrawer, pendingModifStorer} from "../global.svelte";
import { makeLinks } from "./links";
import {startEditing} from "./nodeEditing";
import {clearSelectedSource, toggleSource} from "./nodeSelection";

export function addNode(){
    let id = ++global.data.sqliteSequence[0].seq;
    let node = {id : id, type : "text", data: "", lvl: 4, class: "default"};
    let newLength = global.data.nodes.push(node);
    let nodeIndex = newLength - 1;
    pendingModifStorer.addNode(id);

    graphHTMLElementDrawer.addHTMLElement(global.data.nodes[nodeIndex]);
    conceptGraph.update(global.data);
    //conceptGraph.addNode(global.data.nodes[nodeIndex]);
    //conceptGraph.addNodeAndLinks(global.data.nodes[nodeIndex], []);
    if(global.selectedNode.sources.size != 0) makeLinks(global.selectedNode.sources, [global.data.nodes[nodeIndex]]);
    clearSelectedSource();
    toggleSource(global.data.nodes[nodeIndex]);
    startEditing(global.data.nodes[nodeIndex]);
}
