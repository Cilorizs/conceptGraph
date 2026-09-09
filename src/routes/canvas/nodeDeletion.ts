import { global } from "../global.svelte";
import { getAllNodeLinks } from "./links";
import {addNodeToPendingRemoveModification} from "./postModification";

export function deleteNode(nodes : [Node], links : [Link], nodeId : number){
    for(let i = 0; i < nodes.length; i++)
    if(nodeId === nodes[i].id){
        nodes.splice(i, 1);

        for(const j of getAllNodeLinks(links, nodeId).reverse()){
            addNodeToPendingRemoveModification(nodeId);
            links.splice(j, 1);
        }
    }

    addNodeToPendingRemoveModification(nodeId);
}

export function deleteSelectedNodes(){
    for(let node of global.selectedNode.sources)
        deleteNode(global.data.nodes, global.data.links, node.id);

    global.selectedNode.sources.clear();

    global.conceptGraph.update();
}

