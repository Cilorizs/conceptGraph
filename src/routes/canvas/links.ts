import { global } from "../global.svelte";

export function getLink(links : [Link], sourceId : number, targetId : number){
    for(let i = 0; i < links.length; i++){
        if( (links[i].source.id == sourceId && links[i].target.id == targetId)
            || (links[i].target.id == sourceId && links[i].source.id == targetId))
        return links[i];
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

export function makeLinks(){
    for(const sourceNode of global.selectedNode.sources){
        for(const targetNode of global.selectedNode.targets){
            const link = getLink(global.data.links, sourceNode.id, targetNode.id)
                if(link !== undefined){
                    global.data.links.splice(link, 1)
                    global.pendingModification.links.remove.push({source: link.source.id, target : link.target.id});
                }
                else{

                    global.data.links.push({source : sourceNode, target: targetNode, type: "", data: ""});
                    global.pendingModification.links.add.push({source : sourceNode.id, target: targetNode.id, type: "", data: ""});

                }
        }
    }

    global.conceptGraph.update();
}
