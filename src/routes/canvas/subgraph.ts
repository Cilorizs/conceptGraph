import type { Node, LinkModified } from "$lib/server/db/schema.js";
import { global } from "../global.svelte";

/** Follows the links from a node, going through the nodes of a lower level only. */
export function getSubgraphOfNode(start : Node, allLinks : LinkModified[] = global.data.links){
    const linksOf = new Map<number, LinkModified[]>();
    for(const link of allLinks)
        for(const id of new Set([link.source.id, link.target.id])){
            const known = linksOf.get(id);
            if(known) known.push(link);
            else linksOf.set(id, [link]);
        }

    const nodes = new Map([[start.id, start]]);
    const links = new Set<LinkModified>();
    const toVisit = [start];

    for(let node = toVisit.pop(); node; node = toVisit.pop())
        for(const link of linksOf.get(node.id) ?? []){
            links.add(link);
            const other = link.source.id === node.id ? link.target : link.source;
            if(nodes.has(other.id)) continue;
            nodes.set(other.id, other);
            if((other.lvl ?? 1) < (start.lvl ?? 1)) toVisit.push(other);
        }

    return {nodes : [...nodes.values()], links : [...links]};
}
