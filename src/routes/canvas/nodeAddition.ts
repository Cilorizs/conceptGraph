import { conceptGraph, global , graphData, graphHTMLElementDrawer, pendingModifStorer} from "../global.svelte";
import { makeLinks } from "./links";
import {startEditing} from "./nodeEditing";
import {clearSelectedSource, toggleSource} from "./nodeSelection";

export function addNode(){
    let id = ++graphData.sqliteSequence[0].seq;
    let node = {id : id, type : "text", data: "", lvl: 4, class: "default"};
    let newLength = graphData.nodes.push(node);
    let nodeIndex = newLength - 1;
    pendingModifStorer.addNode(id);

    graphHTMLElementDrawer.addHTMLElement(graphData.nodes[nodeIndex]);
    conceptGraph.update(graphData);
    //conceptGraph.addNode(graphData.nodes[nodeIndex]);
    //conceptGraph.addNodeAndLinks(graphData.nodes[nodeIndex], []);
    if(global.selectedNode.sources.size != 0) makeLinks(global.selectedNode.sources, [graphData.nodes[nodeIndex]]);
    clearSelectedSource();
    toggleSource(graphData.nodes[nodeIndex]);
    startEditing(graphData.nodes[nodeIndex]);
}
