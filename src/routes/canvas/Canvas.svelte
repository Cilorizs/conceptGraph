<script lang="ts">
import {onMount} from 'svelte';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import {global, conceptGraph, nodeHTMLElementDrawer } from '../global.svelte.js';
    import {getSubgraphOfNode} from './subgraph.ts';

let graphContainer : HTMLDivElement;

onMount( async () => {
        conceptGraph.draw(graphContainer, global.data);
        });

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    const target = event.target as HTMLElement | null;
    const textInputTypes = ['text', 'search', 'email', 'password', 'tel', 'url', 'number'];
    if (target?.isContentEditable || target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement && textInputTypes.includes(target.type))) return;

    const key = event.key.toLowerCase();
    if (key === 'l') makeLinks(global.selectedNode.sources, global.selectedNode.targets);
    if (key === 'd') deleteSelectedNodes();
    if (event.key === '+' || event.code === 'NumpadAdd' || (event.code === 'Equal' && event.shiftKey)) {
        event.preventDefault();
        addNode();
    }
    if (key === 'o') {
        let l = getSubgraphOfNode(global.selectedNode.sources.values().next().value);
        nodeHTMLElementDrawer.setOpacityOfEveryNodeNotIn(l.nodes);
        conceptGraph.hightlightSubgraphLinks(l.links);
    }
    if (key === 'p') {
        nodeHTMLElementDrawer.resetOpacityOfEveryNode();
    }
}
</script>

<style>
:global  {

    .node {
        padding: 10px;
        border-radius: 20px;
        position: absolute;
        width: max-content;
        min-width: 100px; 
        min-height: 30px; 
        max-width: 2500px;
        font-size: 100px;
        font-weight: 500;
        h1{font-size: 150px}
        flex-shrink: 0;
        background-color: rgb(255,255,255);
        user-select: none;
    }

    .sourceSelected {
        border-width: 30px;
        background-color: blue;
    }
    .targetSelected {
        border-width: 30px;
        background-color: red;
    }

    .text {
        text-align: center;
    }

    .md {
        ol, ul, li, menu {
          list-style: disc inside;
        }
    }
}
</style>

<div bind:this={graphContainer} id="3d-graph"></div>
<svelte:window onkeydown={handleKeydown}></svelte:window>
