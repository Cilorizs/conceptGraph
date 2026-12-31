<script lang="ts">
    import { global, nodeHTMLElementDrawer, pendingModifStorer } from './global.svelte';
    import { updateSelectedNodesLvl } from './canvas/nodeEditing.ts';
    import { restoreSubgraphMode, setSubgraphMode, subgraphModes, type SubgraphMode } from './canvas/subgraph.ts';
    import ClassEditor from './ClassEditor.svelte';
    import ConfigurationSettings from './ConfigurationSettings.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    restoreSubgraphMode();
    const modes = Object.entries(subgraphModes) as [SubgraphMode, (typeof subgraphModes)[SubgraphMode]][];

    let editedClassIndex = $state(-1);
    let firstSource = $derived(global.selectedNode.sources.values().next().value);
    let selectionSize = $derived(global.selectedNode.sources.size);

    function updateSelectedNodesClass(clsName : string){
        for(const node of global.selectedNode.sources){
            node.class = clsName;
            nodeHTMLElementDrawer.refresh(node);
            pendingModifStorer.modifyNode(node);
        }
    }
</script>

<aside class="ui-surface">
    <Section title="Sélection" open>
        <p>{selectionSize === 0 ? "Aucun nœud sélectionné" : selectionSize === 1 ? "1 nœud sélectionné" : `${selectionSize} nœuds sélectionnés`}</p>
        <Slider label="Niveau" value={firstSource?.lvl ?? 1} min={0} max={12} disabled={!firstSource} onchange={updateSelectedNodesLvl}/>
        <div class="classes">
            {#each global.data.classes as cls, index}
            <div class="ui-group">
                <button class="ui-btn pick" title={cls.name} aria-pressed={firstSource?.class === cls.name} disabled={!firstSource} onclick={() => updateSelectedNodesClass(cls.name)}>
                    <span class="swatch ui-swatch {cls.name}"></span><span class="name">{cls.name}</span>
                </button>
                <button class="ui-btn edit" title="Modifier la classe {cls.name}" aria-label="Modifier la classe {cls.name}" onclick={() => editedClassIndex = index}>✎</button>
            </div>
            {/each}
        </div>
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

{#if editedClassIndex >= 0}
    <ClassEditor index={editedClassIndex} onclose={() => editedClassIndex = -1}/>
{/if}

<style>
    aside { width: 240px; min-height: 0; overflow-y: auto; border-right: 1px solid var(--ui-line); }
    p { color: var(--ui-muted); }
    .classes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .modes > button { flex: 1; min-width: 0; padding: 0 6px; }
    .pick { flex: 1; min-width: 0; justify-content: flex-start; padding: 0 6px; }
    .name { overflow: hidden; text-overflow: ellipsis; }
    .edit { width: 24px; padding: 0; }
    /* The swatch takes its colors from the class itself, whatever its other rules. */
    .swatch {
        flex: none;
        width: 14px !important;
        height: 14px !important;
        padding: 0 !important;
        border-width: 3px !important;
        border-radius: 4px !important;
    }
</style>
