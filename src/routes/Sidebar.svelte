<script lang="ts">
    import { global } from './global.svelte';
    import { addNode } from './canvas/nodeAddition.ts';
    import { deleteSelectedNodes } from './canvas/nodeDeletion.ts';
    import { areAllLinked, makeLinks } from './canvas/links.ts';
    import { refreshHiddenNodes } from './canvas/nodeFilters.ts';
    import { shiftSelectedNodesLvl, updateSelectedNodesLvl } from './canvas/nodeEditing.ts';
    import { MAX_DEPTH, restoreSubgraphSettings, setSubgraphAlone, setSubgraphDepth, setSubgraphMode, subgraphModes, type SubgraphMode } from './canvas/subgraph.ts';
    import ClassFilter from './ClassFilter.svelte';
    import ClassList from './ClassList.svelte';
    import LevelFilter from './LevelFilter.svelte';
    import ConfigurationSettings from './ConfigurationSettings.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    restoreSubgraphSettings();
    const modes = Object.entries(subgraphModes) as [SubgraphMode, (typeof subgraphModes)[SubgraphMode]][];

    let firstSource = $derived(global.selectedNode.sources.values().next().value);
    let levels = $derived([...global.selectedNode.sources].map((node) => node.lvl ?? 1));
    let sourceCount = $derived(global.selectedNode.sources.size), targetCount = $derived(global.selectedNode.targets.size);
    let canLink = $derived(sourceCount > 0 && targetCount > 0);
    let isLinked = $derived(canLink && areAllLinked(global.data.links, global.selectedNode.sources, global.selectedNode.targets));

    function changeLevel(event : Event & { currentTarget : HTMLInputElement }) {
        const lvl = event.currentTarget.valueAsNumber;
        if(Number.isSafeInteger(lvl) && lvl >= 0) updateSelectedNodesLvl(lvl);
    }
    /** An empty field, or a wrong number, changed nothing. */
    const restoreLevel = (event : Event & { currentTarget : HTMLInputElement }) => event.currentTarget.value = firstSource ? String(firstSource.lvl ?? 1) : "";

    const count = (n : number, name : string) => `${n} ${name}${n > 1 ? 's' : ''}`;
</script>

<aside class="ui-surface">
    <Section title="Sélection" open>
        <p class="counts" role="status"><span class="source">{count(sourceCount, "source")}</span><span class="target">{count(targetCount, "cible")}</span></p>
        <p>Clic : source · Maj+clic : cible</p>
        <div class="ui-group actions">
            <button class="ui-btn" title="Ajouter un nœud{sourceCount ? ', relié aux sources' : ''} (+)" onclick={addNode}>Ajouter</button>
            <button class="ui-btn" title={canLink ? `${isLinked ? "Délier" : "Relier"} les sources et les cibles (L)` : "Choisissez d'abord une source avec un clic, et une cible avec Maj+clic"}
                disabled={!canLink} onclick={() => makeLinks(global.selectedNode.sources, global.selectedNode.targets)}>{isLinked ? "Délier" : "Relier"}</button>
            <button class="ui-btn" title="Supprimer les sources (Suppr)" disabled={!sourceCount} onclick={deleteSelectedNodes}>Supprimer</button>
        </div>
        <div class="level">
            <label class={{ disabled : !firstSource }}>
                <span>Niveau</span>
                <input type="number" min="0" step="1" disabled={!firstSource} value={firstSource ? firstSource.lvl ?? 1 : ""} oninput={changeLevel} onchange={refreshHiddenNodes} onblur={restoreLevel}/>
            </label>
            <div class="ui-group">
                <button class="ui-btn" title="Descendre d'un niveau" aria-label="Descendre d'un niveau" disabled={!levels.some((lvl) => lvl > 0)} onclick={() => shiftSelectedNodesLvl(-1)}>▼</button>
                <button class="ui-btn" title="Monter d'un niveau" aria-label="Monter d'un niveau" disabled={!firstSource} onclick={() => shiftSelectedNodesLvl(1)}>▲</button>
            </div>
        </div>
        <ClassList/>
    </Section>
    <Section title="Classes affichées" open><ClassFilter/></Section>
    <Section title="Niveaux affichés" open><LevelFilter/></Section>
    <Section title="Sous-graphe" open>
        <div class="ui-group modes">
            {#each modes as [id, { label, description }]}
            <button class="ui-btn" title={description} aria-pressed={global.subgraphMode === id} onclick={() => setSubgraphMode(id)}>{label}</button>
            {/each}
        </div>
        <p>{subgraphModes[global.subgraphMode as SubgraphMode].description}</p>
        <div title="Nombre de liens, depuis le nœud, jusqu'où va le sous-graphe">
            <Slider label="Profondeur" value={Math.min(global.subgraphDepth, MAX_DEPTH + 1)} min={1} max={MAX_DEPTH + 1} format={(depth) => depth > MAX_DEPTH ? "∞" : String(depth)} onchange={setSubgraphDepth}/>
        </div>
        <div class="ui-group modes" role="group" aria-label="Autour du sous-graphe">
            <button class="ui-btn" title="Les autres nœuds restent en place, presque transparents" aria-pressed={!global.isSubgraphAlone} onclick={() => setSubgraphAlone(false)}>Estomper le reste</button>
            <button class="ui-btn" title="Les autres nœuds sortent du graphe, et la vue se range sans eux. Ils restent dans la base" aria-pressed={global.isSubgraphAlone} onclick={() => setSubgraphAlone(true)}>Masquer le reste</button>
        </div>
        <p>O : afficher celui des nœuds sélectionnés · P : tout réafficher</p>
    </Section>
    {#key global.configuration}<ConfigurationSettings/>{/key}
</aside>

<style>
    aside { width: 240px; min-height: 0; overflow-y: auto; border-right: 1px solid var(--ui-line); }
    p { color: var(--ui-muted); }
    .level { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px; }
    .level label { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: center; gap: 6px; }
    .level label.disabled { opacity: 0.5; }
    .level input { width: 100%; height: 24px; padding: 0 6px; border: 1px solid var(--ui-line); border-radius: 6px; background: var(--ui-raised); color: inherit; font: inherit; }
    .level input:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
    .level button { width: 24px; height: 24px; padding: 0; font-size: 9px; }
    .counts { display: flex; gap: 14px; color: var(--ui-text); }
    .counts > span::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; }
    /* As the halos of the nodes. */
    .source::before { background: #6fa8dc; }
    .target::before { background: #ec6a52; }
    .actions > button { flex: auto; min-width: 0; padding: 0 6px; }
    .modes > button { flex: 1; min-width: 0; padding: 0 2px; font-size: 12px; }
</style>
