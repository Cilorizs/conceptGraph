export let global = $state({
    data : undefined,
    conceptGraph : undefined,
    selectedNode : {
        sources : new Set(),
        targets : new Set()
    },
    lastNodeIdClicked : undefined,
    showEditor : false,
    editorData : "",
    editedNode : undefined
})
