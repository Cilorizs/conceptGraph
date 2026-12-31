import { global, conceptGraph, pendingModifStorer, nodeHTMLElementDrawer } from "../global.svelte";
import { getAllLinksIndexOfNode, showLinkChanges } from "./links";
import type { Node, GraphLink } from "$lib/db/schema";

function deleteNode(nodes : Node[], links : GraphLink[], nodeId : number){
    for(let i = 0; i < nodes.length; i++){
        if(nodeId === nodes[i].id){
            nodes.splice(i, 1);

            for(const j of getAllLinksIndexOfNode(links, nodeId).reverse()){
                pendingModifStorer.removeLink(links[j].source.id, links[j].target.id);
                links.splice(j, 1);
            }
        }
    }

    nodeHTMLElementDrawer.removeHTMLElement(nodeId);
    pendingModifStorer.removeNode(nodeId);
}

export function deleteSelectedNodes(){
    for(let node of global.selectedNode.sources)
        deleteNode(global.data.nodes, global.data.links, node.id);

    global.selectedNode.sources.clear();

    conceptGraph.update(global.data);
    showLinkChanges();
}

