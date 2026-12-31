<script lang="ts">
    import { onMount } from 'svelte';
    import type { Database } from 'sql.js';
    import { configurationIds, getDefinition, type ConfigurationId } from '$lib/configurations';
    import { exportDatabase, importDatabase, updateDatabase } from '$lib/db/browserDatabase';
    import { savePositions, saveSettings } from '$lib/db/configurationStore';
    import { applyModification, type Modification } from '$lib/db/graphStore';
    import type { Node } from '$lib/db/schema';
    import { ConceptGraph } from './canvas/graph/ConceptGraph';
    import { conceptGraph, global, pendingModifStorer } from './global.svelte';

    let { panelOpen = $bindable() } : { panelOpen : boolean } = $props();

    let search = $state("");
    let menuOpen = $state(false);
    let menu : HTMLElement;
    let fileInput : HTMLInputElement;
    let status : "" | "saving" | "saved" | "failed" = $state("");
    let error = $state("");
    let pendingCount = $derived(pendingModifStorer.count);

    let definition = $derived(getDefinition(global.configuration as ConfigurationId));
    let isSimulated = $derived(conceptGraph.isSimulated(global.configuration as ConfigurationId));

    // The last configuration is only known in the browser.
    onMount(() => {
        conceptGraph.onBackChange = (label) => { global.backLabel = label ?? ''; };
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
        const found = global.data.nodes.find((node : Node) => node.data?.toLowerCase().includes(text));
        if(found) conceptGraph.moveCameraToNode(found);
    }

    // The page already holds what was just saved: nothing to reload.
    async function save(change : (db : Database) => void){
        menuOpen = false;
        status = "saving";
        error = "";
        try {
            await updateDatabase(global.data.database.id, change);
            global.data.database.exported = false;
            status = "saved";
            return true;
        } catch(cause) {
            console.error(cause);
            fail("Échec de l'enregistrement");
            return false;
        }
    }

    function fail(message : string){
        status = "failed";
        error = message;
    }

    async function saveChanges(){
        const changes = pendingModifStorer.take();
        const saved = await save((db) => applyModification(db, changes as Modification));
        if(!saved) pendingModifStorer.restore(changes);
        return saved;
    }

    // Both only concern the active configuration.
    function saveActivePositions(){
        const id = conceptGraph.active.id, positions = conceptGraph.getPositions();
        return save((db) => savePositions(db, id, positions));
    }

    function saveActiveSettings(){
        const { id, settings } = conceptGraph.active;
        return save((db) => saveSettings(db, id, settings));
    }

    async function exportFile(){
        // The file holds what the user sees.
        if(pendingModifStorer.count && !await saveChanges()) return;
        try {
            await exportDatabase(global.data.database.id);
            global.data.database.exported = true;
            status = "";
        } catch(cause) {
            console.error(cause);
            fail("Échec de l'export");
        }
    }

    async function importFile(){
        const file = fileInput.files?.[0];
        fileInput.value = ""; // the same file can be chosen again
        if(!file) return;
        const unsafe = pendingModifStorer.count > 0 || !global.data.database.exported;
        if(unsafe && !confirm(`« ${global.data.database.fileName} » a des changements qui n'ont pas été exportés. Les remplacer par « ${file.name} » ?`)) return;
        try {
            await importDatabase(file);
        } catch(cause) {
            console.error(cause);
            fail(`« ${file.name} » n'est pas une base valide`);
            return;
        }
        location.reload();
    }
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
    {#if global.backLabel}
        <button class="ui-btn ui-btn-primary" title="Échap" onclick={() => conceptGraph.back()}>{global.backLabel}</button>
    {/if}
    <button class="ui-btn" disabled={!isSimulated} aria-pressed={global.isSimulationToggled && isSimulated} onclick={toggleSimulation}>Simulation</button>
    <input type="search" class="ui-field" placeholder="Rechercher…" aria-label="Rechercher un nœud" bind:value={search} oninput={searchAndMove}/>
    <span class="status" class:failed={status === "failed"} role="status">
        {#if status === "saving"}Enregistrement…
        {:else if status === "failed"}{error}
        {:else if pendingCount}{pendingCount} non enregistrée{pendingCount > 1 ? "s" : ""}
        {:else if status === "saved"}Enregistré{/if}
    </span>
    <input type="file" accept=".db,.sqlite,.sqlite3" hidden bind:this={fileInput} onchange={importFile}/>
    <button class="ui-btn" title="Ouvrir une base depuis cet ordinateur" disabled={status === "saving"} onclick={() => fileInput.click()}>Importer</button>
    <button class="ui-btn" class:ui-btn-primary={!global.data.database.exported} title="Télécharger {global.data.database.fileName} sur cet ordinateur" disabled={status === "saving"} onclick={exportFile}>Exporter</button>
    <div class="menu" bind:this={menu}>
        <button class="ui-btn" class:ui-btn-primary={pendingCount > 0} aria-expanded={menuOpen} onclick={() => menuOpen = !menuOpen}>Enregistrer ▾</button>
        <div class="items ui-surface" class:open={menuOpen}>
            <button class="ui-btn" onclick={saveChanges} disabled={status === "saving"}>Les modifications</button>
            <button class="ui-btn" onclick={saveActivePositions} disabled={status === "saving" || !definition.axes.length}>Positions – {definition.label}</button>
            <button class="ui-btn" onclick={saveActiveSettings} disabled={status === "saving"}>Réglages – {definition.label}</button>
        </div>
    </div>
</header>

<style>
    header { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 8px; border-bottom: 1px solid var(--ui-line); }
    input[type=search] { flex: 0 1 280px; height: 28px; }
    .status { flex: 1; min-width: 0; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }
    .failed { color: var(--ui-danger); }
    .menu { position: relative; }
    .items { display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; gap: 6px; padding: 6px; border: 1px solid var(--ui-line); border-radius: 8px; }
    .items.open { display: grid; }
    .items button { width: 100%; }
</style>
