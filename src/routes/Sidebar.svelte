<script lang="ts">
    import { global } from './global.svelte';
    import { addNode } from './canvas/nodeAddition.ts';
    import { deleteSelectedNodes } from './canvas/nodeDeletion.ts';
    import { areAllLinked, makeLinks } from './canvas/links.ts';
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
    let sourceCount = $derived(global.selectedNode.sources.size), targetCount = $derived(global.selectedNode.targets.size);
    let canLink = $derived(sourceCount > 0 && targetCount > 0);
    let isLinked = $derived(canLink && areAllLinked(global.data.links, global.selectedNode.sources, global.selectedNode.targets));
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
    .counts { display: flex; gap: 14px; color: var(--ui-text); }
    .counts > span::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; }
    /* As the halos of the nodes. */
    .source::before { background: rgb(46 122 255); }
    .target::before { background: rgb(255 59 48); }
    .actions > button { flex: auto; min-width: 0; padding: 0 6px; }
    .modes > button { flex: 1; min-width: 0; padding: 0 6px; }
</style>
