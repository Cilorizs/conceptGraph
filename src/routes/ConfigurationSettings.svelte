<script lang="ts">
    import type { SettingDefinition } from '$lib/configurations';
    import { conceptGraph } from './global.svelte';
    import Section from './ui/Section.svelte';
    import Slider from './ui/Slider.svelte';

    // Created again for each configuration.
    const { definition, settings } = conceptGraph.active;
    const sections = Map.groupBy(definition.settings, (setting) => setting.section);
    let values = $state({ ...settings });

    const formats = {
        multiplier : (value : number) => `×${value.toFixed(2)}`,
        thousands : (value : number) => `${Math.round(value / 1000)}k`,
        precise : (value : number) => value.toFixed(4)
    };

    function change({ key } : SettingDefinition, value : number){
        values[key] = value;
        conceptGraph.setSetting(key, value);
    }
</script>

{#each sections as [title, settings]}
<Section {title}>
    {#each settings as setting}
    <Slider label={setting.label} value={values[setting.key]} min={setting.min} max={setting.max} step={setting.step}
        logarithmic={setting.logarithmic} format={setting.format && formats[setting.format]} onchange={(value) => change(setting, value)}/>
    {/each}
</Section>
{/each}
