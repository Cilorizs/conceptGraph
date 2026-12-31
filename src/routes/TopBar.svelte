<script lang="ts">
    import { onMount } from 'svelte';
    import { SvelteMap } from 'svelte/reactivity';
    import type { Database } from 'sql.js';
    import { configurationIds, getDefinition, type ConfigurationId, type SavedPosition } from '$lib/configurations';
    import { exportDatabase, importDatabase, ReplacedDatabaseError, updateDatabase } from '$lib/db/browserDatabase';
    import { savePositions, saveSettings } from '$lib/db/configurationStore';
    import { applyModification, type Modification } from '$lib/db/graphStore';
    import type { Node } from '$lib/db/schema';
    import { ConceptGraph } from './canvas/graph/ConceptGraph';
    import { conceptGraph, global, pendingModifStorer } from './global.svelte';

    let { panelOpen = $bindable() } : { panelOpen : boolean } = $props();

    let search = $state("");
    let fileInput : HTMLInputElement;
    let status : "" | "saving" | "saved" | "failed" = $state("");
    let error = $state("");

    // Groups the changes made in a row, such as those of a slider.
    const SAVE_DELAY = 500, RETRY_DELAY = 5000;
    let saveDelay = SAVE_DELAY;
    /** Once another database took the place of this one, nothing can be saved from this page. */
    let isReplaced = $state(false);

    /** Only those that changed, so as not to undo what another tab saved. */
    const unsavedSettings = new SvelteMap<string, { id : ConfigurationId, key : string, value : number }>();
    /** The simulation never rests: its layout is saved from time to time. */
    const LAYOUT_SAVE_INTERVAL = 5000;
    const savedLayouts = new Map<ConfigurationId, SavedPosition[]>();

    let isSimulated = $derived(conceptGraph.isSimulated(global.configuration as ConfigurationId));

    /** Where the browser remembers whether the simulation was stopped, to keep the layout as it was left. */
    const SIMULATION_KEY = 'simulation';

    // The last configuration is only known in the browser.
    onMount(() => {
        conceptGraph.onBackChange = (label) => { global.backLabel = label ?? ''; };
        const last = ConceptGraph.getLastConfiguration();
        if(last) show(last);
        if(localStorage.getItem(SIMULATION_KEY) === 'off') setSimulation(false);

        conceptGraph.onSettingChange = (id, key, value) => { unsavedSettings.set(`${id} ${key}`, { id, key, value }); };
        const timer = setInterval(saveLayout, LAYOUT_SAVE_INTERVAL);
        return () => clearInterval(timer);
    });

    function show(id : ConfigurationId){
        saveLayout();
        conceptGraph.setConfiguration(id);
        global.configuration = id;
    }

    function setSimulation(isOn : boolean){
        global.isSimulationToggled = isOn;
        conceptGraph.toggleSimulation(isOn);
    }

    function toggleSimulation(){
        setSimulation(!global.isSimulationToggled);
        localStorage.setItem(SIMULATION_KEY, global.isSimulationToggled ? 'on' : 'off');
        saveLayout();
    }

    function searchAndMove(){
        if(search.length <= 3) return;
        const text = search.toLowerCase();
        const found = global.data.nodes.find((node : Node) => node.data?.toLowerCase().includes(text));
        if(found) conceptGraph.moveCameraToNode(found);
    }

    // One operation at a time: changes put back after a failure must not hide newer ones, already saved.
    let queue : Promise<unknown> = Promise.resolve();
    function enqueue<Result>(operation : () => Promise<Result>) : Promise<Result> {
        const result = queue.then(operation);
        queue = result.catch(() => {});
        return result;
    }

    // The page already holds what was just saved: nothing to reload.
    async function write(change : (db : Database) => void, minor = false){
        try {
            await updateDatabase(global.data.database.id, change, minor);
            if(!minor) global.data.database.exported = false;
            return true;
        } catch(cause) {
            console.error(cause);
            isReplaced ||= cause instanceof ReplacedDatabaseError;
            fail(isReplaced ? "Autre base importée : rechargez la page" : "Échec de l'enregistrement");
            return false;
        }
    }

    function fail(message : string){
        status = "failed";
        error = message;
    }

    const hasChanges = () => pendingModifStorer.count > 0 || unsavedSettings.size > 0;

    const saveChanges = () => enqueue(async () => {
        if(isReplaced) return false;
        if(!hasChanges()) return true;
        status = "saving";
        const changes = pendingModifStorer.take();
        const settings = [...unsavedSettings];
        unsavedSettings.clear();
        const saved = await write((db) => {
            applyModification(db, changes as Modification);
            for(const [, { id, key, value }] of settings) saveSettings(db, id, { [key] : value });
        });
        saveDelay = saved ? SAVE_DELAY : RETRY_DELAY;
        if(saved) status = "saved";
        else {
            pendingModifStorer.restore(changes);
            for(const [name, setting] of settings) if(!unsavedSettings.has(name)) unsavedSettings.set(name, setting);
        }
        return saved;
    });

    $effect(() => {
        // Runs again after any change, even to the same node or setting.
        pendingModifStorer.getPendingModification();
        void [...unsavedSettings];
        if(isReplaced || !hasChanges()) return;
        const timer = setTimeout(saveChanges, saveDelay);
        return () => clearTimeout(timer);
    });

    /** Saves the positions of the active configuration if they changed, without a word unless it fails. */
    async function saveLayout(){
        const { id } = conceptGraph.active, positions = conceptGraph.getPositions();
        const saved = savedLayouts.get(id);
        const isSame = saved?.length === positions.length && positions.every((row, i) => row.every((value, j) => value === saved[i][j]));
        if(isReplaced || !positions.length || isSame) return;
        savedLayouts.set(id, positions);
        // What the simulation moves by itself is not a change of the user.
        const minor = !saved || global.isSimulationToggled;
        if(!await enqueue(() => write((db) => savePositions(db, id, positions), minor))) savedLayouts.delete(id);
    }

    function saveAll(){
        const saved = saveChanges(); // first: the page may be closing
        saveLayout();
        return saved;
    }

    function warnBeforeLeaving(event : BeforeUnloadEvent){
        const unsaved = hasChanges() || status === "saving";
        saveAll();
        if(unsaved) event.preventDefault();
    }

    async function exportFile(){
        // The file holds what the user sees.
        if(!await saveAll()) return;
        try {
            await enqueue(() => exportDatabase(global.data.database.id));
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
        const unsafe = hasChanges() || !global.data.database.exported;
        if(unsafe && !confirm(`« ${global.data.database.fileName} » a des changements qui n'ont pas été exportés. Les remplacer par « ${file.name} » ?`)) return;
        try {
            await enqueue(() => importDatabase(file));
        } catch(cause) {
            console.error(cause);
            fail(`« ${file.name} » n'est pas une base valide`);
            return;
        }
        // What remains belongs to the former database.
        isReplaced = true;
        pendingModifStorer.clear();
        unsavedSettings.clear();
        location.reload();
    }
</script>

<svelte:window onbeforeunload={warnBeforeLeaving}/>
<svelte:document onvisibilitychange={() => { if(document.hidden) saveAll(); }}/>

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
        {:else if status === "saved"}Enregistré{/if}
    </span>
    <input type="file" accept=".db,.sqlite,.sqlite3" hidden bind:this={fileInput} onchange={importFile}/>
    <button class="ui-btn" title="Ouvrir une base depuis cet ordinateur" onclick={() => fileInput.click()}>Importer</button>
    <button class="ui-btn" class:ui-btn-primary={!global.data.database.exported} title="Télécharger {global.data.database.fileName} sur cet ordinateur" onclick={exportFile}>Exporter</button>
</header>

<style>
    header { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 8px; border-bottom: 1px solid var(--ui-line); }
    input[type=search] { flex: 0 1 280px; height: 28px; }
    .status { flex: 1; min-width: 0; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }
    .failed { color: var(--ui-danger); }
</style>
