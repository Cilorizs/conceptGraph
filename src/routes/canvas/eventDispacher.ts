import type { Node } from '$lib/db/schema';
import { selectNode } from './nodeSelection.ts';
import {startEditing} from "./nodeEditing.js";
import { global } from "../global.svelte";

/** `refocused`: this click already moved the group view to the node, so it must not open the editor. */
export function onNodeClickEvent(node : Node, event : PointerEvent, refocused = false){
    if(refocused && global.selectedNode.sources.has(node))
        global.lastNodeIdClicked = node.id;
    else if(!refocused && node.id == global.lastNodeIdClicked)
        startEditing(node);
    else{
        global.lastNodeIdClicked = node.id;
        selectNode(node,event);
    }
}

