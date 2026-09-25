import { global, pendingModifStorer} from "../global.svelte";

export function getLinkPosition(links : [Link], sourceId : number, targetId : number){
    for(let i = 0; i < links.length; i++){
        if( (links[i].source.id == sourceId && links[i].target.id == targetId)
            || (links[i].target.id == sourceId && links[i].source.id == targetId))
        return i;
    }
    return undefined;
}

export function getAllNodeLinks(links : [Link], sourceId : number){
    let nodesLinks = [];

    for(var i = 0; i < links.length; i++){
        if((links[i].source.id == sourceId) || (links[i].target.id == sourceId)){
            nodesLinks.push(i);
        }
    }

    return nodesLinks;
}

function deleteLink(linkId : number){
        pendingModifStorer.removeLink(global.data.links[linkId].source.id, global.data.links[linkId].target.id)
        global.data.links.splice(linkId, 1);
}

function toggleLink(sourceNode : Node, targetNode : Node){
    const linkId = getLinkPosition(global.data.links, sourceNode.id, targetNode.id)
    if(linkId !== undefined)
        deleteLink(linkId)
    else{
        console.log("adding link", sourceNode.id, " - ", targetNode.id);
        pendingModifStorer.addLink(sourceNode.id, targetNode.id)
        global.data.links.push({source : sourceNode, target: targetNode, type: "", data: ""});
        console.log(global.data.links);
    }
}

export function makeLinks(sourceNodes : [Node], targetNodes : [Node]){
    console.log(sourceNodes);
    console.log(targetNodes);
    for(const sourceNode of sourceNodes)
        for(const targetNode of targetNodes)
            toggleLink(sourceNode, targetNode);

    global.conceptGraph.update(global.data);
}
