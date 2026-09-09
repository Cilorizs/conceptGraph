import { global } from "../global.svelte";
import {addLinkToPendingAddModification, addLinkToPendingRemoveModification} from "./postModification";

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

export function makeLinks(){
    for(const sourceNode of global.selectedNode.sources){
        for(const targetNode of global.selectedNode.targets){
            const linkId = getLinkPosition(global.data.links, sourceNode.id, targetNode.id)
                if(linkId !== undefined){
                    addLinkToPendingRemoveModification(global.data.links[linkId].source.id, global.data.links[linkId].target.id);
                    global.data.links.splice(linkId, 1);
                }
                else{

                    global.data.links.push({source : sourceNode, target: targetNode, type: "", data: ""});
                    addLinkToPendingAddModification(sourceNode.id, targetNode.id);

                }
        }
    }

    global.conceptGraph.update();
}
