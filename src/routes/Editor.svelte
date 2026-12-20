<script lang="ts">
    import { global } from "./global.svelte.js";
    import { stopEditing , updateEditedNodeData} from "./canvas/nodeEditing.js";

    let textarea : HTMLTextAreaElement;

    let types = ["md","text","latex","img","audio", "3dgs"];
</script>

<style>
    #modal {
        position: fixed;
        background-color: rgba(0,0,0,0.5);
        left: 0;
        right: 0;
        width: 100%;
        height: 100%;
        z-index: 30;
    }

    #editor {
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
        <div class="grid grid-flow-col grid-rows-1 gap-1 border-2">
        {#each types as type}
            <button onclick={()=> {global.editedNodeType = type;}} class="bg-amber-50" class:bg-blue-500={global.editedNodeType==type} >{type}</button>
        {/each}
        </div>
        <div class="grid grid-flow-col grid-rows-1 gap-1 border-2">
            <button class="bg-amber-50" onclick={() => {updateEditedNodeData(textarea.value);stopEditing();}}>Valider</button>
            <button class="bg-amber-50" onclick={() => {stopEditing();}}>Annuler</button>
        </div>
    </div>
</div>
