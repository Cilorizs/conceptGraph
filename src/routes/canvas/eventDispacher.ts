import type { Node } from '$lib/db/schema';
import { selectNode, selectSources } from './nodeSelection.ts';
import {startEditing} from "./nodeEditing.js";
import { global } from "../global.svelte";

/** `refocused`: this click already moved the view to the node, so it must not unselect it. */
export function onNodeClickEvent(node : Node, event : PointerEvent, refocused = false){
    if(!refocused || !global.selectedNode.sources.has(node)) selectNode(node, event);
}

export function onNodeDoubleClickEvent(node : Node){
    selectSources([node], true); // the first click unselected it if it was selected
    startEditing(node);
}
