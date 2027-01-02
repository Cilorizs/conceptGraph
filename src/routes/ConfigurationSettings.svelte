<script lang="ts">
    import { toHexColor } from '$lib/configurations';
    import { changeSetting } from './canvas/undo';
    import { conceptGraph, global } from './global.svelte';
    import PathEnds from './PathEnds.svelte';
    import ColorField from './ui/ColorField.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    // Created again for each configuration.
    const { definition, settings } = conceptGraph.active;
    const sections = Map.groupBy(definition.settings, (setting) => setting.section);
    let values = $derived.by(() => {
        void global.settingRevision;
        return { ...settings };
    });

    const formats = {
        multiplier : (value : number) => `×${value.toFixed(2)}`,
        thousands : (value : number) => `${Math.round(value / 1000)}k`,
        pixels : (value : number) => `${value} px`,
        degrees : (value : number) => `${value}°/s`,
        more : (value : number) => value ? `+${value}` : '0',
        precise : (value : number) => value.toFixed(4)
    };
</script>

{#each sections as [title, settings]}
<Section {title} open={settings.some(({ isMain }) => isMain)}>
    {#each settings as setting}
    {#if setting.isColor}
    <ColorField label={setting.label} bind:value={() => toHexColor(values[setting.key]), (color) => changeSetting(setting.key, parseInt(color.slice(1), 16))}/>
    {:else if setting.choices}
    <div class="choices" role="group" aria-label={setting.label}>
        {#each setting.choices as choice, value}
        <button class="ui-btn" aria-pressed={values[setting.key] === value} onclick={() => changeSetting(setting.key, value)}>{choice}</button>
        {/each}
    </div>
    {:else}
    <Slider label={setting.label} value={values[setting.key]} min={setting.min} max={setting.max} step={setting.step}
        logarithmic={setting.logarithmic} format={setting.format && formats[setting.format]} onchange={(value) => changeSetting(setting.key, value)}/>
    {/if}
    {/each}
    {#if definition.label === 'Chemins' && title === 'Chemins'}<PathEnds/>{/if}
</Section>
{/each}

<style>
    .choices { display: flex; flex-wrap: wrap; gap: 4px; }
    .choices > button { padding: 0 7px; font-size: 12px; }
</style>
