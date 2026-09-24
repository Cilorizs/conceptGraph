<script lang="ts">
import { enhance } from '$app/forms';
import { global, pendingModifStorer } from './global.svelte';

function saveDataToDatabase(){
    document.getElementById("modif").value = JSON.stringify(pendingModifStorer.getPendingModification());
    pendingModifStorer.clear();
}

function updateSelectedNodesClass(clsName : string){
    for(let node of global.selectedNode.sources){
        node.class = clsName;
        pendingModifStorer.modifyNode(node);
    }

    global.conceptGraph.updateNodesElementClasses(global.selectedNode, global.data.classes, clsName);
}

</script>

<div class="z-10 fixed">
    <form method="POST" use:enhance>
        <input type="hidden" id="modif" name="modification"/>
        <button type="submit" onclick={() => saveDataToDatabase()} class="hover:bg-white border-2 border-solid mt-8 ml-1 p-1">save</button>
    </form>

    <div class="grid grid-cols1 gap-1 mt-8">
        {#each global.data.classes as cls}
        <button class="border-2 border-solid ml-1 p-1" onclick={() => updateSelectedNodesClass(cls.name)}>{cls.name}</button>
        {/each}

    </div>
</div>
