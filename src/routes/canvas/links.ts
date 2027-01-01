import type { GraphLink, Node } from "$lib/db/schema";
import { conceptGraph, pendingModifStorer, global} from "../global.svelte";
import { refreshHighlightedLinks } from "./nodeSelection";
import { refreshSubgraph } from "./subgraph";

export function getLinkPosition(links : GraphLink[], sourceId : number, targetId : number){
    return links.findIndex((el) => isLinkEqual(el, sourceId, targetId) || isLinkEqual(el, targetId, sourceId));
}

export function getAllLinksIndexOfNode(links : GraphLink[], sourceId : number){
    let nodesLinks : number[] = [];

    for(var i = 0; i < links.length; i++){
        if(isVertex(links[i], sourceId)){
            nodesLinks.push(i);
        }
    }

    return nodesLinks;
}

export function getAllLinksOfNode(links : GraphLink[], sourceId : number){
    return getAllLinksIndexOfNode(links, sourceId).map(i => links[i]);
}

/** Whether `makeLinks` would remove the links between these nodes rather than add some. */
export function areAllLinked(links : GraphLink[], sources : Iterable<Node>, targets : Iterable<Node>){
    const targetIds = [...targets].map(({ id }) => id);
    if(!targetIds.length) return false;
    const linked = new Set(links.flatMap(({ source, target }) => [`${source.id},${target.id}`, `${target.id},${source.id}`]));
    return [...sources].every(({ id }) => targetIds.every((targetId) => linked.has(`${id},${targetId}`)));
}

/** Adds the links missing between the sources and the targets or, if there are none, removes them all. */
export function makeLinks(sourceNodes : Iterable<Node>, targetNodes : Iterable<Node>){
    const targets = [...targetNodes];
    const pairs = [...sourceNodes].flatMap((source) => targets.map((target) => [source, target] as const));
    const missing = pairs.filter(([source, target]) => getLinkPosition(global.data.links, source.id, target.id) === -1);

    for(const [source, target] of missing) addLink(source, target);
    if(!missing.length)
        for(const [source, target] of pairs) deleteLink(global.data.links, getLinkPosition(global.data.links, source.id, target.id));

    conceptGraph.update(global.data);
    showLinkChanges();
}

/** Brings the highlighted links and the subgraph shown up to date with the links. */
export function showLinkChanges(){
    refreshHighlightedLinks();
    refreshSubgraph();
}

function deleteLink(links : GraphLink[], linkId : number){
    pendingModifStorer.removeLink(links[linkId].source.id, links[linkId].target.id)
    links.splice(linkId, 1);
}

function addLink(sourceNode : Node, targetNode : Node){
    pendingModifStorer.addLink(sourceNode.id, targetNode.id)
    // As created in the database.
    global.data.links.push({source : sourceNode, target: targetNode, type: "text", data: ""});
}

function isLinkEqual(link : GraphLink, sourceId : number, targetId : number) : boolean {
    return  (link.source.id == sourceId && link.target.id == targetId);
}

function isVertex(link : GraphLink, nodeId : number){
    return (link.source.id == nodeId) || (link.target.id == nodeId);
}
