<script lang="ts">
    import {  global } from "./global.svelte.js";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";
    import Sidebar from "./Sidebar.svelte";

    let { data } = $props();
    global.data = data;
</script>

<Sidebar></Sidebar>
<Editor></Editor>
<Canvas></Canvas>
