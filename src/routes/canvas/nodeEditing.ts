import { global } from "../global.svelte.js";
import type {Class, Link, Node} from '$lib/server/db/schema';

export function editNode(node : Node){
        global.showEditor = true;
        global.editedNode = node;
        global.editorData = node.data;
}
