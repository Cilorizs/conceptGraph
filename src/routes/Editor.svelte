<script lang="ts">
    import { global } from "./global.svelte.js";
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
        <textarea>aaaaa</textarea>
        <button onclick={() => global.showEditor = false}>close</button>
    </div>
</div>
