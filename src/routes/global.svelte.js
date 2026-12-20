import { SvelteSet } from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph3D} from "./canvas/ConceptGraph3D";
import {ConceptGraph2D} from "./canvas/ConceptGraph2D";
import {GraphHTMLElementDrawer} from "./canvas/GraphHTMLElementDrawer";

export let global = $state({
    data : undefined,
    lastNodeIdClicked : undefined,
    showEditor : false,
    selectedNode : { sources : new SvelteSet(), targets : new SvelteSet() },
    editingClass : false,
    editedNode : undefined,
    editedClass : undefined,
    editorData : "",
    editedNodeType : "text",
    isSimulationToggled : true,
})

export let graphHTMLElementDrawer = new GraphHTMLElementDrawer();
export let conceptGraph = new ConceptGraph3D(graphHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();

function findById(arr, targetId) {
    let left = 0;
    let right = arr.length - 1;

    while (left <= right) {
        const mid = Math.floor((left + right) / 2);

        if (arr[mid].id === targetId) {
            return arr[mid];
        }

        if (arr[mid].id < targetId) {
            left = mid + 1;
        } else {
            right = mid - 1;
        }
    }

    return undefined;
}

export function getNodeLvl(nodeId){
    let nodeFound = findById(global.data.nodes, nodeId);

    if(!nodeFound){
        console.log(nodeId);
        return 1;
    }

    return nodeFound.lvl;
}

