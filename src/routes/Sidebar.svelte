<script lang="ts">
    import { global } from './global.svelte';
    import { updateSelectedNodesLvl } from './canvas/nodeEditing.ts';
    import { restoreSubgraphMode, setSubgraphMode, subgraphModes, type SubgraphMode } from './canvas/subgraph.ts';
    import ClassList from './ClassList.svelte';
    import ConfigurationSettings from './ConfigurationSettings.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    restoreSubgraphMode();
    const modes = Object.entries(subgraphModes) as [SubgraphMode, (typeof subgraphModes)[SubgraphMode]][];

    let firstSource = $derived(global.selectedNode.sources.values().next().value);
    let selectionSize = $derived(global.selectedNode.sources.size);
</script>

<aside class="ui-surface">
    <Section title="Sélection" open>
        <p>{selectionSize === 0 ? "Aucun nœud sélectionné" : selectionSize === 1 ? "1 nœud sélectionné" : `${selectionSize} nœuds sélectionnés`}</p>
        <Slider label="Niveau" value={firstSource?.lvl ?? 1} min={0} max={12} disabled={!firstSource} onchange={updateSelectedNodesLvl}/>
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
    .modes > button { flex: 1; min-width: 0; padding: 0 6px; }
</style>
