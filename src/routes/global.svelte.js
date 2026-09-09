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
            modify : new SvelteMap(),
        },
        links : {
            add : new SvelteSet(),
            remove : new SvelteSet(),
            modify : new SvelteMap(),
        },
        classes : {
            add : new SvelteMap(),
            remove : [],
            modify : new SvelteMap(),
        }
    }
})

