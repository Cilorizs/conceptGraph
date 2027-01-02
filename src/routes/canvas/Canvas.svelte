<script lang="ts">
import 'katex/dist/katex.min.css';
import {onMount} from 'svelte';
import {openAi} from '../ai.svelte';
import {isKeyTaken} from '../shortcuts';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import {startEditing} from './nodeEditing.ts';
import {clearSelection} from './nodeSelection.ts';
import {allowExternalMedia} from './externalMedia.ts';
import {global, conceptGraph, nodeHTMLElementDrawer} from '../global.svelte';
import {hideSubgraph, showSubgraph} from './subgraph.ts';
import {redo, undo} from './undo.ts';

let graphContainer : HTMLDivElement;

onMount(() => {
    conceptGraph.draw(graphContainer, global.data);
    return () => conceptGraph.destroy();
});

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    if (isKeyTaken(event)) return;

    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
        if (key !== 'z' && key !== 'y') return; // a shortcut of the browser
        event.preventDefault();
        if (key === 'y' || event.shiftKey) redo();
        else undo();
        return;
    }
    if (event.altKey && /^\p{L}$/u.test(key)) return; // a shortcut of the browser too, such as Alt+D
    // What is hidden stays so, as with the other filters: Escape is too easily pressed.
    if (event.key === 'Escape' && !clearSelection() && (global.subgraphNodes || !hideSubgraph())) conceptGraph.back();
    // On a button or a slider, Enter is for it.
    if (event.key === 'Enter' && !(event.target as HTMLElement).closest?.('button, input, summary') && global.selectedNode.sources.size === 1) {
        event.preventDefault(); // the editor must not receive it
        startEditing(global.selectedNode.sources.values().next().value!);
        return;
    }
    if (event.key === '?') global.showHelp = true;
    if (key === 'c') conceptGraph.showAll();
    if (key === 'l' && !event.repeat) makeLinks(global.selectedNode.sources, global.selectedNode.targets);
    if (event.key === 'Delete') deleteSelectedNodes();
    if (event.key === '+' || event.code === 'NumpadAdd' || (event.code === 'Equal' && event.shiftKey)) {
        event.preventDefault();
        addNode();
    }
    if (key === 'i') {
        event.preventDefault(); // the field of the request must not receive it
        openAi();
    }
    if (key === 'o') showSubgraph();
    if (key === 'p') hideSubgraph();
}

function showExternalMedia() {
    allowExternalMedia(global.data.database.id);
    global.isMediaBlocked = false;
    for (const node of global.data.nodes)
        if (node.type !== 'text' && nodeHTMLElementDrawer.hasElement(node.id)) nodeHTMLElementDrawer.updateNode(node);
}
</script>

<style>
:global  {

    .node {
        padding: 30px;
        border-radius: 20px;
        position: absolute;
        left: 0;
        top: 0;
        contain: layout style;
        /* As wide as its text, up to a limit that is the same for all the nodes of a level, as their height is. */
        width: max-content;
        min-width: 100px;
        max-width: var(--node-max-width);
        height: var(--node-height);
        align-content: safe center;
        overflow: hidden;
        font-size: 100px;
        font-weight: 600;
        h1 { font-size: 1.5em; }
        > audio { width: 900px; max-width: 100%; }
        flex-shrink: 0;
        background-color: #fff9ef;
        user-select: none;
    }

    .text, .md > p:only-child, .md > :is(h1, h2, h3, h4, h5, h6):first-child + p:is(:last-child, :has(+ div:last-child)) {
        text-align: center;
    }

    .plot-view {
        /* These colors are mixed with the one of the text, to be seen on a light card as on a dark one. */
        --plot-grid: color-mix(in srgb, currentColor 15%, transparent);
        --plot-1: color-mix(in srgb, #d2451e 75%, currentColor);
        --plot-2: color-mix(in srgb, #1f78c8 75%, currentColor);
        --plot-3: color-mix(in srgb, #2f9a4a 75%, currentColor);
        --plot-4: color-mix(in srgb, #9a4fc0 75%, currentColor);
        --plot-5: color-mix(in srgb, #c98a00 75%, currentColor);
        /* The size is known before the drawing, and follows the one of the text. It is also in cardMetrics.ts. */
        width: 9em;
        max-width: 100%;
        aspect-ratio: 3 / 2;
        margin-inline: auto;
        overflow: hidden;
    }
    .plot-error { display: grid; place-items: center; border: 4px dashed currentColor; width: 18em; font-size: 0.5em; text-align: center; }
    .plot > .plot-view { width: auto; height: 100%; }
    .img > img { max-height: 100%; }
    .md img { max-height: calc(var(--node-height) / 2); }

    .md {
        h1, h2, h3, h4, h5, h6 { font-weight: 850; line-height: 1.3; text-align: center; text-wrap: balance; }
        /* The sizes of the titles are also in cardMetrics.ts. */
        h2 { font-size: 1.25em; }
        h3 { font-size: 1.1em; }
        /* A line between the title of a node and its content. */
        > :is(h1, h2, h3, h4, h5, h6):first-child:not(:last-child) {
            margin-bottom: 0.25em;
            padding-bottom: 0.2em;
            border-bottom: 5px solid color-mix(in srgb, currentColor 30%, transparent);
        }
        ol, ul, li, menu {
          list-style: disc inside;
        }
    }
}
.media { position: absolute; z-index: 2147483647; left: 50%; bottom: 12px; transform: translateX(-50%); max-width: calc(100% - 24px); display: flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--ui-line); border-radius: 8px; }
</style>

<div bind:this={graphContainer} id="graph" class="relative min-w-0 flex-1 overflow-hidden touch-none">
    {#if global.isMediaBlocked}
    <div class="media ui-surface" role="status">
        <span>Cette base veut charger des médias d'autres sites, qui sauraient que vous l'ouvrez.</span>
        <button class="ui-btn" onclick={showExternalMedia}>Charger</button>
        <button class="ui-btn" onclick={() => global.isMediaBlocked = false}>Ignorer</button>
    </div>
    {/if}
</div>
<svelte:window onkeydown={handleKeydown}></svelte:window>
