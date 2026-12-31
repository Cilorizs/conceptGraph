<script lang="ts">
    import { conceptGraph, global } from "./global.svelte.js";
    import { startHistory } from "./canvas/undo.js";
    import { watchExternalMedia } from "./canvas/externalMedia";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";
    import Sidebar from "./Sidebar.svelte";
    import TopBar from "./TopBar.svelte";

    let { data } = $props();
    global.data = data;
    conceptGraph.loadConfigurations(data.configurations);
    startHistory();
    watchExternalMedia(data.database.id, () => { global.isMediaBlocked = true; });

    let panelOpen = $state(true);
</script>

<div class="fixed inset-0 flex flex-col">
    <TopBar bind:panelOpen/>
    <div class="flex min-h-0 flex-1">
        <!-- Hidden rather than removed, to keep its settings. -->
        <div class={panelOpen ? "flex" : "hidden"}><Sidebar/></div>
        <Canvas/>
    </div>
</div>
<Editor/>
