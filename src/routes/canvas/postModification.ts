import { global } from "../global.svelte";

export function addEditedNodeToModifyModification(){
    global.pendingModifStorer.modifyNode(global.editedNode);
}
