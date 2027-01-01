<script lang="ts">
    import { cssClassName } from '$lib/db/classStyle';
    import type { Class, Node } from '$lib/db/schema';
    import { isClassHidden, setHiddenClasses, toggleClass } from './canvas/nodeFilters';
    import { global } from './global.svelte';

    let hiddenCount = $derived(global.hiddenClasses.size ? global.data.nodes.filter((node : Node) => isClassHidden(node)).length : 0);
</script>

<div class="chips">
    {#each global.data.classes as { name } (name)}
    <button class="ui-btn" role="switch" aria-checked={!global.hiddenClasses.has(name)} title="{global.hiddenClasses.has(name) ? 'Afficher' : 'Masquer'} les nœuds de la classe {name}" onclick={() => toggleClass(name)}>
        <span class="swatch ui-swatch {cssClassName(name)}"></span><span class="name">{name}</span>
    </button>
    {/each}
</div>
<div class="ui-group all">
    <button class="ui-btn" disabled={!global.hiddenClasses.size} onclick={() => setHiddenClasses([])}>Tout afficher</button>
    <button class="ui-btn" disabled={global.hiddenClasses.size === global.data.classes.length} onclick={() => setHiddenClasses(global.data.classes.map(({ name } : Class) => name))}>Tout masquer</button>
</div>
<p role="status">{hiddenCount ? `${hiddenCount} ${hiddenCount > 1 ? 'nœuds masqués' : 'nœud masqué'}, toujours dans la base.` : 'Cliquez sur une classe pour masquer ses nœuds.'}</p>

<style>
    .chips { display: flex; flex-wrap: wrap; gap: 4px; }
    .chips > button { max-width: 100%; padding: 0 7px; font-size: 12px; }
    .name { overflow: hidden; text-overflow: ellipsis; }
    [aria-checked=false] { background: transparent; border-style: dashed; color: var(--ui-muted); }
    [aria-checked=false] > .name { text-decoration: line-through; }
    [aria-checked=false] > .swatch { opacity: 0.35; }
    .all > button { flex: 1; }
    p { color: var(--ui-muted); }
    /* The swatch takes its colors from the class itself, whatever its other rules. */
    .swatch {
        flex: none;
        width: 12px !important;
        height: 12px !important;
        padding: 0 !important;
        border-width: 2px !important;
        border-radius: 3px !important;
    }
</style>
