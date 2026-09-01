<script lang="ts">
    let { data } = $props();

    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";
    import { global } from "./global.svelte.js";
</script>

<Editor></Editor>
<Canvas {data}></Canvas>
<button onclick={() => global.showEditor = !global.showEditor}>switch</button>
