import type {Class, Link, Node} from '$lib/server/db/schema';
import { onNodeClickEvent } from './eventDispacher.ts';
import {GraphHTMLElementDrawer } from './GraphHTMLElementDrawer';
import { getNodeLvl } from "../global.svelte.js";

export class ConceptGraph2D {
    graph : Object;
    ForceGraph2D : Object;
    //graphHTMLElementDrawer : GraphHTMLElementDrawer;

    linkStrength : number;
    chargeStrength : number;

    constructor(graphHTMLElementDrawer : GraphHTMLElementDrawer) {
        //this.graphHTMLElementDrawer = graphHTMLElementDrawer;
        this.linkStrength = 1;
        this.chargeStrength = 8;
    }

    public async draw(container, data){

        this.ForceGraph2D = (await import('force-graph')).default;
        this.graph = new this.ForceGraph2D(container);
        //this.graph.controls().movementSpeed = 2000;
        //this.graph.controls().rollSpeed = 0.8;


        this.graph.backgroundColor("rgb(64,64,64)")
        //.enablePointerInteraction(false)
        //.linkWidth((link) => this.getLinkWidth(link)*2)
        .linkColor(() => 'rgba(255,255,255,0.4)')
        //.onNodeClick(onNodeClickEvent)
        .nodeCanvasObject((node, ctx, globalScale) => {
          const label = node.data;
          const fontSize = 12/getNodeLvl(node.id);
          ctx.font = `${fontSize}px Sans-Serif`;
          const textWidth = ctx.measureText(label).width;
          const bckgDimensions = [textWidth, fontSize].map(n => n + fontSize * 0.2); // some padding

          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.fillRect(node.x - bckgDimensions[0] / 2, node.y - bckgDimensions[1] / 2, ...bckgDimensions);

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = "black";
          ctx.fillText(label, node.x, node.y);

          node.__bckgDimensions = bckgDimensions; // to re-use in nodePointerAreaPaint
        })
        .nodePointerAreaPaint((node, color, ctx) => {
          ctx.fillStyle = color;
          const bckgDimensions = node.__bckgDimensions;
          bckgDimensions && ctx.fillRect(node.x - bckgDimensions[0] / 2, node.y - bckgDimensions[1] / 2, ...bckgDimensions);
        })
        .d3AlphaDecay(0)
        .d3VelocityDecay(0.08)
        .cooldownTime(60000);

        this.configureSimulation();
        this.update(data);
    }

    public updateForce(){
        this.setLinkForce(this.linkStrength)
        this.setChargeForce(this.chargeStrength)
    }

    public update(data){
        this.graph.graphData(data);
    }

    public refresh(){
        //this.graph.refresh();
    }

    public hightlightLinks(links : [Links]){
        return;
        this.graph
        .linkColor((l) => links.find((l2) => l === l2) ? "yellow" : "white")
        .linkWidth((l) => links.find((l2) => l === l2) ? this.getLinkWidth(l)*5 : this.getLinkWidth(l)*2)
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
        //this.graph.controls().enabled = toggle;
    }

    public setLinkForce(strength : number){
        this.linkStrength = strength;
        this.graph.d3Force("link").distance( (d) => this.setLinkStrengthBasedOnLevel(getNodeLvl(d.source.id), getNodeLvl(d.target.id)));
    }

    public setChargeForce(strength: number){
        this.chargeStrength = strength;
        this.graph.d3Force("charge").strength((d) => - 200 * this.chargeStrength * Math.pow(1.8, d.lvl))
        //.distanceMax(5000);
    }
    public setTheta(theta: number){
        this.graph.d3Force("charge").theta(theta);
    }

    public moveCameraToNode(node: Node){
        /*
        const distance = 1000;
        const distRatio = 1 + distance/Math.hypot(node.x, node.y, node.z);
        const newPos = node.x || node.y || node.z
            ? { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio }
            : { x: 0, y: 0, z: distance }; // special case if node is in (0,0,0)
                this.graph.cameraPosition( newPos, node, 0);
        */
    }

    private configureSimulation(){
        this.updateForce();
        this.graph.cooldownTime(Infinity);
        this.graph.d3AlphaDecay(.0001);
    }

    private setLinkStrengthBasedOnLevel(sourcelvl : number, targetlvl : number) {
        return 200 + this.linkStrength * Math.pow(2.3, Math.max(sourcelvl, targetlvl));
    }

    private getLinkWidth(link: Link){
        return Math.min(getNodeLvl((!link.source.id) ? link.source : link.source.id), getNodeLvl((!link.target.id) ? link.target : link.target.id))
    }
}
