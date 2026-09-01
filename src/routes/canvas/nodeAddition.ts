import { global } from "../global.svelte";

export function addNode(node : Node){
    global.data.nodes.push(node);
    global.conceptGraph.update();
}
