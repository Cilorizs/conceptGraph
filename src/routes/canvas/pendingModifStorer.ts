import { SvelteMap, SvelteSet } from "svelte/reactivity";
import type { Node, Link, Class} from "$lib/server/db/schema";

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
        add : SvelteSet<String>,
        remove : SvelteSet<String>,
        modify : SvelteMap<String, Class>,
    }


    constructor() {
        this.nodes = { add : [], remove : [], modify : new SvelteMap()};
        this.links = { add : new SvelteSet(), remove : new SvelteSet(), modify : new SvelteMap()};
        this.classes = { add : new SvelteSet(), remove : new SvelteSet(), modify : new SvelteMap()};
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
        console.log("modify node");
        this.nodes.modify.set(node.id, {
            id : node.id,
            type : node.type,
            data : node.data,
            lvl : node.lvl,
            class : node.class
        });
        console.log(this.nodes.modify.get(node.id));
    }

    // nodes id need to be serialized to be used as Set key
    public addLink(sourceNodeId : number, targetNodeId : number){
        if(!this.links.remove.delete(`${sourceNodeId},${targetNodeId}`))
            this.links.add.add(`${sourceNodeId},${targetNodeId}`);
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

    public addClass(className : string){
        if(!this.classes.remove.delete(className))
            this.classes.add.add(className);
    }

    public removeClass(className : string){
        if(!this.classes.add.delete(className))
            this.classes.remove.add(className);

        this.classes.modify.delete(className);
    }

    public modifyClass(fomerName : string, classe : Class){
        this.classes.modify.set(fomerName, {
            name : classe.name,
            style : classe.style,
        });
    }

    public clear(){
        this.nodes.add = [];
        this.nodes.remove = [];
        this.nodes.modify.clear();

        this.links.add.clear();
        this.links.remove.clear();
        this.links.modify.clear();

        this.classes.add.clear();
        this.classes.remove.clear();
        this.classes.modify.clear();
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
        this.links.modify.forEach((value, _) => {
            stringifiablePendingModification.links.modify.push(
                {source : value.source, target : value.target, type : value.type, data : value.data});
        });

        stringifiablePendingModification.classes.add = [];
        this.classes.add.forEach((e) => {
            stringifiablePendingModification.classes.add.push(e);
        });
        stringifiablePendingModification.classes.remove = [];
        this.classes.remove.forEach((e) => {
            stringifiablePendingModification.classes.remove.push(e);
        });
        stringifiablePendingModification.classes.modify = [];
        this.classes.modify.forEach((value, key) => {
            stringifiablePendingModification.classes.modify.push(
                {formerName : key, name : value.name, style : value.style});
        });

        return stringifiablePendingModification;
    }
}
