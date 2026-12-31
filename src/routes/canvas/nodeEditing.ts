import { global, pendingModifStorer, conceptGraph } from "../global.svelte";
import type { Node } from "$lib/db/schema.js";

export function startEditing(node : Node, type = node.type){
    global.showEditor = true;
    global.editedNodeType = type;
    global.editorData = node.data ?? "";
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
    const node = global.editedNode;
    if(!node) return;
    node.data = data;
    node.type = global.editedNodeType;

    pendingModifStorer.modifyNode(node);
    conceptGraph.updateNode(node);
}

function updateNodeLvl(node : Node, lvl : number){
    node.lvl = lvl;
    pendingModifStorer.modifyNode(node)
    conceptGraph.updateNodeLevel(node.id);
}

export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
}
