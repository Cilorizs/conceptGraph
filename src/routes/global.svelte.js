import { SvelteSet } from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph} from "./canvas/graph/ConceptGraph";
import {NodeHTMLElementDrawer} from "./canvas/NodeHTMLElementDrawer";

export let global = $state({
    data : undefined,
    lastNodeIdClicked : undefined,
    showEditor : false,
    selectedNode : { sources : new SvelteSet(), targets : new SvelteSet() },
    editedNode : undefined,
    editorData : "",
    editedNodeType : "text",
    isSimulationToggled : true,
    configuration : '2d',
    canGoBack : false,
})

export let nodeHTMLElementDrawer = new NodeHTMLElementDrawer();
export let conceptGraph = new ConceptGraph(nodeHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();
