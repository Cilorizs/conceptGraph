<script lang="ts">
    import { global } from './global.svelte';
    import { MAX_LEVEL, shiftSelectedNodesLvl, updateSelectedNodesLvl } from './canvas/nodeEditing.ts';
    import { restoreSubgraphMode, setSubgraphMode, subgraphModes, type SubgraphMode } from './canvas/subgraph.ts';
    import ClassList from './ClassList.svelte';
    import ConfigurationSettings from './ConfigurationSettings.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    restoreSubgraphMode();
    const modes = Object.entries(subgraphModes) as [SubgraphMode, (typeof subgraphModes)[SubgraphMode]][];

    let firstSource = $derived(global.selectedNode.sources.values().next().value);
    let levels = $derived([...global.selectedNode.sources].map((node) => node.lvl ?? 1));
    let selectionSize = $derived(global.selectedNode.sources.size);
</script>

<aside class="ui-surface">
    <Section title="Sélection" open>
        <p>{selectionSize === 0 ? "Aucun nœud sélectionné" : selectionSize === 1 ? "1 nœud sélectionné" : `${selectionSize} nœuds sélectionnés`}</p>
        <div class="level">
            <Slider label="Niveau" value={firstSource?.lvl ?? 1} min={0} max={MAX_LEVEL} disabled={!firstSource} onchange={updateSelectedNodesLvl}/>
            <div class="ui-group">
                <button class="ui-btn" title="Descendre d'un niveau" aria-label="Descendre d'un niveau" disabled={!levels.some((lvl) => lvl > 0)} onclick={() => shiftSelectedNodesLvl(-1)}>▼</button>
                <button class="ui-btn" title="Monter d'un niveau" aria-label="Monter d'un niveau" disabled={!levels.some((lvl) => lvl < MAX_LEVEL)} onclick={() => shiftSelectedNodesLvl(1)}>▲</button>
            </div>
        </div>
        <ClassList/>
    </Section>
    <Section title="Sous-graphe" open>
        <div class="ui-group modes">
            {#each modes as [id, { label, description }]}
            <button class="ui-btn" title={description} aria-pressed={global.subgraphMode === id} onclick={() => setSubgraphMode(id)}>{label}</button>
            {/each}
        </div>
        <p>{subgraphModes[global.subgraphMode as SubgraphMode].description}</p>
        <p>O : afficher celui du nœud sélectionné · P : tout réafficher</p>
    </Section>
    {#key global.configuration}<ConfigurationSettings/>{/key}
</aside>

<style>
    aside { width: 240px; min-height: 0; overflow-y: auto; border-right: 1px solid var(--ui-line); }
    p { color: var(--ui-muted); }
    .level { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px; --slider-label: 48px; --slider-value: 20px; }
    .level button { width: 24px; height: 24px; padding: 0; font-size: 9px; }
    .modes > button { flex: 1; min-width: 0; padding: 0 6px; }
</style>
