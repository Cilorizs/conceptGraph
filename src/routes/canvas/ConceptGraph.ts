import type {Class, Link, Node} from '$lib/server/db/schema';
import { onNodeClickEvent } from './eventDispacher.ts';
import {GraphHTMLElementDrawer } from './GraphHTMLElementDrawer';
import { getNodeLvl } from "../global.svelte.js";

export class ConceptGraph {
    graph : Object;
    ForceGraph3D : Object;
    graphHTMLElementDrawer : GraphHTMLElementDrawer;

    linkStrength : number;
    chargeStrength : number;

    constructor() {
        this.graphHTMLElementDrawer = new GraphHTMLElementDrawer();
    }

    async draw(container, data){
        await this.graphHTMLElementDrawer.draw(data);

        this.ForceGraph3D = (await import('3d-force-graph')).default;
        this.graph = new this.ForceGraph3D(container,  { controlType: 'fly'});
        this.graph.controls().movementSpeed = 2000;
        this.graph.controls().rollSpeed = 0.8;

        this.linkStrength = 1;
        this.chargeStrength = 20;

        this.configureSimulation();
        this.update(data);
    }

    private updateForce(){
        this.graph.d3Force("link").distance( (d) => this.setLinkStrengthBasedOnLevel(getNodeLvl(d.source.id), getNodeLvl(d.target.id)));
        this.graph.d3Force("charge").strength((d) => - this.chargeStrength * Math.pow(1.7, d.lvl));
        //this.graph.d3Force("center").x(0).y(0).strength(0.1);
    }

    private configureSimulation(){
        this.updateForce();
        this.graph.cooldownTime(Infinity);
        this.graph.d3AlphaDecay(.0001);
        //this.graph.d3VelocityDecay(.2);
    }

    private setLinkStrengthBasedOnLevel(sourcelvl : number, targetlvl : number) {
        console.log(this.linkStrength);
        return 100 + this.linkStrength * Math.pow(2.3, Math.max(sourcelvl, targetlvl));
    }

    public updateNodeSize(nodeId){
        this.graphHTMLElementDrawer.setNodeSize(nodeId);
        this.updateForce();
    }

    private updateHTMLEelement(nodes : [Node]){
        nodes.forEach(node => {
            if(!this.nodeElement.has(node.id)){
                let el = createNodeHtmlElement(node);
                this.nodeElement.set(node.id, el);
            }
            else{
                addNodeElementData(node, this.nodeElement.get(node.id));
            }
        });

        this.graphHTMLElementDrawer.updateHTMLEelement([Node]);
    }

    private update(data){

        this.graphHTMLElementDrawer.updateClassesStyle(data.classes);
        this.graphHTMLElementDrawer.updateHTMLEelement(data.nodes)

        this.graph.graphData(data)
        //.backgroundColor("rgb(225,225,225)")
        //.backgroundColor("white")
        //.linkColor((el) => "black")
        .backgroundColor("rgb(64,64,64)")
        .linkColor((el) => "white")
        .linkWidth((link) => Math.min(getNodeLvl((!link.source.id) ? link.source : link.source.id), getNodeLvl((!link.source.id) ? link.source : link.target.id)/2))
        .linkOpacity(0.4)
        .onNodeClick(onNodeClickEvent)
        .nodeThreeObject(node => this.graphHTMLElementDrawer.getNodeSprite(node));
    }

    public toggleSimulation(toggle : boolean){
        if(toggle){
            this.graph.cooldownTicks(Infinity);
            this.graph.d3ReheatSimulation();
        }
        else
            this.graph.cooldownTicks(0);
    }

    public toggleControls(toggle : boolean){
        this.graph.controls().enabled = toggle;
    }

    public setLinkForce(strength : number){
        this.linkStrength = strength;
        this.graph.d3Force("link").distance( (d) => this.setLinkStrengthBasedOnLevel(getNodeLvl(d.source.id), getNodeLvl(d.target.id)));

        console.log(this.graph.d3Force("link").distance());
    }

    public setChargeForce(strength: number){
        this.chargeStrength = strength;
        this.graph.d3Force("charge").strength((d) => - this.chargeStrength * Math.pow(1.7, d.lvl));
    }

    public highlightSourceNode(node){
        this.graphHTMLElementDrawer.highlightSourceNode(node);
    }
    public nonHighlightSourceNode(node){
        this.graphHTMLElementDrawer.nonHighlightSourceNode(node);
    }

    public highlightTargetNode(node){
        this.graphHTMLElementDrawer.highlightTargetNode(node);
    }
    public nonHighlightTargetNode(node){
        this.graphHTMLElementDrawer.nonHighlightTargetNode(node);
    }

    public updateNodes(node : Node){
        this.graphHTMLElementDrawer.updateNodes(node);
    }

    public updateNodesElementClasses(data, selectedNode : [Node], newClass : string){
        this.graphHTMLElementDrawer.updateNodesElementClasses(data, selectedNode, newClass);
    }

    public renameNodeClass(nodeId: number, formerName : string, newName : string){
        this.renameNodeClass.renameNodeClass(nodeId, formerName, newName);
    }

    public updateClassesStyle(classes : [Class]){
        this.renameNodeClass.updateClassesStyle(classes);
    }
}
