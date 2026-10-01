import { global } from "../global.svelte.js";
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

