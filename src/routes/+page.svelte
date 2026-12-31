<script lang="ts">
    import { untrack } from "svelte";
    import type { PageProps } from "./$types";
    import { conceptGraph, global, type Data } from "./global.svelte";
    import { startHistory } from "./canvas/undo.js";
    import { watchExternalMedia } from "./canvas/externalMedia";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";
    import Help from "./Help.svelte";
    import Sidebar from "./Sidebar.svelte";
    import TopBar from "./TopBar.svelte";

    let props : PageProps = $props();
    // Read once: the page is reloaded when another database is imported.
    const data = untrack(() => props.data);
    global.data = data as unknown as Data; // drawing the graph puts the nodes in the links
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
<Help/>
