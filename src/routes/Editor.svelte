<script lang="ts">
    import { global } from "./global.svelte";
    import { cancelEditing, editableTypes, stopEditing , updateEditedNodeData} from "./canvas/nodeEditing.js";
    import { editedFiles } from "./canvas/embeddedFiles";
    import NodePreview from "./NodePreview.svelte";
    import Dialog from "./ui/Dialog.svelte";

    // The field only knows one kind of line break, and shows a short name for each file held by the text.
    let initialText = $derived(global.editedNode ? editedFiles.fold(global.editorData.replace(/\r\n?/g, "\n")) : "");
    /** Starts again from the text of the node each time the editor opens, even if it is the same as before. */
    let text = $derived((global.editedNode, initialText));
    let fullText = $derived(editedFiles.unfold(text));

    function submit(){
        updateEditedNodeData(fullText);
        stopEditing();
    }

    function hasChanges(){
        if(!global.showEditor) return false;
        if(text !== initialText) return true;
        // The type of a new node is only the last one used.
        return !global.isEditedNodeNew && global.editedNodeType !== global.editedNode?.type;
    }

    function cancel(){
        if(!hasChanges() || confirm("Abandonner les modifications de ce nœud ?")) cancelEditing();
    }

    function warnBeforeLeaving(event : BeforeUnloadEvent){
        if(hasChanges()) event.preventDefault();
    }
</script>

<svelte:window onbeforeunload={warnBeforeLeaving}/>

{#if global.showEditor && global.editedNode}
<Dialog title={global.isEditedNodeNew ? "Nouveau nœud" : "Modifier le nœud"} wide onsubmit={submit} oncancel={cancel}>
    <div class="ui-group">
        {#each editableTypes as [type, name]}
            <button type="button" class="ui-btn" aria-pressed={global.editedNodeType === type} onclick={() => global.editedNodeType = type}>{name}</button>
        {/each}
    </div>
    <div class="panes">
        <textarea bind:value={text} class="ui-field flex-1 resize-none font-mono" aria-label="Contenu du nœud"></textarea>
        <NodePreview node={global.editedNode} text={fullText} type={global.editedNodeType}/>
    </div>
</Dialog>
{/if}

<style>
    .panes { flex: 1; min-height: 0; display: flex; gap: 12px; }
    @media (max-width: 800px) { .panes { flex-direction: column; } }
</style>
