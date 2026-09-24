<script>
import { pendingModifStorer } from './global.svelte';
import {enhance} from '$app/forms';

</script>


<div class="z-10 fixed border-2 border-solid mt-8 ml-1 p-1">
    <form method="POST" use:enhance>
    <input type="hidden" id="modif" name="modification"/>
    <button type="submit" onclick={() => { document.getElementById("modif").value = JSON.stringify(pendingModifStorer.getPendingModification()); pendingModifStorer.clear()}}>save</button>
    </form>
</div>
