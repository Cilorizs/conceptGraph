import {SvelteSet} from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph} from "./canvas/ConceptGraph";
import {GraphHTMLElementDrawer} from "./canvas/GraphHTMLElementDrawer";

export let global = $state({
    data : undefined,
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

export let graphHTMLElementDrawer = new GraphHTMLElementDrawer();
export let conceptGraph = new ConceptGraph(graphHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();

export function getNodeLvl(nodeId){
        return global.data.nodes.find(node => node.id == nodeId).lvl;
}
