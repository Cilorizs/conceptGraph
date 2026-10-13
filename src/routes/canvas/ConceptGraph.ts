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

    constructor(graphHTMLElementDrawer : GraphHTMLElementDrawer) {
        this.graphHTMLElementDrawer = graphHTMLElementDrawer;
        this.linkStrength = 1;
        this.chargeStrength = 1;
    }

    public async draw(container, data){
        await this.graphHTMLElementDrawer.draw(data);

        this.ForceGraph3D = (await import('3d-force-graph')).default;
        this.graph = new this.ForceGraph3D(container,  { controlType: 'fly'});
        this.graph.controls().movementSpeed = 2000;
        this.graph.controls().rollSpeed = 0.8;

        this.graph .backgroundColor("rgb(64,64,64)")
        .linkColor((_) => "white")
        .linkWidth((link) => Math.min(getNodeLvl((!link.source.id) ? link.source : link.source.id), getNodeLvl((!link.source.id) ? link.source : link.target.id)/3))
        .linkOpacity(0.4)
        .onNodeClick(onNodeClickEvent)

        this.graph.nodeThreeObject(node => this.graphHTMLElementDrawer.getNodeSprite(node));

        this.configureSimulation();
        this.update(data);
    }

    public updateForce(){
        this.setLinkForce(this.linkStrength)
        this.setChargeForce(this.chargeStrength)
        //this.graph.d3Force("center").x(0).y(0).strength(0.1);
    }

    public update(data){
        this.graph.graphData(data);
        console.log(this.graph.graphData());
        console.log(data);
    }

    public addNode(node){
        const current = this.graph.graphData()
        current.nodes.push(node);
        this.graph.graphData(current);
    }

    public addLinks(links){
        const current = this.graph.graphData()
        for(let l in links)
            current.links.push(l);
        this.graph.graphData(current);
    }

    public addNodeAndLinks(node, links){
        const current = this.graph.graphData()

        current.nodes.push(node);

        for(let l in links)
            current.links.push(l);

        this.graph.graphData(current);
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
    }

    public setChargeForce(strength: number){
        this.chargeStrength = strength;
        this.graph.d3Force("charge").strength((d) => - 200 - 20 * this.chargeStrength * Math.pow(1.8, d.lvl))
        .theta(2.5)
        //.distanceMax(10000)
    }

    private configureSimulation(){
        this.updateForce();
        this.graph.cooldownTime(Infinity);
        this.graph.d3AlphaDecay(.0001);
    }

    private setLinkStrengthBasedOnLevel(sourcelvl : number, targetlvl : number) {
        return 200 + this.linkStrength * Math.pow(2.3, Math.max(sourcelvl, targetlvl));
    }
}
