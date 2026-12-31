<script lang="ts">
    import { global } from './global.svelte';
    import { shortcuts } from './shortcuts';
    import Dialog from './ui/Dialog.svelte';
</script>

{#if global.showHelp}
<Dialog title="Raccourcis" oncancel={() => global.showHelp = false}>
    <div class="sections">
        {#each shortcuts as [section, actions]}
        <section>
            <h3>{section}</h3>
            <dl>
                {#each actions as [action, keys]}
                <dt>{action}</dt><dd>{keys}</dd>
                {/each}
            </dl>
        </section>
        {/each}
    </div>
</Dialog>
{/if}

<style>
    .sections { overflow-y: auto; outline: none; padding-right: 10px; display: flex; flex-direction: column; gap: 16px; }
    h3 { font-weight: 600; margin-bottom: 4px; }
    dl { display: grid; grid-template-columns: 1fr auto; }
    dt, dd { padding: 3px 0; border-top: 1px solid var(--ui-line); }
    dt { color: var(--ui-muted); }
    dd { padding-left: 16px; text-align: right; }
</style>
