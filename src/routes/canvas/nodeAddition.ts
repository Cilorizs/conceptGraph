import { conceptGraph, selectedNode, graphData, graphHTMLElementDrawer, pendingModifStorer} from "../global.svelte";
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
    console.log(node === graphData.nodes[nodeIndex]);
    if(selectedNode.sources.size != 0){
        let firstSelected = selectedNode.sources.values().next().value;
        graphData.nodes[nodeIndex].x = firstSelected.x+10;
        graphData.nodes[nodeIndex].y = firstSelected.y+10;
        graphData.nodes[nodeIndex].z = firstSelected.z+10;
        graphData.nodes[nodeIndex].lvl = firstSelected.lvl-1;
        makeLinks(selectedNode.sources, [graphData.nodes[nodeIndex]]);
    }
    else
        conceptGraph.update(graphData);

    clearSelectedSource();
    toggleSource(graphData.nodes[nodeIndex]);
    startEditing(graphData.nodes[nodeIndex]);
}
