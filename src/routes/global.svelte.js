import {SvelteMap, SvelteSet} from "svelte/reactivity";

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
    pendingModification : {
        nodes : {
            add : [],
            remove : [],
            modify : [],
        },
        links : {
            add : [],
            remove : [],
            modify : [],
        },
        classes : {
            add : [],
            remove : [],
            modify : [],
        }
    }
})
