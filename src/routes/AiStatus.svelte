<script lang="ts">
    import { ai, openAi, stopAi } from './ai.svelte';
</script>

{#if ai.status !== 'idle'}
<div class="ui-surface">
    <span class={{ failed : ai.status === 'failed' }} role="status">{ai.message}</span>
    {#if ai.status === 'running'}
    <button class="ui-btn" onclick={stopAi}>Arrêter</button>
    {:else}
    {#if ai.status === 'failed'}<button class="ui-btn" onclick={openAi}>Revoir la demande</button>{/if}
    <button class="ui-btn" onclick={() => ai.status = 'idle'}>Fermer</button>
    {/if}
</div>
{/if}

<style>
    /* Above the nodes, whose z-index can be anything. */
    div { position: absolute; z-index: 2147483647; left: 50%; top: 12px; transform: translateX(-50%); width: max-content; max-width: min(640px, calc(100% - 24px)); display: flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--ui-line); border-radius: 8px; }
    span { max-height: 30vh; overflow-y: auto; }
    .failed { color: var(--ui-danger); }
</style>
