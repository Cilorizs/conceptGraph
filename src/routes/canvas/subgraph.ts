import type { Node } from "$lib/server/db/schema.js";
import { getAllLinksOfNode } from "./links";
import { global } from "../global.svelte";

export function getSubgraphOfNode(node : Node){
    let subgraph = {nodes : [] , links : []};
    subgraph.nodes.push(node);

    addSubgraphUntilLvl(node, subgraph, node.lvl)

    return subgraph;
}

function addSubgraphUntilLvl(node, subgraph, lvl){
    for(let link of getAllLinksOfNode(global.data.links, node.id)){
        if(!subgraph.links.find((l) => link === l))
            {
                subgraph.links.push(link);
                let otherNode = (link.source === node) ? link.target : link.source;
                if(!subgraph.nodes.find((n) => otherNode === n))
                    {
                        subgraph.nodes.push(otherNode);
                        if(otherNode.lvl < lvl){
                            addSubgraphUntilLvl(otherNode, subgraph, lvl);
                        }
                    }
            }
    }
}
