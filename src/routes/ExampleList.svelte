<script lang="ts">
    import { examples, type Example } from '$lib/examples';

    let { onchoose } : { onchoose : (example : Example) => Promise<void> } = $props();

    let loading : Example | undefined = $state.raw();

    async function choose(example : Example){
        loading = example;
        await onchoose(example); // the page is then reloaded, unless it failed or the user refused
        loading = undefined;
    }
</script>

<ul>
    {#each examples as example (example.file)}
    <li>
        <button disabled={loading !== undefined} onclick={() => choose(example)}>
            <strong>{loading === example ? "Ouverture…" : example.title}</strong>
            <span>{example.description}</span>
        </button>
    </li>
    {/each}
</ul>

<style>
    /* In the colors of what is around: a dialog, or the graph itself. */
    ul { display: grid; gap: 8px; width: 100%; }
    button { display: grid; gap: 2px; width: 100%; padding: 8px 12px; border: 1px solid color-mix(in srgb, currentColor 40%, transparent); border-radius: 6px; text-align: left; line-height: 1.4; cursor: pointer; pointer-events: auto; }
    button:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
    button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
    button:disabled { opacity: 0.5; cursor: default; }
    strong { font-weight: 600; }
    span { font-size: 12px; opacity: 0.75; }
</style>
