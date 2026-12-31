<script lang="ts">
    import type { Node } from "$lib/db/schema";
    import { global } from "./global.svelte";
    import { stopEditing , updateEditedNodeData} from "./canvas/nodeEditing.js";
    import Dialog from "./ui/Dialog.svelte";

    const types : [Node["type"], string][] = [["md", "Markdown"], ["text", "Texte"], ["latex", "LaTeX"], ["img", "Image"], ["audio", "Audio"], ["3dgs", "3DGS"]];

    let textarea : HTMLTextAreaElement | undefined = $state();

    function submit(){
        updateEditedNodeData(textarea!.value);
        stopEditing();
    }
</script>

{#if global.showEditor}
<Dialog title="Modifier le nœud" onsubmit={submit} oncancel={stopEditing}>
    <div class="ui-group">
        {#each types as [type, name]}
            <button type="button" class="ui-btn" aria-pressed={global.editedNodeType === type} onclick={() => global.editedNodeType = type}>{name}</button>
        {/each}
    </div>
    <textarea bind:this={textarea} id="textareaEditor" class="ui-field flex-1 resize-none font-mono" aria-label="Contenu du nœud" value={global.editorData}></textarea>
</Dialog>
{/if}
