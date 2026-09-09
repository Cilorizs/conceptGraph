import { global } from "../global.svelte";

export function addNodeToPendingAddingModification(nodeId : number){
    global.pendingModification.nodes.add.push(nodeId);
}

export function addNodeToPendingRemoveModification(nodeId : number){
    global.pendingModification.nodes.remove.push(nodeId);
}

export function addNodeToPendingModifyModification(node){
    global.pendingModification.nodes.modify.set(node.id, {
        id : node.id,
        type : node.type,
        data : node.data,
        tags : node.tags,
        class : node.class
    });
}

export function addEditedNodeToModifyModification(){
    addNodeToPendingModifyModification(global.editedNode)
}

// nodes id need to be serialized to be used as Set key
export function addLinkToPendingRemoveModification(sourceNodeId : number, targetNodeId : number){
    global.pendingModification.links.remove.add(`${sourceNodeId},${targetNodeId}`);
    global.pendingModification.links.add.delete(`${sourceNodeId},${targetNodeId}`);
}

export function addLinkToPendingAddModification(sourceNodeId : number, targetNodeId : number){
    global.pendingModification.links.add.add(`${sourceNodeId},${targetNodeId}`);
    global.pendingModification.links.remove.delete(`${sourceNodeId},${targetNodeId}`);

}

export function addLinkToPendingModifiyModification(sourceNodeId : number, targetNodeId : number){
    // TODO
}


export function stringifyPendingModification(){
    let stringifiablePendingModification = { nodes : {}, links : {}, classes : {}}

    stringifiablePendingModification.nodes.add = global.pendingModification.nodes.add;
    stringifiablePendingModification.nodes.remove = global.pendingModification.nodes.remove;
    stringifiablePendingModification.nodes.modify = [];
    global.pendingModification.nodes.modify.forEach((e) => {
        stringifiablePendingModification.nodes.modify.push(e);
    });

    stringifiablePendingModification.links.add = [];
    global.pendingModification.links.add.forEach((e) => {
        stringifiablePendingModification.links.add.push(e);
    });
    stringifiablePendingModification.links.remove = [];
    global.pendingModification.links.remove.forEach((e) => {
        stringifiablePendingModification.links.remove.push(e);
    });
    stringifiablePendingModification.links.modify = [];
    global.pendingModification.links.modify.forEach((value, key) => {
        stringifiablePendingModification.links.modify.push(
            {source : key.source, target : key.target, type : value.type, data : value.data});
    });

    return JSON.stringify(stringifiablePendingModification);
}
