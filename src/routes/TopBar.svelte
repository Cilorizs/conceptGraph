<script lang="ts">
    import { onMount } from 'svelte';
    import { asset } from '$app/paths';
    import { SvelteMap } from 'svelte/reactivity';
    import type { Database } from 'sql.js';
    import { configurationIds, getDefinition, type ConfigurationId, type SavedPosition } from '$lib/configurations';
    import { exportDatabase, importDatabase, ReplacedDatabaseError, resetDatabase, updateDatabase } from '$lib/db/browserDatabase';
    import { savePositions, saveSettings } from '$lib/db/configurationStore';
    import { applyModification } from '$lib/db/graphStore';
    import { InvalidDatabaseError } from '$lib/db/migrate';
    import type { Node } from '$lib/db/schema';
    import type { Example } from '$lib/examples';
    import { ConceptGraph } from './canvas/graph/ConceptGraph';
    import { graphHistory, redo, showConfiguration, undo } from './canvas/undo';
    import { isNodeHidden } from './canvas/nodeFilters';
    import { ai, openAi } from './ai.svelte';
    import ExampleList from './ExampleList.svelte';
    import { conceptGraph, global, pendingModifStorer } from './global.svelte';
    import { createMatcher, toSearchable } from './search';
    import { isKeyTaken } from './shortcuts';
    import Dialog from './ui/Dialog.svelte';

    let { panelOpen = $bindable() } : { panelOpen : boolean } = $props();

    let search = $state("");
    let isSearching = $derived(search !== "");
    /** The text of each node, prepared once for all the letters of a search. */
    let searchable : string[] = $derived(isSearching ? global.data.nodes.map(({ data } : Node) => toSearchable(data)) : []);
    let found : Node[] = $derived.by(() => {
        const matches = createMatcher(search), texts = searchable;
        return global.data.nodes.filter((node : Node, i : number) => i < texts.length && !isNodeHidden(node) && matches(texts[i]));
    });
    /** Place in `found` of the node shown. */
    let foundIndex = $state(0);
    let toUndo = $derived(graphHistory.done.at(-1)), toRedo = $derived(graphHistory.undone.at(-1));
    let fileInput : HTMLInputElement, searchInput : HTMLInputElement;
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
        conceptGraph.onConfigurationLeave = saveLayout;
        const last = ConceptGraph.getLastConfiguration();
        if(last) showConfiguration(last);
        if(localStorage.getItem(SIMULATION_KEY) === 'off') setSimulation(false);

        conceptGraph.onSettingChange = (id, key, value) => { unsavedSettings.set(`${id} ${key}`, { id, key, value }); };
        const timer = setInterval(saveLayout, LAYOUT_SAVE_INTERVAL);
        return () => clearInterval(timer);
    });

    function setSimulation(isOn : boolean){
        global.isSimulationToggled = isOn;
        conceptGraph.toggleSimulation(isOn);
    }

    function toggleSimulation(){
        setSimulation(!global.isSimulationToggled);
        localStorage.setItem(SIMULATION_KEY, global.isSimulationToggled ? 'on' : 'off');
        saveLayout();
    }

    function showFound(index : number){
        if(!found.length) return;
        foundIndex = (index + found.length) % found.length;
        conceptGraph.moveCameraToNode(found[foundIndex]);
    }

    const keepFocus = (event : MouseEvent) => event.preventDefault();

    function handleWindowKey(event : KeyboardEvent){
        if(event.altKey || isKeyTaken(event)) return;
        const isControl = event.ctrlKey || event.metaKey;
        if(isControl ? event.key.toLowerCase() !== 'f' || event.shiftKey : event.key !== '/') return;
        event.preventDefault();
        searchInput.select();
    }

    function handleSearchKey(event : KeyboardEvent){
        if(event.key === 'Escape') (event.target as HTMLElement).blur(); // Tab may not leave the field
        const step = event.key === 'ArrowDown' || event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey) ? 1
            : event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey) ? -1 : 0;
        if(!step || !found.length || (event.key === 'Tab' && found.length < 2)) return;
        event.preventDefault();
        showFound(foundIndex + step);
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
            applyModification(db, changes);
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
        // Nodes that are only hidden, or shown again, did not move.
        const before = new Map(saved?.map((row) => [row[0], row]));
        const isMoved = positions.some((row) => before.get(row[0])?.some((value, j) => value !== row[j]));
        // What the simulation moves by itself is not a change of the user.
        const minor = !isMoved || global.isSimulationToggled;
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

    export const chooseFile = () => fileInput.click();

    function openChosenFile(){
        const file = fileInput.files?.[0];
        fileInput.value = ""; // the same file can be chosen again
        if(file) openFile(file);
    }

    let showExamples = $state(false);

    /** Opened like a file of the user, who can then modify and export it. */
    export async function openExample({ file : name, title } : Example){
        let file : File;
        try {
            const response = await fetch(asset(`/${name}`));
            if(!response.ok) throw new Error(`${response.status} ${response.statusText}`);
            file = new File([await response.blob()], name);
        } catch(cause) {
            console.error(cause);
            fail(`L'exemple « ${title} » n'a pas pu être téléchargé`);
            return;
        }
        await openFile(file);
    }

    async function chooseExample(example : Example){
        await openExample(example);
        showExamples = false; // what failed is told in the bar
    }

    /** Replaces the database by the one of the file, once the user agrees to lose what was not exported. */
    export async function openFile(file : File){
        if(isUnsafe() && !confirm(`« ${global.data.database.fileName} » a des changements qui n'ont pas été exportés. Les remplacer par « ${file.name} » ?`)) return;
        try {
            await enqueue(() => importDatabase(file));
        } catch(cause) {
            console.error(cause);
            fail(`« ${file.name} » refusée : ${cause instanceof InvalidDatabaseError ? cause.message : 'fichier illisible'}`);
            return;
        }
        showReplacement();
    }

    async function startNewDatabase(){
        const { fileName } = global.data.database;
        // Even when it was exported: a click by mistake would close it at once.
        const question = isUnsafe() ? `« ${fileName} » a des changements qui n'ont pas été exportés. Les perdre et commencer une nouvelle base ?`
            : `Fermer « ${fileName} » et commencer une nouvelle base ?`;
        if((isUnsafe() || global.data.nodes.length) && !confirm(question)) return;
        try {
            await enqueue(resetDatabase);
        } catch(cause) {
            console.error(cause);
            fail("La nouvelle base n'a pas pu être créée");
            return;
        }
        showReplacement();
    }

    /** Whether the user would lose changes with the database. */
    const isUnsafe = () => hasChanges() || !global.data.database.exported;

    function showReplacement(){
        // What remains belongs to the former database.
        isReplaced = true;
        pendingModifStorer.clear();
        unsavedSettings.clear();
        location.reload();
    }
