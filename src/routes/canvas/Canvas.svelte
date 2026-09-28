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
    if (event.key === 'L') makeLinks(global.selectedNode.sources, global.selectedNode.targets);
    if (event.key === 'D') deleteSelectedNodes();
    if (event.key === '+') addNode();
}
</script>

<style>
:global  {
    .node {
        padding: 5px;
        border-radius: 8px;
        color : black;
        position: absolute;
        width: max-content;
        min-width: 100px; 
        min-height: 30px; 
        max-width: 1500px;
        font-size: 100px;
        h1{font-size: 150px}
        flex-shrink: 0;
        background-color: rgba(255,255,255,0.8);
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
