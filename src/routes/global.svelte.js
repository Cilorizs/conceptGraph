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
    editorData : "",
    editedNode : undefined,
})

export let pendingModifStorer = new PendingModifStorer();
