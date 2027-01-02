<script lang="ts">
    import { ai, openAi, stopAi } from './ai.svelte';
</script>

{#if ai.status !== 'idle'}
<div class="ui-surface notice">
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
    span { max-height: 30vh; overflow-y: auto; }
    .failed { color: var(--ui-danger); }
</style>
