<script lang="ts">
import {onMount} from 'svelte';
import { ConceptGraph } from './ConceptGraph.ts';
import {makeLinks} from './links.ts';
import {deleteSelectedNodes} from './nodeDeletion.ts';
import {addNode} from './nodeAddition.ts';
import { global, pendingModifStorer} from '../global.svelte.js';
import {enhance} from '$app/forms';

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
<form method="POST" use:enhance>
<input type="hidden" id="modif" name="modification"/>
<button type="submit" onclick={() => { document.getElementById("modif").value = JSON.stringify(pendingModifStorer.getPendingModification()); pendingModifStorer.clear()}}>save</button>
</form>
<svelte:window onkeydown={handleKeydown}></svelte:window>
