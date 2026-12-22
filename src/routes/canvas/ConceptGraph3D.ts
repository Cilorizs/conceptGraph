import type {Link, Node} from '$lib/server/db/schema';
import { onNodeClickEvent } from './eventDispacher.ts';
import { NodeHTMLElementDrawer } from './NodeHTMLElementDrawer';
import { GraphHTMLElementDrawer3D } from './GraphHTMLElementDrawer3D';
import { getNodeLvl } from "../global.svelte.js";
import { throttleForce } from './throttleForce';

export class ConceptGraph3D {
    graph: any;
    ForceGraph3D: any;
    nodeHTMLElementDrawer: NodeHTMLElementDrawer;
    graphHTMLElementDrawer3D: GraphHTMLElementDrawer3D;

    linkStrength : number;
    chargeStrength : number;
    alphaDecay = 0;
    chargeTicksSkipped = 2;
    private chargeForce: any;
    get nodeBaseSize() { return this.graphHTMLElementDrawer3D.nodeBaseSize; }
    get nodeLevelMultiplier() { return this.graphHTMLElementDrawer3D.nodeLevelMultiplier; }

    constructor(nodeHTMLElementDrawer: NodeHTMLElementDrawer, graphHTMLElementDrawer3D: GraphHTMLElementDrawer3D) {
        this.nodeHTMLElementDrawer = nodeHTMLElementDrawer;
        this.graphHTMLElementDrawer3D = graphHTMLElementDrawer3D;
        this.linkStrength = 1;
        this.chargeStrength = 8;
    }

    public async draw(container, data){
        await this.graphHTMLElementDrawer3D.draw(data);

        this.ForceGraph3D = (await import('3d-force-graph')).default;
        this.graph = new this.ForceGraph3D(container,  { controlType: 'fly'});
        this.graph.renderer().setPixelRatio(Math.min(1, window.devicePixelRatio));
        this.graph.controls().movementSpeed = 2000;
        this.graph.controls().rollSpeed = 0.8;

        this.graph.backgroundColor("rgb(64,64,64)")
        .linkColor((_) => "white")
        .linkWidth((link) => this.getLinkWidth(link)*2)
        .linkOpacity(0.4)
        .onNodeClick(onNodeClickEvent)
        .nodeThreeObject(node => this.graphHTMLElementDrawer3D.getNodeSprite(node));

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

    public updateNode(node: Node){
        this.nodeHTMLElementDrawer.updateNode(node);
        this.graphHTMLElementDrawer3D.updateNodeSize(node.id);
        this.refresh();
    }

    public updateNodeSize(nodeId: number){
        this.graphHTMLElementDrawer3D.updateNodeSize(nodeId);
        this.refresh();
    }

    public setNodeBaseSize(size: number){
        this.graphHTMLElementDrawer3D.setNodeScaling(size, this.nodeLevelMultiplier);
        this.refresh();
    }

    public setNodeLevelMultiplier(multiplier: number){
        this.graphHTMLElementDrawer3D.setNodeScaling(this.nodeBaseSize, multiplier);
        this.refresh();
    }

    public refresh(){
        this.graph.refresh();
    }

    public hightlightLinks(links : [Links]){
        this.graph
        .linkColor((l) => links.find((l2) => l === l2) ? "yellow" : "white")
        .linkWidth((l) => links.find((l2) => l === l2) ? this.getLinkWidth(l)*5 : this.getLinkWidth(l)*2)
    }

    public hightlightSubgraphLinks(links : [Links]){
        this.graph
        .linkColor((l) => links.find((l2) => l === l2) ? "red" : "white")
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
        this.chargeForce ??= this.graph.d3Force("charge");
        this.chargeForce.strength((d) => - 200 * this.chargeStrength * Math.pow(1.8, d.lvl))
        .distanceMax(5000);
    }
    public setTheta(theta: number){
        this.chargeForce.theta(theta);
    }

    public setAlphaDecay(alphaDecay: number){
        this.alphaDecay = alphaDecay;
        this.graph.d3AlphaDecay(alphaDecay);
    }

    public setChargeTicksSkipped(ticksSkipped: number){
        this.chargeTicksSkipped = Math.max(0, Math.trunc(ticksSkipped));
    }

    public moveCameraToNode(node: Node){
        const distance = 1000;
        const distRatio = 1 + distance/Math.hypot(node.x, node.y, node.z);
        const newPos = node.x || node.y || node.z
            ? { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio }
            : { x: 0, y: 0, z: distance }; // special case if node is in (0,0,0)
                this.graph.cameraPosition( newPos, node, 0);
    }

    private configureSimulation(){
        this.updateForce();
        this.graph.d3Force("charge", throttleForce(this.chargeForce, () => this.chargeTicksSkipped));
        this.graph.cooldownTime(Infinity);
        this.graph.d3AlphaMin(0);
        this.graph.d3AlphaDecay(this.alphaDecay);
    }

    private setLinkStrengthBasedOnLevel(sourcelvl : number, targetlvl : number) {
        return 200 + this.linkStrength * Math.pow(2.3, Math.max(sourcelvl, targetlvl));
    }

    private getLinkWidth(link: Link){
        return Math.min(getNodeLvl((!link.source.id) ? link.source : link.source.id), getNodeLvl((!link.target.id) ? link.target : link.target.id))
    }
}
