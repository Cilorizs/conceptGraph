<script lang="ts">
import { enhance } from '$app/forms';
import { pendingModifStorer } from './global.svelte';

function saveDataToDatabase(){
    document.getElementById("modif").value = JSON.stringify(pendingModifStorer.getPendingModification());
    pendingModifStorer.clear();
}

</script>

<div class="z-10 fixed border-2 border-solid mt-8 ml-1 p-1">
    <form method="POST" use:enhance>
    <input type="hidden" id="modif" name="modification"/>
    <button type="submit" onclick={() => saveDataToDatabase()} class="hover:bg-white">save</button>
    </form>
</div>
