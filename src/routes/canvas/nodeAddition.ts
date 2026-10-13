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

    graphHTMLElementDrawer.addHTMLElement(node);
    if(global.selectedNode.sources.size != 0){
        let firstSelected = global.selectedNode.sources.values().next().value;
        node.x = firstSelected.x+10;
        node.y = firstSelected.y+10;
        node.z = firstSelected.z+10;
        node.lvl = firstSelected.lvl-1;
        makeLinks(global.selectedNode.sources, [node]);
    }
    else
        conceptGraph.update(graphData);

    clearSelectedSource();
    toggleSource(node);
    startEditing(node);
}
