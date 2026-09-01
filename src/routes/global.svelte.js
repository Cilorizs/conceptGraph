export let global = $state({
    data : undefined,
    conceptGraph : undefined,
    selectedNode : {
        sources : new Set(),
        targets : new Set()
    },
    showEditor : false,
    editorData : "",
    editedNode : undefined
})
