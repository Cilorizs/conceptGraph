<script lang="ts">
    import { avoidSelected, getAvoidable, stopAvoiding, useSelectedEnds } from './canvas/pathEnds';
    import { nodeName } from './canvas/nodeName';
    import { global } from './global.svelte';

    let hasBoth = $derived(global.selectedNode.sources.size > 0 && global.selectedNode.targets.size > 0);
    let avoidable = $derived(getAvoidable());
    let avoided = $derived(global.data.nodes.filter(({ id }) => global.pathEnds.avoided.includes(id)));
</script>

<p>Étapes de plus que le chemin le plus court.</p>
<div class="actions">
    <button class="ui-btn" title={hasBoth ? "Montrer les chemins entre les sources et les cibles sélectionnées" : "Choisissez d'abord une source avec un clic, et une cible avec Maj+clic"} disabled={!hasBoth} onclick={useSelectedEnds}>Depuis la sélection</button>
    <button class="ui-btn" title={avoidable.length ? "Chercher des chemins qui ne passent pas par ce nœud" : "Sélectionnez d'abord un nœud entre les sources et les cibles"} disabled={!avoidable.length} onclick={avoidSelected}>Éviter ce nœud</button>
</div>
{#if avoided.length}
<p>Nœuds évités, à cliquer pour les remettre :</p>
<div class="actions">
    {#each avoided as node (node.id)}
    <button class="ui-btn" title="Ne plus éviter « {nodeName(node)} »" onclick={() => stopAvoiding(node.id)}><span class="name">{nodeName(node)}</span> ×</button>
    {/each}
</div>
{/if}

<style>
    p { color: var(--ui-muted); }
    .actions { display: flex; flex-wrap: wrap; gap: 4px; }
    .actions > button { max-width: 100%; padding: 0 7px; font-size: 12px; }
    .name { overflow: hidden; text-overflow: ellipsis; }
</style>
