<script lang="ts">
    import type { Snippet } from 'svelte';
    let { title, open = false, children } : { title : string, open? : boolean, children : Snippet } = $props();
</script>

<details {open}>
    <summary>{title}</summary>
    <div class="content">{@render children()}</div>
</details>

<style>
    details { border-bottom: 1px solid var(--ui-line); }
    summary { padding: 8px 12px; font-weight: 600; cursor: pointer; }
    summary:hover { background: var(--ui-raised); }
    .content { display: grid; gap: 6px; padding: 2px 12px 12px; }
</style>
