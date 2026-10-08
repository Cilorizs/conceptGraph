import { global, pendingModifStorer} from "../global.svelte";
import { getAllLinksOfNode } from "./links";

export function deleteNode(nodes : [Node], links : [Link], nodeId : number){
    for(let i = 0; i < nodes.length; i++){
        if(nodeId === nodes[i].id){
            nodes.splice(i, 1);

            for(const j of getAllLinksOfNode(links, nodeId).reverse()){
                pendingModifStorer.removeLink(links[j].source.id, links[j].target.id);
                links.splice(j, 1);
            }
        }
    }

    pendingModifStorer.removeNode(nodeId);
}

export function deleteSelectedNodes(){
    for(let node of global.selectedNode.sources)
        deleteNode(global.data.nodes, global.data.links, node.id);

    global.selectedNode.sources.clear();

    global.conceptGraph.update(global.data);
}

