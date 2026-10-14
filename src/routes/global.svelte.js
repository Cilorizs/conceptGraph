import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph} from "./canvas/ConceptGraph";
import {GraphHTMLElementDrawer} from "./canvas/GraphHTMLElementDrawer";

export let global = $state({
    lastNodeIdClicked : undefined,
    showEditor : false,
    editingClass : false,
    editedNode : undefined,
    editedClass : undefined,
    editorData : "",
    editedNodeType : "text",
    isSimulationToggled : true,
})

export let graphData = {};
export let selectedNode = { sources : new Set(), targets : new Set() };
export let graphHTMLElementDrawer = new GraphHTMLElementDrawer();
export let conceptGraph = new ConceptGraph(graphHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();

export function getNodeLvl(nodeId){
    return graphData.nodes.find(node => node.id == nodeId).lvl;
}

