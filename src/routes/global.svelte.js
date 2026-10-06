import {SvelteSet} from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";

export let global = $state({
    data : undefined,
    conceptGraph : undefined,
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

export let pendingModifStorer = new PendingModifStorer();

export function getNodeLvl(nodeId){
        return global.data.nodes.find(node => node.id == nodeId).lvl;
}

