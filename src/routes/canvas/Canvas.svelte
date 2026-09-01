<script lang="ts">
import {onMount} from 'svelte';
import { ConceptGraph } from './ConceptGraph.ts';

let graphContainer : HTMLDivElement;
let { data } = $props();

let conceptGraph : ConceptGraph | undefined = $state();
let nodeElement = new Map();

onMount( async () => {
        conceptGraph = new ConceptGraph(data);
        conceptGraph.draw(graphContainer);
        });

function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'L') {
        conceptGraph.makeLinks();
    }
    if (event.key === 'D') {
        conceptGraph.deleteSelectedNodes();
    }
}

</script>

<style>
:global  {
    .node {padding: 1px 4px;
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
        max-height: 200px;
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
