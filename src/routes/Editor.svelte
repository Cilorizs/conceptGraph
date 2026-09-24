<script lang="ts">
    import { global } from "./global.svelte.js";
    import { stopEditing , updateEditedNodeData} from "./canvas/nodeEditing.js";

    let textarea : HTMLTextAreaElement;
</script>

<style>
    #modal {
        position: fixed;
        background-color: rgba(0,0,0,0.5);
        left: 0;
        right: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
    }

    #editor {
        background-color: rgb(255,255,255,0.2);
        border-radius: 10px;
        margin: 10% auto;
        width: 80%;
        height: 40vw;
    }

    #textareaEditor{
        display: block;
        width: 80%;
    }
</style>

<div style:display={global.showEditor ? "block" : "none"} id="modal">
    <div id="editor" class="border-2">
        <textarea bind:this={textarea} id="textareaEditor" class="bg-amber-50 p-2 m-10">{global.editorData}</textarea>
        <button onclick={() => {updateEditedNodeData(textarea.value);stopEditing();}}>Valider</button>
        <button onclick={() => {stopEditing();}}>Annuler</button>
    </div>
</div>
