import { SvelteMap, SvelteSet } from "svelte/reactivity";
import type { Node, Link, Class} from "$lib/db/schema";

export class PendingModifStorer {
    nodes : {
        add : SvelteSet<number>,
        remove : SvelteSet<number>,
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
        modify : SvelteMap<string, Class>,
    }
    private createdClasses = 0;
    private isReplaying = false;
    /** Called after each change of the user, with the id of the node, the ends of the link or the name of the class. */
    onChange : (kind : "nodes" | "links" | "classes", key : number | string) => void = () => {};


    constructor() {
        this.nodes = { add : new SvelteSet(), remove : new SvelteSet(), modify : new SvelteMap()};
        this.links = { add : new SvelteSet(), remove : new SvelteSet(), modify : new SvelteMap()};
        this.classes = { add : new SvelteSet(), remove : new SvelteSet(), modify : new SvelteMap()};
    }

    private changed(kind : "nodes" | "links" | "classes", key : number | string){
        if(!this.isReplaying) this.onChange(kind, key);
    }

    /** The id is either new, or the one of a node whose deletion is undone: `modifyNode` must then follow. */
    public addNode(nodeId : number){
        if(!this.nodes.remove.delete(nodeId))
            this.nodes.add.add(nodeId);
        this.changed("nodes", nodeId);
    }

    public removeNode(nodeId : number){
        if(!this.nodes.add.delete(nodeId))
            this.nodes.remove.add(nodeId);

        this.nodes.modify.delete(nodeId);
        this.changed("nodes", nodeId);
    }

    public modifyNode(node : Node){
        this.nodes.modify.set(node.id, {
            id : node.id,
            type : node.type,
            data : node.data,
            lvl : node.lvl,
            class : node.class,
        });
        this.changed("nodes", node.id);
    }

    // nodes id need to be serialized to be used as Set key
    public addLink(sourceNodeId : number, targetNodeId : number){
        if(!this.links.remove.delete(`${sourceNodeId},${targetNodeId}`))
            this.links.add.add(`${sourceNodeId},${targetNodeId}`);
        this.changed("links", `${sourceNodeId},${targetNodeId}`);
    }

    public removeLink(sourceNodeId : number, targetNodeId : number){
        if(!this.links.add.delete(`${sourceNodeId},${targetNodeId}`))
            this.links.remove.add(`${sourceNodeId},${targetNodeId}`);

        this.links.modify.delete(`${sourceNodeId},${targetNodeId}`);
        this.changed("links", `${sourceNodeId},${targetNodeId}`);
    }

    public modifyLink(link : Link){
        this.links.modify.set(`${link.source},${link.target}`, {
            source : link.source,
            target : link.target,
            type : link.type,
            data : link.data,
        });
        this.changed("links", `${link.source},${link.target}`);
    }

    public addClass(className : string){
        if(!this.classes.remove.delete(className))
            this.classes.add.add(className);
    }

    /** Adds a class whose name may be the former one of another class: it gets its name after it. */
    public createClass(classe : Class){
        const key = `new class ${++this.createdClasses}`;
        this.addClass(key);
        this.modifyClass(key, classe);
    }

    public removeClass(className : string){
        const key = this.getClassKey(className);
        if(!this.classes.add.delete(key))
            this.classes.remove.add(key);

        this.classes.modify.delete(key);
        this.changed("classes", className);
    }

    /** A class already renamed is still known by its first name in the database. */
    private getClassKey(name : string) : string {
        return [...this.classes.modify].find(([_, pending]) => pending.name === name)?.[0] ?? name;
    }

    public modifyClass(formerName : string, classe : Class){
        this.setClass(this.getClassKey(formerName), classe);
        this.changed("classes", formerName);
        this.changed("classes", classe.name);
    }

    private setClass(key : string, classe : Class){
        this.classes.modify.set(key, {
            name : classe.name,
            background : classe.background,
            color : classe.color,
            borderColor : classe.borderColor,
            borderWidth : classe.borderWidth,
            position : classe.position,
        });
    }

    // An added node is also modified once edited: it counts as one change.
    public get count(){
        const { nodes, links, classes } = this;
        return new Set([...nodes.add, ...nodes.modify.keys()]).size + nodes.remove.size
            + new Set([...links.add, ...links.modify.keys()]).size + links.remove.size
            + new Set([...classes.add, ...classes.modify.keys()]).size + classes.remove.size;
    }

    /** Empties the storer. If the returned changes cannot be saved, give them back to `restore`. */
    public take(){
        const taken = this.getPendingModification();
        this.clear();
        return taken;
    }

    /** Puts back changes that were not saved, before those made in the meantime. */
    public restore(unsaved : ReturnType<PendingModifStorer["getPendingModification"]>){
        const newer = this.take();
        this.isReplaying = true;
        this.replay(unsaved);
        this.replay(newer);
        this.isReplaying = false;
    }

    private replay({ nodes, links, classes } : any){
        const ends = (link : string) => link.split(",").map(Number) as [number, number];

        for(const id of nodes.add) this.addNode(id);
        for(const node of nodes.modify) this.modifyNode(node);
        for(const id of nodes.remove) this.removeNode(id);

        for(const link of links.add) this.addLink(...ends(link));
        for(const link of links.modify) this.modifyLink(link);
        for(const link of links.remove) this.removeLink(...ends(link));

        for(const name of classes.remove) this.removeClass(name);
        for(const name of classes.add) this.addClass(name);
        // All the names are read before any changes: one may be the new name of another.
        const keys = classes.modify.map(({ formerName } : any) => this.getClassKey(formerName));
        classes.modify.forEach(({ formerName, ...cls } : any, i : number) => this.setClass(keys[i], cls));
    }

    public clear(){
        this.nodes.add.clear();
        this.nodes.remove.clear();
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

        stringifiablePendingModification.nodes.add = [...this.nodes.add];
        stringifiablePendingModification.nodes.remove = [...this.nodes.remove];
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
                {formerName : key, ...value});
        });

        return stringifiablePendingModification;
    }
}
