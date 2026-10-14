import { global, pendingModifStorer, graphHTMLElementDrawer, conceptGraph, nodeEditionPerformer, editedNodeType, graphData } from "../global.svelte.js";
import type { Node } from "$lib/server/db/schema.js";

export function startEditing(node : Node){
    global.showEditor = true;
    nodeEditionPerformer.copyNode(node);
    global.editorData = node.data;
    conceptGraph.toggleSimulation(false);
    conceptGraph.toggleControls(false);
}

export function stopEditing(){
    global.showEditor = false; 
    global.lastNodeIdClicked = undefined;
    conceptGraph.toggleSimulation(global.isSimulationToggled);
    conceptGraph.toggleControls(true);
}

export function updateEditedNodeData(data : string){
    nodeEditionPerformer.modify(data, editedNodeType);

    let editedNode = nodeEditionPerformer.replaceNode();
    let i = graphData.nodes.findIndex((l) => l.id = editedNode.id);
    graphData.nodes[i] = editedNode;

    pendingModifStorer.modifyNode(editedNode);
    graphHTMLElementDrawer.updateNode(editedNode);
}

function updateNodeLvl(node : Node, lvl : number){
    node.lvl = lvl;
    pendingModifStorer.modifyNode(node)
    graphHTMLElementDrawer.updateNodeSize(node.id);
    conceptGraph.updateForce();
}

export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
}
