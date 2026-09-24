import { global } from "../global.svelte.js";

export function openEditor(node){
    global.showEditor = true;
    global.editedNode = node;
    global.editorData = node.data;
}
export function closeEditor(){
    global.showEditor = false; 
    global.editedNode = undefined;
    global.lastNodeIdClicked = undefined;
}