</script>

<svelte:window onbeforeunload={warnBeforeLeaving} onkeydown={handleWindowKey}/>
<svelte:document onvisibilitychange={() => { if(document.hidden) saveAll(); }}/>

<header class="ui-surface">
    <button class="ui-btn" title="Afficher ou masquer le panneau" aria-label="Panneau" aria-pressed={panelOpen} onclick={() => panelOpen = !panelOpen}>☰</button>
    <div class="ui-group">
        {#each configurationIds as id}
        <button class="ui-btn" aria-pressed={global.configuration === id} onclick={() => showConfiguration(id)}>{getDefinition(id).label}</button>
        {/each}
    </div>
    <div class="ui-group">
        <button class="ui-btn" title="Annuler{toUndo ? ` : ${toUndo.label}` : ''} (Ctrl+Z)" aria-label="Annuler" disabled={!toUndo} onclick={undo}>↶</button>
        <button class="ui-btn" title="Rétablir{toRedo ? ` : ${toRedo.label}` : ''} (Ctrl+Maj+Z)" aria-label="Rétablir" disabled={!toRedo} onclick={redo}>↷</button>
    </div>
    <button class="ui-btn" title="Voir tout le graphe, ou tout le sous-graphe affiché (C)" onclick={() => conceptGraph.showAll()}>Cadrer</button>
    {#if global.backLabel}
        <button class="ui-btn ui-btn-primary" title="Échap" onclick={() => conceptGraph.back()}>{global.backLabel}</button>
    {/if}
    <button class="ui-btn" disabled={!isSimulated} aria-pressed={global.isSimulationToggled && isSimulated} onclick={toggleSimulation}>Simulation</button>
    <button class="ui-btn" title="Demander des nœuds à l'IA (I)" disabled={ai.status === "running"} onclick={openAi}>IA</button>
    <div class="search">
        <input type="search" class="ui-field" placeholder="Rechercher…" title="Ctrl+F" aria-label="Rechercher un nœud" bind:this={searchInput} bind:value={search} oninput={() => showFound(0)} onkeydown={handleSearchKey}/>
        {#if search}
        <!-- The field keeps the focus, for the keyboard to go on from there. -->
        <div class="found" role="group" aria-label="Résultats">
            <span role="status">{found.length ? Math.min(foundIndex, found.length - 1) + 1 : 0}/{found.length}</span>
            <button tabindex="-1" onmousedown={keepFocus} title="Résultat précédent (↑ ou Maj+Tab)" aria-label="Résultat précédent" disabled={found.length < 2} onclick={() => showFound(foundIndex - 1)}>▲</button>
            <button tabindex="-1" onmousedown={keepFocus} title="Résultat suivant (↓, Tab ou Entrée)" aria-label="Résultat suivant" disabled={found.length < 2} onclick={() => showFound(foundIndex + 1)}>▼</button>
        </div>
        {/if}
    </div>
    <span class={["status", { failed : status === "failed" }]} role="status" title={status === "failed" ? error : undefined}>
        {#if status === "saving"}Enregistrement…
        {:else if status === "failed"}{error}
        {:else if status === "saved"}Enregistré{/if}
    </span>
    <input type="file" accept=".db,.sqlite,.sqlite3" hidden bind:this={fileInput} onchange={openChosenFile}/>
    <button class="ui-btn" title="Fermer cette base et repartir d'un graphe vide" onclick={startNewDatabase}>Nouvelle base</button>
    <button class="ui-btn" title="Ouvrir une base depuis cet ordinateur" onclick={chooseFile}>Importer</button>
    <button class="ui-btn" title="Ouvrir une base d'exemple" onclick={() => showExamples = true}>Exemples</button>
    <button class={["ui-btn", { "ui-btn-primary" : !global.data.database.exported }]} title="Télécharger {global.data.database.fileName} sur cet ordinateur" onclick={exportFile}>Exporter</button>
    <button class="ui-btn" title="Raccourcis (?)" aria-label="Raccourcis" onclick={() => global.showHelp = true}>?</button>
</header>

{#if showExamples}
<Dialog title="Ouvrir un exemple" compact oncancel={() => showExamples = false}>
    <p>L'exemple remplace la base ouverte. Vous pouvez ensuite le modifier et l'exporter.</p>
    <ExampleList onchoose={chooseExample}/>
</Dialog>
{/if}

<style>
    header { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 8px; border-bottom: 1px solid var(--ui-line); }
    .search { position: relative; flex: 0 1 320px; min-width: 0; }
    .search input { width: 100%; height: 28px; padding-right: 100px; }
    .search input::-webkit-search-cancel-button { display: none; }
    .found { position: absolute; right: 4px; top: 0; height: 28px; display: flex; align-items: center; color: var(--ui-muted); }
    .found span { margin-right: 4px; font-variant-numeric: tabular-nums; }
    .found button { width: 20px; height: 20px; border-radius: 4px; font-size: 9px; cursor: pointer; }
    .found button:hover { background: var(--ui-hover); color: var(--ui-text); }
    .found button:disabled { opacity: 0.4; cursor: default; background: none; }
    .status { flex: 1; min-width: 0; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-muted); }
    .failed { color: var(--ui-danger); }
</style>
