import { global, pendingModifStorer, conceptGraph } from "../global.svelte";
import type { Node } from "$lib/db/schema.js";
import { refreshSubgraph } from "./subgraph";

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

export const MAX_LEVEL = 12;

function updateNodeLvl(node : Node, lvl : number){
    node.lvl = lvl;
    pendingModifStorer.modifyNode(node)
    conceptGraph.updateNodeLevel(node.id);
}

export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
    refreshSubgraph(); // it depends on the levels
}

/** Moves each selected node up or down from its own level, unlike `updateSelectedNodesLvl` which gives them all the same. */
export function shiftSelectedNodesLvl(step : number){
    for(const node of global.selectedNode.sources){
        const lvl = node.lvl ?? 1, shifted = Math.min(MAX_LEVEL, Math.max(0, lvl + step));
        if(shifted !== lvl) updateNodeLvl(node, shifted);
    }
    refreshSubgraph();
}
