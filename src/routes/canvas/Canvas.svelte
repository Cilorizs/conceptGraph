<script lang="ts">
import {onMount} from 'svelte';
import { ConceptGraph } from './ConceptGraph.ts';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import { global} from '../global.svelte.js';

let graphContainer : HTMLDivElement;

onMount( async () => {
        global.conceptGraph = new ConceptGraph();
        global.conceptGraph.draw(graphContainer, global.data);
        });

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    if (event.key === 'L') makeLinks();
    if (event.key === 'D') deleteSelectedNodes();
    if (event.key === '+') addNode();
}
</script>

<style>
:global  {
    .node {
        padding: 1px 4px;
        border-radius: 4px;
        color : black;
        position: absolute;
        width: max-content;
        min-width: 100px; 
        min-height: 30px; 
        max-width: 1200px;
        flex-shrink: 0;
        background-color: rgba(0,0,0,0.0);
        user-select: none;
    }

    .text {
        text-align: center;
    }

    .img{
        max-width: 150px;
    }

    .sourceSelected {
        background-color: blue;
    }
    .targetSelected {
        background-color: red;
    }
}
</style>

<div bind:this={graphContainer} id="3d-graph"></div>
<svelte:window onkeydown={handleKeydown}></svelte:window>
