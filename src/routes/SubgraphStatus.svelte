<script lang="ts">
    import { hideSubgraph } from './canvas/subgraph';
    import { nodeName } from './canvas/nodeName';
    import { global } from './global.svelte';

    let starts = $derived(global.data.nodes.filter(({ id }) => global.subgraphStarts.includes(id)));
    let count = $derived(global.data.nodes.filter(({ id }) => global.subgraphNodes?.has(id)).length);
</script>

{#if global.subgraphNodes && starts.length}
<div class="ui-surface notice">
    <span class="name">Sous-graphe de {starts.length > 1 ? `${starts.length} nœuds` : `« ${nodeName(starts[0])} »`}</span>
    <span class="count" role="status">{count} nœud{count > 1 ? 's' : ''} sur {global.data.nodes.length}</span>
    <button class="ui-btn" title="Tout réafficher (P)" onclick={hideSubgraph}>Tout réafficher</button>
</div>
{/if}

<style>
    .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .count { flex: none; color: var(--ui-muted); }
</style>
