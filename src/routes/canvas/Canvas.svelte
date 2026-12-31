<script lang="ts">
import 'katex/dist/katex.min.css';
import {onMount} from 'svelte';
import {isTextField} from './graph/ConceptGraph';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import {global, conceptGraph } from '../global.svelte.js';
import {hideSubgraph, showSubgraph} from './subgraph.ts';
import {redo, undo} from './undo.ts';

let graphContainer : HTMLDivElement;

onMount(() => {
    conceptGraph.draw(graphContainer, global.data);
    return () => conceptGraph.destroy();
});

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    if (isTextField(event.target)) return;

    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
        if (key !== 'z' && key !== 'y') return; // a shortcut of the browser
        event.preventDefault();
        if (key === 'y' || event.shiftKey) redo();
        else undo();
        return;
    }
    if (event.key === 'Escape') conceptGraph.back();
    if (key === 'l') makeLinks(global.selectedNode.sources, global.selectedNode.targets);
    // D may move the camera.
    if (event.key === 'Delete' || (key === 'd' && !conceptGraph.active.usesLetterKeys)) deleteSelectedNodes();
    if (event.key === '+' || event.code === 'NumpadAdd' || (event.code === 'Equal' && event.shiftKey)) {
        event.preventDefault();
        addNode();
    }
    if (key === 'o') showSubgraph();
    if (key === 'p') hideSubgraph();
}
</script>

<style>
:global  {

    .node {
        padding: 10px;
        border-radius: 20px;
        position: absolute;
        left: 0;
        top: 0;
        contain: layout style;
        /* As wide as its text, up to a limit that is the same for all the nodes of a level. */
        width: max-content;
        min-width: 100px;
        max-width: var(--node-max-width);
        font-size: 100px;
        font-weight: 500;
        h1 { font-size: 1.5em; }
        > audio { width: 900px; max-width: 100%; }
        flex-shrink: 0;
        background-color: rgb(255,255,255);
        user-select: none;
    }

    .text, .md > p:only-child {
        text-align: center;
    }

    .md {
        ol, ul, li, menu {
          list-style: disc inside;
        }
    }
}
</style>

<div bind:this={graphContainer} id="graph" class="relative min-w-0 flex-1 overflow-hidden touch-none">
    {#if !global.data.nodes.length}
    <p class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-center" style="color: var(--graph-ink)">Base vide : importez un fichier .db, ou appuyez sur + pour ajouter un nœud.</p>
    {/if}
</div>
<svelte:window onkeydown={handleKeydown}></svelte:window>
