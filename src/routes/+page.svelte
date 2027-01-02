<script lang="ts">
    import { untrack } from "svelte";
    import type { PageProps } from "./$types";
    import { conceptGraph, global, type Data } from "./global.svelte";
    import { restoreFilters } from "./canvas/nodeFilters";
    import { startHistory } from "./canvas/undo.js";
    import { watchExternalMedia } from "./canvas/externalMedia";
    import { ai } from "./ai.svelte";
    import AiPrompt from "./AiPrompt.svelte";
    import AiStatus from "./AiStatus.svelte";
    import Canvas from "./canvas/Canvas.svelte";
    import Editor from "./Editor.svelte";
    import Help from "./Help.svelte";
    import Sidebar from "./Sidebar.svelte";
    import SubgraphStatus from "./SubgraphStatus.svelte";
    import TopBar from "./TopBar.svelte";
    import Welcome from "./Welcome.svelte";

    let props : PageProps = $props();
    // Read once: the page is reloaded when another database is imported.
    const data = untrack(() => props.data);
    global.data = data as unknown as Data; // drawing the graph puts the nodes in the links
    conceptGraph.loadConfigurations(data.configurations);
    restoreFilters();
    startHistory();
    watchExternalMedia(data.database.id, () => { global.isMediaBlocked = true; });

    let panelOpen = $state(true);
    let topBar : TopBar;

    let isDragging = $state(false);
    let dragEnd : ReturnType<typeof setTimeout> | undefined;
    /** The browser repeats `dragover` more often than that, even if the pointer does not move. */
    const DRAG_TIMEOUT = 500;

    // Without it, the browser would leave the page to open the file.
    function dragOver(event : DragEvent){
        if(!event.dataTransfer?.types.includes("Files")) return;
        event.preventDefault();
        const isAccepted = document.querySelector("dialog[open]") === null;
        event.dataTransfer.dropEffect = isAccepted ? "copy" : "none";
        isDragging = isAccepted;
        clearTimeout(dragEnd);
        dragEnd = setTimeout(() => isDragging = false, DRAG_TIMEOUT);
    }

    function drop(event : DragEvent){
        if(!event.dataTransfer?.types.includes("Files")) return;
        event.preventDefault();
        clearTimeout(dragEnd);
        isDragging = false;
        const [file] = event.dataTransfer.files;
        if(file && document.querySelector("dialog[open]") === null) topBar.openFile(file);
    }
</script>

<svelte:window ondragover={dragOver} ondrop={drop}/>

<div class="fixed inset-0 flex flex-col">
    <TopBar bind:this={topBar} bind:panelOpen/>
    <div class="flex min-h-0 flex-1">
        <!-- Hidden rather than removed, to keep its settings. -->
        <div class={panelOpen ? "flex" : "hidden"}><Sidebar/></div>
        <div class="relative flex min-w-0 flex-1">
            <Canvas/>
            {#if !global.data.nodes.length}<Welcome onexample={(example) => topBar.openExample(example)} onimport={() => topBar.chooseFile()}/>{/if}
            <div class="notices"><SubgraphStatus/><AiStatus/></div>
            {#if isDragging}<div class="drop">Déposez le fichier .db pour l'ouvrir</div>{/if}
        </div>
    </div>
</div>
<Editor/>
<Help/>
{#if ai.isOpen}<AiPrompt/>{/if}

<style>
    /* Above the nodes, whose z-index can be anything. */
    .notices { position: absolute; z-index: 2147483647; left: 12px; right: 12px; top: 12px; display: grid; justify-items: center; gap: 8px; pointer-events: none; }
    .notices > :global(.notice) { max-width: min(640px, 100%); display: flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--ui-line); border-radius: 8px; pointer-events: auto; }
    .drop { position: absolute; inset: 8px; z-index: 1; display: grid; place-items: center; border: 2px dashed var(--ui-accent); border-radius: 10px; background: color-mix(in srgb, var(--ui-bg) 80%, transparent); color: var(--ui-text); font-size: 16px; pointer-events: none; }
</style>
