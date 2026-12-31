<script lang="ts">
    import type { Node } from "$lib/db/schema";
    import { global } from "./global.svelte";
    import { cancelEditing, stopEditing , updateEditedNodeData} from "./canvas/nodeEditing.js";
    import Dialog from "./ui/Dialog.svelte";

    const types : [Node["type"], string][] = [["md", "Markdown"], ["text", "Texte"], ["latex", "LaTeX"], ["img", "Image"], ["audio", "Audio"], ["3dgs", "3DGS"]];

    let textarea : HTMLTextAreaElement | undefined = $state();

    function submit(){
        updateEditedNodeData(textarea!.value);
        stopEditing();
    }

    function hasChanges(){
        if(!global.showEditor || !textarea) return false;
        // The field only knows one kind of line break.
        if(textarea.value !== global.editorData.replace(/\r\n?/g, "\n")) return true;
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

{#if global.showEditor}
<Dialog title={global.isEditedNodeNew ? "Nouveau nœud" : "Modifier le nœud"} onsubmit={submit} oncancel={cancel}>
    <div class="ui-group">
        {#each types as [type, name]}
            <button type="button" class="ui-btn" aria-pressed={global.editedNodeType === type} onclick={() => global.editedNodeType = type}>{name}</button>
        {/each}
    </div>
    <textarea bind:this={textarea} id="textareaEditor" class="ui-field flex-1 resize-none font-mono" aria-label="Contenu du nœud" value={global.editorData}></textarea>
</Dialog>
{/if}
