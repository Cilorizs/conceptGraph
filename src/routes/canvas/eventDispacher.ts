import { selectNode } from './nodeSelection.ts';
import {startEditing} from "./nodeEditing.js";
import { global } from "../global.svelte.js";

export function onNodeClickEvent(node : Node, event : PointerEvent){
    if(node.id == global.lastNodeIdClicked)
        startEditing(node);
    else{
        global.lastNodeIdClicked = node.id;
        selectNode(node,event);
    }
}

