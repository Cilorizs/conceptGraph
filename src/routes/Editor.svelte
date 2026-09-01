<script lang="ts">
    import { global } from "./global.svelte.js";

    let textarea : HTMLTextAreaElement;


    function closeEditor(){
        global.showEditor = false; 
        global.editedNode = undefined;
    }
    function updateNodeData(){
        global.editedNode.data = textarea.value;
        global.conceptGraph.update();
        global.editedNode = undefined;
    }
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
        border: solid medium black;
        background-color: blue;
        margin: 10% auto;
        width: 80%;
    }
</style>

<div style:display={global.showEditor ? "block" : "none"} id="modal">
    <div id="editor">
        <textarea bind:this={textarea}>{global.editorData}</textarea>
        <button onclick={() => {updateNodeData();closeEditor();}}>Valider</button>
        <button onclick={() => {closeEditor();}}>Annuler</button>
    </div>
</div>
