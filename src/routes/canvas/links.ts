import { conceptGraph, pendingModifStorer, global} from "../global.svelte";

export function getLinkPosition(links : [Link], sourceId : number, targetId : number){
    return links.findIndex((el) => isLinkEqual(el, sourceId, targetId) || isLinkEqual(el, targetId, sourceId));
}

export function getAllLinksIndexOfNode(links : [Link], sourceId : number){
    let nodesLinks = [];

    for(var i = 0; i < links.length; i++){
        if(isVertex(links[i], sourceId)){
            nodesLinks.push(i);
        }
    }

    return nodesLinks;
}

export function getAllLinksOfNode(links : [Link], sourceId : number){
    return getAllLinksIndexOfNode(links, sourceId).map(i => links[i]);
}

export function makeLinks(sourceNodes : [Node], targetNodes : [Node]){
    for(const sourceNode of sourceNodes)
        for(const targetNode of targetNodes)
            toggleLink(sourceNode, targetNode);

    conceptGraph.update(global.data);
}

function toggleLink(sourceNode : Node, targetNode : Node){
    const linkId = getLinkPosition(global.data.links, sourceNode.id, targetNode.id);
    if(linkId !== -1)
        deleteLink(global.data.links, linkId)
    else
        addLink(global.data.links, sourceNode, targetNode);
}

function deleteLink(links : [Link], linkId : number){
    pendingModifStorer.removeLink(links[linkId].source.id, links[linkId].target.id)
    links.splice(linkId, 1);
}

function addLink(links : [Link], sourceNode : Node, targetNode : Node){
    pendingModifStorer.addLink(sourceNode.id, targetNode.id)
    // As created in the database.
    global.data.links.push({source : sourceNode, target: targetNode, type: "text", data: ""});
}

function isLinkEqual(link : Link, sourceId : number, targetId : number) : boolean {
    return  (link.source.id == sourceId && link.target.id == targetId);
}

function isVertex(link : Link, nodeId : number){
    return (link.source.id == nodeId) || (link.target.id == nodeId);
}
