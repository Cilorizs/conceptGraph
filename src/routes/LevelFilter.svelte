<script lang="ts">
    import type { Node } from '$lib/db/schema';
    import { getLevels, isLevelHidden, setLevelRange } from './canvas/nodeFilters';
    import { global } from './global.svelte';

    let levels = $derived(getLevels());
    let lowest = $derived(levels[0] ?? 0), highest = $derived(levels.at(-1) ?? 0);
    const clamp = (level : number) => Math.min(highest, Math.max(lowest, level));
    let min = $derived(clamp(global.levelRange.min ?? lowest)), max = $derived(clamp(global.levelRange.max ?? highest));
    let isFiltering = $derived(global.levelRange.min !== null || global.levelRange.max !== null);
    let hiddenCount = $derived(isFiltering ? global.data.nodes.filter((node : Node) => isLevelHidden(node)).length : 0);

    const share = (level : number) => highest > lowest ? (level - lowest) / (highest - lowest) : 0;

    // A handle stops at the other one.
    function moveMin(event : Event & { currentTarget : HTMLInputElement }){
        const level = Math.min(event.currentTarget.valueAsNumber, max);
        event.currentTarget.value = String(level);
        if(level !== min) setLevelRange(level, max);
    }
    function moveMax(event : Event & { currentTarget : HTMLInputElement }){
        const level = Math.max(event.currentTarget.valueAsNumber, min);
        event.currentTarget.value = String(level);
        if(level !== max) setLevelRange(min, level);
    }
</script>

{#if levels.length > 1}
<div class="range">
    <output>{min}</output>
    <div class="slider" style:--from={share(min)} style:--to={share(max)}>
        <!-- Above the other handle when both are at the highest level, to be able to go back. -->
        <input type="range" class={{ front : min === highest }} min={lowest} max={highest} value={min} aria-label="Niveau le plus bas affiché" oninput={moveMin}/>
        <input type="range" min={lowest} max={highest} value={max} aria-label="Niveau le plus haut affiché" oninput={moveMax}/>
    </div>
    <output>{max}</output>
</div>
<p role="status">{hiddenCount ? `${hiddenCount} ${hiddenCount > 1 ? 'nœuds' : 'nœud'} hors de ces niveaux, toujours dans la base.` : 'Tous les niveaux sont affichés.'}</p>
{:else}
<p>Il faut des nœuds de plusieurs niveaux pour les filtrer.</p>
{/if}

<style>
    .range { display: grid; grid-template-columns: 20px minmax(0, 1fr) 20px; align-items: center; gap: 6px; }
    output { text-align: center; font-variant-numeric: tabular-nums; }
    /* Two sliders on the same track: only their handles take the pointer. */
    .slider { --handle: 14px; position: relative; height: 24px; }
    .slider::before, .slider::after { content: ''; position: absolute; top: 10px; height: 4px; border-radius: 2px; }
    .slider::before { inset-inline: 0; background: var(--ui-line); }
    .slider::after {
        left: calc(var(--handle) / 2 + (100% - var(--handle)) * var(--from));
        right: calc(var(--handle) / 2 + (100% - var(--handle)) * (1 - var(--to)));
        background: var(--ui-accent);
    }
    input { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; margin: 0; appearance: none; background: none; pointer-events: none; outline: none; }
    .front { z-index: 2; }
    input::-webkit-slider-runnable-track { background: none; }
    input::-moz-range-track { background: none; }
    input::-webkit-slider-thumb { appearance: none; width: var(--handle); height: var(--handle); border: 2px solid var(--ui-bg); border-radius: 50%; background: var(--ui-accent); cursor: pointer; pointer-events: auto; }
    input::-moz-range-thumb { box-sizing: border-box; width: var(--handle); height: var(--handle); border: 2px solid var(--ui-bg); border-radius: 50%; background: var(--ui-accent); cursor: pointer; pointer-events: auto; }
    input:focus-visible::-webkit-slider-thumb { outline: 2px solid var(--ui-text); }
    input:focus-visible::-moz-range-thumb { outline: 2px solid var(--ui-text); }
    p { color: var(--ui-muted); }
</style>
