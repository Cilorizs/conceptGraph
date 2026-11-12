<script lang="ts">
import {onMount} from 'svelte';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import {global, conceptGraph, graphHTMLElementDrawer } from '../global.svelte.js';
    import {getSubgraphOfNode} from './subgraph.ts';

let graphContainer : HTMLDivElement;

onMount( async () => {
        conceptGraph.draw(graphContainer, global.data);
        });

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    if (event.key === 'L') makeLinks(global.selectedNode.sources, global.selectedNode.targets);
    if (event.key === 'D') deleteSelectedNodes();
    if (event.key === '+') addNode();
    if (event.key === 'O') {
        let l = getSubgraphOfNode(global.selectedNode.sources.values().next().value);
        graphHTMLElementDrawer.setOpacityOfEveryNodeNotIn(l.nodes);
        conceptGraph.refresh();
    }
    if (event.key === 'P') {
        graphHTMLElementDrawer.resetOpacityOfEveryNode();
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

    .img{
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
