<script lang="ts">
    import { untrack } from 'svelte';
    import { HEIGHT_KEY, MAX_WIDTH_KEY } from '$lib/configurations';
    import type { Node } from '$lib/db/schema';
    import { checkMediaOf } from './canvas/externalMedia';
    import { fitText } from './canvas/graph/LabelLayer';
    import { addNodeElementData } from './canvas/htmlElement';
    import { findFormulaError } from './canvas/markdown';
    import { conceptGraph, nodeHTMLElementDrawer } from './global.svelte';

    /** `node` as it is saved, `text` and `type` as they are being edited. */
    let { node, text, type } : { node : Node, text : string, type : Node["type"] } = $props();

    /** Milliseconds without typing before drawing: a formula being typed is wrong most of the time. */
    const DELAY = 200;
    /** The largest scale of the card, whose text is 100 pixels high. */
    const MAX_ZOOM = 0.35, MARGIN = 16;

    let shownText = $state(untrack(() => text));
    let card : HTMLDivElement, width = $state(0);
    const { [MAX_WIDTH_KEY] : maxWidth, [HEIGHT_KEY] : height } = conceptGraph.active.settings;
    // Of the widest card, for the text not to change size at each word.
    let zoom = $derived(Math.max(0.05, Math.min(MAX_ZOOM, (width - 2 * MARGIN) / maxWidth)));
    let error = $derived(findFormulaError(type, shownText));

    $effect(() => {
        const next = text;
        const timer = setTimeout(() => shownText = next, DELAY);
        return () => clearTimeout(timer);
    });

    $effect(() => {
        const edited = { ...node, type, data : shownText };
        card.className = nodeHTMLElementDrawer.getClassName(edited);
        // An address being typed must not send a request at each letter.
        addNodeElementData(edited, card, checkMediaOf(node.data ?? ''));
        fitText([card]);
    });
</script>

<section aria-label="Aperçu">
    <div class="background" bind:clientWidth={width}>
        <div class="card" style:zoom={zoom} style:--node-max-width="{maxWidth}px" style:--node-height="{height}px"><div bind:this={card}></div></div>
    </div>
    <p class="error" role="status">{error ? `Erreur : ${error}` : ''}</p>
</section>

<style>
    section { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 4px; }
    .background { flex: 1; min-height: 0; display: grid; place-items: safe center; padding: 16px; overflow: auto; border: 1px solid var(--ui-line); border-radius: 6px; background: var(--graph-background); }
    /* The text style of the page, as in the graph. */
    .card { color: black; color-scheme: light; font-size: 16px; line-height: 1.5; }
    .card > :global(.node) { position: relative; }
    .error { height: 1.4em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-danger); }
</style>
