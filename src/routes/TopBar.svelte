<script lang="ts">
    import { onMount } from 'svelte';
    import { enhance } from '$app/forms';
    import type { SubmitFunction } from '@sveltejs/kit';
    import { configurationIds, getDefinition, type ConfigurationId } from '$lib/configurations';
    import { ConceptGraph } from './canvas/graph/ConceptGraph';
    import { conceptGraph, global, pendingModifStorer } from './global.svelte';

    let { panelOpen = $bindable() } : { panelOpen : boolean } = $props();

    let search = $state("");
    let menuOpen = $state(false);
    let menu : HTMLElement;
    let status : "" | "saving" | "saved" | "failed" = $state("");
    let pendingCount = $derived(pendingModifStorer.count);

    let definition = $derived(getDefinition(global.configuration as ConfigurationId));
    let isSimulated = $derived(conceptGraph.isSimulated(global.configuration as ConfigurationId));

    // The last configuration is only known in the browser.
    onMount(() => {
        conceptGraph.onBackChange = (available) => { global.canGoBack = available; };
        const last = ConceptGraph.getLastConfiguration();
        if(last) show(last);
    });

    function show(id : ConfigurationId){
        conceptGraph.setConfiguration(id);
        global.configuration = id;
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
        formData.set("configuration", global.configuration);
        menuOpen = false;
        status = "saving";
        return async ({ result }) => {
            status = result.type === 'success' ? "saved" : "failed";
            if(status === "failed") onfailure?.(data);
        };
    };

    const saveChanges = save("modification", () => pendingModifStorer.take(), (unsaved) => pendingModifStorer.restore(unsaved));

    // Both only concern the active configuration.
    const savePositions = save("positions", () => conceptGraph.getPositions());
    const saveSettings = save("settings", () => conceptGraph.active.settings);
</script>

<svelte:window onpointerdown={(event) => { if(!menu.contains(event.target as Element)) menuOpen = false; }}/>

<header class="ui-surface">
    <button class="ui-btn" title="Afficher ou masquer le panneau" aria-label="Panneau" aria-pressed={panelOpen} onclick={() => panelOpen = !panelOpen}>☰</button>
    <div class="ui-group">
        {#each configurationIds as id}
        <button class="ui-btn" aria-pressed={global.configuration === id} onclick={() => show(id)}>{getDefinition(id).label}</button>
        {/each}
    </div>
    <button class="ui-btn" onclick={() => conceptGraph.fitView()}>Cadrer</button>
    {#if global.canGoBack}
        <button class="ui-btn ui-btn-primary" title="Échap" onclick={() => conceptGraph.back()}>← Tous les groupes</button>
    {/if}
    <button class="ui-btn" disabled={!isSimulated} aria-pressed={global.isSimulationToggled && isSimulated} onclick={toggleSimulation}>Simulation</button>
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
            <form method="POST" use:enhance={savePositions}><button class="ui-btn" disabled={status === "saving" || !definition.axes.length}>Positions – {definition.label}</button></form>
            <form method="POST" use:enhance={saveSettings}><button class="ui-btn" disabled={status === "saving"}>Réglages – {definition.label}</button></form>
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
