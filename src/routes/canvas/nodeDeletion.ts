import { global, conceptGraph, pendingModifStorer, graphHTMLElementDrawer, graphData} from "../global.svelte";
import { getAllLinksIndexOfNode } from "./links";
import type { Node, Link } from "$lib/server/db/schema";

function deleteNode(nodes : [Node], links : [Link], nodeId : number){
    for(let i = 0; i < nodes.length; i++){
        if(nodeId === nodes[i].id){
            nodes.splice(i, 1);

            for(const j of getAllLinksIndexOfNode(links, nodeId).reverse()){
                pendingModifStorer.removeLink(links[j].source.id, links[j].target.id);
                links.splice(j, 1);
            }
        }
    }

    graphHTMLElementDrawer.removeHTMLElement(nodeId);
    pendingModifStorer.removeNode(nodeId);
}

export function deleteSelectedNodes(){
    for(let node of global.selectedNode.sources)
        deleteNode(graphData.nodes, graphData.links, node.id);

    global.selectedNode.sources.clear();

    //graphHTMLElementDrawer.updateNodes(graphData.nodes);
    conceptGraph.update(graphData);
}

