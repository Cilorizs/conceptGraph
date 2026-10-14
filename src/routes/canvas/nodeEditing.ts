import { global, pendingModifStorer, graphHTMLElementDrawer, conceptGraph } from "../global.svelte.js";
import type { Node } from "$lib/server/db/schema.js";

export function startEditing(node : Node){
    global.showEditor = true;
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

    pendingModifStorer.modifyNode(global.editedNode);
    graphHTMLElementDrawer.updateNode(global.editedNode);
}

function updateNodeLvl(node : Node, lvl : number){
    let n = global.data.nodes.find((l) => l.id === node.id);
    console.log(node === n);
    node.lvl = lvl;
    pendingModifStorer.modifyNode(node)
    graphHTMLElementDrawer.updateNodeSize(node.id);
    conceptGraph.updateForce();
}

export function updateSelectedNodesLvl(lvl : number){
    for(const node of global.selectedNode.sources)
        updateNodeLvl(node, lvl);
}
