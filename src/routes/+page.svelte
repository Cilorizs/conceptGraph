<script lang="ts">
    import { global } from "./global.svelte.js";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";

    let { data } = $props();
    global.data = data;
    global.data.classes.push({name : "default", lvl : 1, style :"border: 1px solid black; min-width: 100px; min-height: 30px; text-color : black; font-width : 20px"});
</script>

<Editor></Editor>
<Canvas></Canvas>
<button onclick={() => global.showEditor = !global.showEditor}>switch</button>
