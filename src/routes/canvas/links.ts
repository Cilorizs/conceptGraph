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

export function makeLinks(sourceNodes : Iterable<Node>, targetNodes : Iterable<Node>){
    for(const sourceNode of sourceNodes)
        for(const targetNode of targetNodes)
            toggleLink(sourceNode, targetNode);

    conceptGraph.update(global.data);
    showLinkChanges();
}

/** Brings the highlighted links and the subgraph shown up to date with the links. */
export function showLinkChanges(){
    refreshHighlightedLinks();
    refreshSubgraph();
}

function toggleLink(sourceNode : Node, targetNode : Node){
    const linkId = getLinkPosition(global.data.links, sourceNode.id, targetNode.id);
    if(linkId !== -1)
        deleteLink(global.data.links, linkId)
    else
        addLink(sourceNode, targetNode);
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
