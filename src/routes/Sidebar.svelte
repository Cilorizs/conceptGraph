<script lang="ts">
    import { conceptGraph, global, nodeHTMLElementDrawer, pendingModifStorer } from './global.svelte';
    import { updateSelectedNodesLvl } from './canvas/nodeEditing.ts';
    import ClassEditor from './ClassEditor.svelte';
    import DisplaySettings from './DisplaySettings.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    let editedClassIndex = $state(-1);
    let firstSource = $derived(global.selectedNode.sources.values().next().value);
    let selectionSize = $derived(global.selectedNode.sources.size);
    let forces = $state({ ...conceptGraph.simulationParams });

    function updateSelectedNodesClass(clsName : string){
        for(const node of global.selectedNode.sources){
            node.class = clsName;
            nodeHTMLElementDrawer.refresh(node);
            conceptGraph.syncPosition(node);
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
    <Section title="Affichage">
        <!-- Each mode has its own sizes. -->
        {#key global.graphMode}<DisplaySettings/>{/key}
    </Section>
    {#if global.graphMode !== 'groups'}
    <Section title="Forces">
        <Slider label="Liens" value={forces.linkStrength} min={0.01} max={100} logarithmic onchange={(v) => conceptGraph.setLinkForce(forces.linkStrength = v)}/>
        <Slider label="Répulsion" value={forces.chargeStrength} min={0.01} max={1000} logarithmic onchange={(v) => conceptGraph.setChargeForce(forces.chargeStrength = v)}/>
        <Slider label="Approximation" value={forces.theta} min={0.3} max={5} step={0.1} onchange={(v) => conceptGraph.setTheta(forces.theta = v)}/>
        <Slider label="Amortissement" value={forces.alphaDecay} min={0} max={0.2} step={0.0005} format={(v) => v.toFixed(4)} onchange={(v) => conceptGraph.setAlphaDecay(forces.alphaDecay = v)}/>
        <Slider label="Pas sautés" value={forces.chargeTicksSkipped} min={0} max={10} onchange={(v) => conceptGraph.setChargeTicksSkipped(forces.chargeTicksSkipped = v)}/>
    </Section>
    {/if}
</aside>

{#if editedClassIndex >= 0}
    <ClassEditor index={editedClassIndex} onclose={() => editedClassIndex = -1}/>
{/if}

<style>
    aside { width: 240px; min-height: 0; overflow-y: auto; border-right: 1px solid var(--ui-line); }
    p { color: var(--ui-muted); }
    .classes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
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
