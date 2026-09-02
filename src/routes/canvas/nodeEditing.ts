import { global } from "../global.svelte.js";
import type {Class, Link, Node} from '$lib/server/db/schema';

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
