<script lang="ts">
    import { changeSetting } from './canvas/undo';
    import { conceptGraph, global } from './global.svelte';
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
        degrees : (value : number) => `${value}°/s`,
        precise : (value : number) => value.toFixed(4)
    };
</script>

{#each sections as [title, settings]}
<Section {title}>
    {#each settings as setting}
    <Slider label={setting.label} value={values[setting.key]} min={setting.min} max={setting.max} step={setting.step}
        logarithmic={setting.logarithmic} format={setting.format && formats[setting.format]} onchange={(value) => changeSetting(setting.key, value)}/>
    {/each}
</Section>
{/each}
