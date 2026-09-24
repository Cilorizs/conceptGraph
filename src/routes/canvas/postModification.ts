import { global, pendingModifStorer } from "../global.svelte";

export function addEditedNodeToModifyModification(){
    pendingModifStorer.modifyNode(global.editedNode);
}
