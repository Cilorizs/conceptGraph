import { global } from "../global.svelte";

export function addNode(node : Node){
    global.data.nodes.push(node);
    global.pendingModification.nodes.add.push({
        id : node.id,
        type : node.type,
        data : node.data,
        tags : node.tags,
        class : node.class
    });
    global.conceptGraph.update();
}
