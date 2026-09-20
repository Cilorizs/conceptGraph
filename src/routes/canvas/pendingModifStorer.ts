import {SvelteMap, SvelteSet} from "svelte/reactivity";
import type { Node, Link } from "$lib/server/db/schema";

export class PendingModifStorer {
    nodes : {
        add : number[],
        remove : number[],
        modify : SvelteMap<number, Node>,
    };
    links : {
        add : SvelteSet<string>,
        remove : SvelteSet<string>,
        modify : SvelteMap<string, Link>,
    };
    classes : {
        add : SvelteMap<null, null>,
        remove : [],
        modify : SvelteMap<null, null>,
    }


    constructor() {
        this.nodes = { add : [], remove : [], modify : new SvelteMap()};
        this.links = { add : new SvelteSet(), remove : new SvelteSet(), modify : new SvelteMap()};
        this.classes = { add : new SvelteMap(), remove : [], modify : new SvelteMap()};
    }

    // nodeId are unique, no need to care about reading an existing node
    public addNode(nodeId : number){
        this.nodes.add.push(nodeId);
    }

    public removeNode(nodeId : number){
        let indexAdd = this.nodes.add.findIndex((el) => el == nodeId)
        if(indexAdd != -1)
            this.nodes.add.splice(indexAdd);
        else
            this.nodes.remove.push(nodeId);

        this.nodes.modify.delete(nodeId);
    }

    public modifyNode(node : Node){
        this.nodes.modify.set(node.id, {
            id : node.id,
            type : node.type,
            data : node.data,
            tags : node.tags,
            class : node.class
        });
    }

    // nodes id need to be serialized to be used as Set key
    public addLink(sourceNodeId : number, targetNodeId : number){
        this.links.add.add(`${sourceNodeId},${targetNodeId}`);
        this.links.remove.delete(`${sourceNodeId},${targetNodeId}`);
    }

    public removeLink(sourceNodeId : number, targetNodeId : number){
        if(!this.links.add.delete(`${sourceNodeId},${targetNodeId}`))
            this.links.remove.add(`${sourceNodeId},${targetNodeId}`);

        this.links.modify.delete(`${sourceNodeId},${targetNodeId}`);
    }

    public modifyLink(link : Link){
        this.links.modify.set(`${link.source},${link.target}`, {
            source : link.source,
            target : link.target,
            type : link.type,
            data : link.data,
        });
    }

    public getPendingModification(){
        let stringifiablePendingModification = { nodes : {}, links : {}, classes : {}}

        stringifiablePendingModification.nodes.add = this.nodes.add;
        stringifiablePendingModification.nodes.remove = this.nodes.remove;
        stringifiablePendingModification.nodes.modify = [];
        this.nodes.modify.forEach((e) => {
            stringifiablePendingModification.nodes.modify.push(e);
        });

        stringifiablePendingModification.links.add = [];
        this.links.add.forEach((e) => {
            stringifiablePendingModification.links.add.push(e);
        });
        stringifiablePendingModification.links.remove = [];
        this.links.remove.forEach((e) => {
            stringifiablePendingModification.links.remove.push(e);
        });
        stringifiablePendingModification.links.modify = [];
        this.links.modify.forEach((value, key) => {
            stringifiablePendingModification.links.modify.push(
                {source : value.source, target : value.target, type : value.type, data : value.data});
        });

        stringifiablePendingModification.classes.add = [];
        stringifiablePendingModification.classes.remove = [];
        stringifiablePendingModification.classes.modify = [];

        return stringifiablePendingModification;
    }
}

