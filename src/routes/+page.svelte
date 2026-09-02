<script lang="ts">
    import { global } from "./global.svelte.js";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";

    let { data } = $props();
    global.data = data;
    $inspect(global.pendingModification);
</script>

<Editor></Editor>
<Canvas></Canvas>
<button onclick={() => global.showEditor = !global.showEditor}>switch</button>
