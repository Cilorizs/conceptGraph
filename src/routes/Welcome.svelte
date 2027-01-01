<script lang="ts">
    import type { Example } from '$lib/examples';
    import { addNode } from './canvas/nodeAddition';
    import ExampleList from './ExampleList.svelte';

    let { onexample, onimport } : { onexample : (example : Example) => Promise<void>, onimport : () => void } = $props();
</script>

<!-- Beside the graph rather than in it: the graph would take the clicks. -->
<div class="welcome">
    <section aria-label="Pour commencer">
        <h1>Votre graphe est vide</h1>
        <p>Des concepts, rangés par niveaux et reliés entre eux. Tout reste dans votre navigateur.</p>
        <button class="ui-btn" onclick={addNode}>Créer un premier nœud</button>
        <button class="ui-btn" onclick={onimport}>Importer un fichier .db</button>
        <h2>Ou ouvrir un exemple</h2>
        <ExampleList onchoose={onexample}/>
        <p>Vous pouvez aussi déposer un fichier sur la page, ou appuyer sur + pour ajouter un nœud.</p>
    </section>
</div>

<style>
    /* Written on the graph itself, in the color that can be seen on the background chosen by the user. */
    .welcome { position: absolute; inset: 0; display: grid; place-items: safe center; padding: 12px; overflow: auto; pointer-events: none; color: var(--graph-ink); text-align: center; }
    section { display: grid; justify-items: center; gap: 12px; max-width: 460px; font-size: 14px; line-height: 1.5; }
    h1 { font-size: 24px; font-weight: 600; }
    h2 { margin-top: 8px; font-weight: 600; }
    p { opacity: 0.75; }
    button { pointer-events: auto; width: min(300px, 100%); height: 36px; border-color: color-mix(in srgb, var(--graph-ink) 40%, transparent); background: transparent; color: inherit; }
    button:hover { background: color-mix(in srgb, var(--graph-ink) 12%, transparent); }
</style>
