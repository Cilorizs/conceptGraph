import { global, pendingModifStorer} from "../global.svelte.js";
import {addEditedNodeToModifyModification} from "./postModification.js";
import type { Node } from "$lib/server/db/schema.js";

export function startEditing(node : Node){
    global.showEditor = true;
    global.editedNode = node;
    global.editedNodeType = node.type;
    global.editorData = node.data;
    global.conceptGraph.toggleSimulation(false);
}

export function stopEditing(){
    global.showEditor = false; 
    global.editedNode = undefined;
    global.lastNodeIdClicked = undefined;
    global.conceptGraph.toggleSimulation(global.isSimulationToggled);
}

export function updateEditedNodeData(data : string){
    global.editedNode.data = data;
    global.editedNode.type = global.editedNodeType;

    addEditedNodeToModifyModification();
    global.conceptGraph.updateNodesElementType(global.editedNode);
    global.conceptGraph.update(global.data);
}

function updateNodeLvl(node : Node, lvl : number){
    node.lvl = lvl;
    pendingModifStorer.modifyNode(node)
    global.conceptGraph.updateNodeSize(node.id);
}

export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
}
