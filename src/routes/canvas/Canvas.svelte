<script lang="ts">
import {onMount} from 'svelte';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import {global, conceptGraph, graphData, selectedNode} from '../global.svelte.js';

let graphContainer : HTMLDivElement;

onMount( async () => {
        conceptGraph.draw(graphContainer, graphData);
        });

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    if (event.key === 'L') makeLinks(selectedNode.sources, selectedNode.targets);
    if (event.key === 'D') deleteSelectedNodes();
    if (event.key === '+') addNode();
    if (event.key === 'o') conceptGraph.hightlightLinks([graphData.links[0]]);
}
</script>

<style>
:global  {
    .node {
        padding: 10px;
        border-radius: 20px;
        color : black;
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

    .sourceSelected {
        background-color: rgba(128,128,255,0.5);
    }
    .targetSelected {
        background-color: rgba(255,128,128,0.5);
    }
}
</style>

<div bind:this={graphContainer} id="3d-graph"></div>
<svelte:window onkeydown={handleKeydown}></svelte:window>
