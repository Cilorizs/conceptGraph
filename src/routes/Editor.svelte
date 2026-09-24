<script lang="ts">
    import { global } from "./global.svelte.js";
    import { stopEditing , updateEditedNodeData} from "./canvas/nodeEditing.js";

    let textarea : HTMLTextAreaElement;
</script>

<div style:display={global.showEditor ? "block" : "none"} id="modal">
    <div id="editor">
        <textarea bind:this={textarea} id="textareaEditor">{global.editorData}</textarea>
        <button onclick={() => {updateEditedNodeData(textarea.value);stopEditing();}}>Valider</button>
        <button onclick={() => {stopEditing();}}>Annuler</button>
    </div>
</div>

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
        border: solid medium black;
        background-color: rgb(255,255,255,0.2);
        border-radius: 10px;
        margin: 10% auto;
        width: 80%;
        height: 40vw;
    }

    #textareaEditor{
        display: block;
        width: 80%;
        height: 300px;
        margin-left: 10%;
        margin-right: auto;
        margin-top: 10%;
        margin-right: auto;
    }
</style>

