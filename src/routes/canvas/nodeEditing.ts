import { global, pendingModifStorer, conceptGraph } from "../global.svelte.js";
import type { Node } from "$lib/server/db/schema.js";

export function startEditing(node : Node, type = node.type){
    global.showEditor = true;
    global.editedNodeType = type;
    global.editorData = node.data;
    global.editedNode = node;
    conceptGraph.toggleSimulation(false);
    conceptGraph.toggleControls(false);
}

export function stopEditing(){
    global.showEditor = false; 
    global.lastNodeIdClicked = undefined;
    global.editedNode = undefined;
    conceptGraph.toggleSimulation(global.isSimulationToggled);
    conceptGraph.toggleControls(true);
}

export function updateEditedNodeData(data : string){

    global.editedNode.data = data;
    global.editedNode.type = global.editedNodeType;

    conceptGraph.syncPosition(global.editedNode);
    pendingModifStorer.modifyNode(global.editedNode);
    conceptGraph.updateNode(global.editedNode);
}

function updateNodeLvl(node : Node, lvl : number){
    node.lvl = lvl;
    conceptGraph.syncPosition(node);
    pendingModifStorer.modifyNode(node)
    conceptGraph.updateNodeSize(node.id);
    conceptGraph.updateForce();
}

export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
}
