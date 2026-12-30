<script lang="ts">
    import { onMount } from 'svelte';
    import { enhance } from '$app/forms';
    import type { SubmitFunction } from '@sveltejs/kit';
    import { MODE_KEY, type GraphMode } from './canvas/graph/ConceptGraph';
    import { conceptGraph, global, pendingModifStorer } from './global.svelte';

    let { panelOpen = $bindable() } : { panelOpen : boolean } = $props();

    let search = $state("");
    let menuOpen = $state(false);
    let menu : HTMLElement;
    let status : "" | "saving" | "saved" | "failed" = $state("");
    let pendingCount = $derived(pendingModifStorer.count);

    // The saved mode is only known in the browser.
    onMount(() => {
        conceptGraph.onFocusChange = (focused) => { global.isNodeFocused = focused; };
        const saved = localStorage.getItem(MODE_KEY);
        if(saved === '3d' || saved === 'groups') showMode(saved);
    });

    function showMode(mode : GraphMode){
        conceptGraph.setMode(mode);
        global.graphMode = mode;
    }

    function toggleSimulation(){
        global.isSimulationToggled = !global.isSimulationToggled;
        conceptGraph.toggleSimulation(global.isSimulationToggled);
    }

    function searchAndMove(){
        if(search.length <= 3) return;
        const text = search.toLowerCase();
        const found = global.data.nodes.find((node) => node.data?.toLowerCase().includes(text));
        if(found) conceptGraph.moveCameraToNode(found);
    }

    // The page already holds what was just saved: nothing to reload.
    const save = (field : string, getData : () => unknown, onfailure? : (data : any) => void) : SubmitFunction => ({ formData }) => {
        const data = getData();
        formData.set(field, JSON.stringify(data));
        menuOpen = false;
        status = "saving";
        return async ({ result }) => {
            status = result.type === 'success' ? "saved" : "failed";
            if(status === "failed") onfailure?.(data);
        };
    };

    const saveChanges = save("modification", () => pendingModifStorer.take(), (unsaved) => pendingModifStorer.restore(unsaved));

    const savePositions = save("modificationPos", () => {
        conceptGraph.syncPositions();
        return global.data.nodes.map((node) => ({id: node.id, x: node.x, y: node.y, z: node.z}));
    });

    const saveSettings = save("settings", () => conceptGraph.getSettings());
</script>

<svelte:window onpointerdown={(event) => { if(!menu.contains(event.target as Element)) menuOpen = false; }}/>

<header class="ui-surface">
    <button class="ui-btn" title="Afficher ou masquer le panneau" aria-label="Panneau" aria-pressed={panelOpen} onclick={() => panelOpen = !panelOpen}>☰</button>
    <div class="ui-group">
        <button class="ui-btn" aria-pressed={global.graphMode === '2d'} onclick={() => showMode('2d')}>2D</button>
        <button class="ui-btn" aria-pressed={global.graphMode === '3d'} onclick={() => showMode('3d')}>3D</button>
        <button class="ui-btn" aria-pressed={global.graphMode === 'groups'} onclick={() => showMode('groups')}>Groupes</button>
    </div>
    <button class="ui-btn" onclick={() => conceptGraph.fitView()}>Cadrer</button>
    {#if global.isNodeFocused}
        <button class="ui-btn ui-btn-primary" title="Échap" onclick={() => conceptGraph.showOverview()}>← Tous les groupes</button>
    {/if}
    <button class="ui-btn" disabled={global.graphMode === 'groups'} aria-pressed={global.isSimulationToggled && global.graphMode !== 'groups'} onclick={toggleSimulation}>Simulation</button>
    <input type="search" class="ui-field" placeholder="Rechercher…" aria-label="Rechercher un nœud" bind:value={search} oninput={searchAndMove}/>
    <span class="status" class:failed={status === "failed"} role="status">
        {#if status === "saving"}Enregistrement…
        {:else if status === "failed"}Échec de l'enregistrement
        {:else if pendingCount}{pendingCount} non enregistrée{pendingCount > 1 ? "s" : ""}
        {:else if status === "saved"}Enregistré{/if}
    </span>
    <div class="menu" bind:this={menu}>
        <button class="ui-btn" class:ui-btn-primary={pendingCount > 0} aria-expanded={menuOpen} onclick={() => menuOpen = !menuOpen}>Enregistrer ▾</button>
        <div class="items ui-surface" class:open={menuOpen}>
            <form method="POST" use:enhance={saveChanges}><button class="ui-btn" disabled={status === "saving"}>Les modifications</button></form>
            <form method="POST" use:enhance={savePositions}><button class="ui-btn" disabled={status === "saving" || global.graphMode === 'groups'}>Les positions</button></form>
            <form method="POST" use:enhance={saveSettings}><button class="ui-btn" disabled={status === "saving"}>Les réglages</button></form>
        </div>
    </div>
</header>

<style>
    header { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 8px; border-bottom: 1px solid var(--ui-line); }
    input { flex: 0 1 280px; height: 28px; }
    .status { flex: 1; min-width: 0; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }
    .failed { color: var(--ui-danger); }
    .menu { position: relative; }
    .items { display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; gap: 6px; padding: 6px; border: 1px solid var(--ui-line); border-radius: 8px; }
    .items.open { display: grid; }
    .items button { width: 100%; }
</style>
