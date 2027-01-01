import { global, pendingModifStorer, conceptGraph } from "../global.svelte";
import type { Node } from "$lib/db/schema.js";
import { refreshHiddenNodes } from "./nodeFilters";
import { refreshSubgraph } from "./subgraph";

/** The types offered in the editor. The others of the schema are only displayed, for the databases that already hold some. */
export const editableTypes : [Node["type"], string][] = [["md", "Markdown"], ["text", "Texte"], ["latex", "LaTeX"], ["plot", "Graphe"]];

/** Takes back the addition of the edited node, if it is new. */
let cancelAddition : (() => void) | undefined;

export function startEditing(node : Node, type = node.type, onCancelAddition? : () => void){
    cancelAddition = onCancelAddition;
    global.isEditedNodeNew = onCancelAddition !== undefined;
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

export function cancelEditing(){
    stopEditing();
    cancelAddition?.();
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

/** While the user types, the nodes stay whatever the levels shown: call `refreshHiddenNodes` at the end. */
export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
    refreshSubgraph(); // it depends on the levels
}

/** Moves each selected node up or down from its own level, unlike `updateSelectedNodesLvl` which gives them all the same. */
export function shiftSelectedNodesLvl(step : number){
    for(const node of global.selectedNode.sources){
        const lvl = node.lvl ?? 1, shifted = Math.max(0, lvl + step);
        if(shifted !== lvl) updateNodeLvl(node, shifted);
    }
    refreshHiddenNodes();
    refreshSubgraph();
}
