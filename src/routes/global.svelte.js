import {SvelteSet} from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph} from "./canvas/ConceptGraph";
import {GraphHTMLElementDrawer} from "./canvas/GraphHTMLElementDrawer";

export let global = $state({
    selectedNode : {
        sources : new SvelteSet(),
        targets : new SvelteSet()
    },
    lastNodeIdClicked : undefined,
    showEditor : false,
    editingClass : false,
    editedClass : undefined,
    editorData : "",
    editedNodeType : "text",
    editedNode : undefined,
    isSimulationToggled : true,
})

export let graphData = {};
export let graphHTMLElementDrawer = new GraphHTMLElementDrawer();
export let conceptGraph = new ConceptGraph(graphHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();

export function getNodeLvl(nodeId){
    console.log(nodeId);
    return graphData.nodes.find(node => node.id == nodeId).lvl;
}
