<script lang="ts">
import {onMount} from 'svelte';
import { ConceptGraph } from './ConceptGraph.ts';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import { global } from '../global.svelte.js';

let graphContainer : HTMLDivElement;

onMount( async () => {
        global.conceptGraph = new ConceptGraph();
        global.conceptGraph.draw(graphContainer);
        });

let x = 100;

function handleKeydown(event: KeyboardEvent) {
    if(global.showEditor) return;
    if (event.key === 'L') makeLinks();
    if (event.key === 'D') deleteSelectedNodes();
    if (event.key === '+') addNode({id : x++, type : "text", data: "ADDED NODE", tags: "", class: "sub"});
}

</script>

<style>
:global  {
    .node {
            padding: 1px 4px;
            border-radius: 4px;
            color : white;
            position: absolute;
            width: max-content;
            max-width: 1200px;
            flex-shrink: 0;
            background-color: rgba(0,0,0,0.1);
            user-select: none;
    }

    .text {
    }

    .img{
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
<button onclick={() => {if(conceptGraph) conceptGraph.makeLinks()}} class="text">aaaa</button>
<svelte:window onkeydown={handleKeydown}></svelte:window>
