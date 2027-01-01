<script lang="ts">
    import { addNode } from './canvas/nodeAddition';

    let { onexample, onimport } : { onexample : () => Promise<void>, onimport : () => void } = $props();

    let isLoading = $state(false);

    async function openExample(){
        isLoading = true;
        await onexample(); // the page is then reloaded, unless it failed
        isLoading = false;
    }
</script>

<!-- Beside the graph rather than in it: the graph would take the clicks. -->
<div class="welcome">
    <section aria-label="Pour commencer">
        <h1>Votre graphe est vide</h1>
        <p>Des concepts, rangés par niveaux et reliés entre eux. Tout reste dans votre navigateur.</p>
        <button class="ui-btn" onclick={addNode}>Créer un premier nœud</button>
        <button class="ui-btn" disabled={isLoading} onclick={openExample}>{isLoading ? "Ouverture…" : "Ouvrir l'exemple : la physique au lycée"}</button>
        <button class="ui-btn" onclick={onimport}>Importer un fichier .db</button>
        <p>Vous pouvez aussi déposer un fichier sur la page, ou appuyer sur + pour ajouter un nœud.</p>
    </section>
</div>

<style>
    /* Written on the graph itself, in the color that can be seen on the background chosen by the user. */
    .welcome { position: absolute; inset: 0; display: grid; place-items: safe center; padding: 12px; overflow: auto; pointer-events: none; color: var(--graph-ink); text-align: center; }
    section { display: grid; justify-items: center; gap: 12px; max-width: 460px; font-size: 14px; line-height: 1.5; }
    h1 { font-size: 24px; font-weight: 600; }
    p { opacity: 0.75; }
    button { pointer-events: auto; width: min(300px, 100%); height: 36px; border-color: color-mix(in srgb, var(--graph-ink) 40%, transparent); background: transparent; color: inherit; }
    button:hover { background: color-mix(in srgb, var(--graph-ink) 12%, transparent); }
</style>
