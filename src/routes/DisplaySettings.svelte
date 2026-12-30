<script lang="ts">
    import { conceptGraph } from './global.svelte';
    import Slider from './ui/Slider.svelte';

    let baseSize = $state(conceptGraph.nodeBaseSize);
    let levelMultiplier = $state(conceptGraph.nodeLevelMultiplier);
    let simpleDistance = $state(conceptGraph.simpleDistance);
    let hiddenDistance = $state(conceptGraph.hiddenDistance);

    const thousands = (value : number) => `${Math.round(value / 1000)}k`;

    function setDistances(simple : number, hidden : number){
        simpleDistance = simple;
        hiddenDistance = Math.max(simple, hidden);
        conceptGraph.setLODDistances(simpleDistance, hiddenDistance);
    }
</script>

<Slider label="Taille" value={baseSize} min={4} max={40} onchange={(v) => conceptGraph.setNodeBaseSize(baseSize = v)}/>
<Slider label="Par niveau" value={levelMultiplier} min={1} max={2.5} step={0.05} format={(v) => `×${v.toFixed(2)}`} onchange={(v) => conceptGraph.setNodeLevelMultiplier(levelMultiplier = v)}/>
{#if conceptGraph.mode === '3d'}
    <Slider label="Texte jusqu'à" value={simpleDistance} min={0} max={50000} step={1000} format={thousands} onchange={(v) => setDistances(v, hiddenDistance)}/>
    <Slider label="Visible jusqu'à" value={hiddenDistance} min={0} max={1000000} step={1000} format={thousands} onchange={(v) => setDistances(simpleDistance, v)}/>
{/if}
