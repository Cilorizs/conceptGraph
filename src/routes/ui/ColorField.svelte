<script lang="ts">
    import { parseHex } from '$lib/db/classStyle';

    /** A color as `#rrggbb`, chosen in the palette of the browser or typed. */
    let { label, value = $bindable() } : { label : string, value : string } = $props();
</script>

<div class="row">
    <span>{label}</span>
    <input type="color" aria-label={label} bind:value/>
    <input type="text" class="ui-field" aria-label="{label}, code hexadécimal" maxlength="7" spellcheck="false" {value}
        oninput={(event) => value = parseHex(event.currentTarget.value) ?? value}
        onchange={(event) => event.currentTarget.value = value}/>
</div>

<style>
    .row { display: grid; grid-template-columns: 84px minmax(24px, 48px) minmax(76px, 1fr); align-items: center; gap: 6px; }
    input[type="color"] { width: 100%; height: 28px; padding: 2px; border: 1px solid var(--ui-line); border-radius: 6px; background: var(--ui-raised); cursor: pointer; }
    input[type="color"]:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
    .ui-field { font-family: monospace; padding: 4px 6px; }
</style>
