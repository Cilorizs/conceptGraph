import { SvelteSet } from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph} from "./canvas/graph/ConceptGraph";
import {NodeHTMLElementDrawer} from "./canvas/NodeHTMLElementDrawer";

export let global = $state({
    /** What `loadDatabase` returns, then modified by the user.
     * @type {any} */
    data : undefined,
    lastNodeIdClicked : undefined,
    showEditor : false,
    selectedNode : { sources : new SvelteSet(), targets : new SvelteSet() },
    editedNode : undefined,
    editorData : "",
    editedNodeType : "text",
    isSimulationToggled : true,
    configuration : '2d',
    backLabel : '',
    /** Changes with the settings of the configurations, which are not reactive. */
    settingRevision : 0,
    subgraphMode : 'below',
    /** Whether a node shows that an image or a sound of another site was not loaded. */
    isMediaBlocked : false,
})

export let nodeHTMLElementDrawer = new NodeHTMLElementDrawer();
export let conceptGraph = new ConceptGraph(nodeHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();
