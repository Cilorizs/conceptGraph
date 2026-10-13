<script lang="ts">
    import {  graphData } from "./global.svelte.js";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";
    import Sidebar from "./Sidebar.svelte";

    let { data } = $props();
    graphData.nodes = data.nodes;
    graphData.links = data.links;
    graphData.classes = data.classes;
    graphData.sqliteSequence = data.sqliteSequence;
</script>

<Sidebar></Sidebar>
<Editor></Editor>
<Canvas></Canvas>
