import type {Class, Link, Node} from '$lib/server/db/schema';
import { getVirtualElementSize, makeCssFromClassArray, addStyleElement, htmlToSprite, createNodesHtmlElement, createNodeHtmlElement, addNodeElementData, getHTMLelementMaterial} from './htmlElement.ts';
import { onNodeClickEvent } from './eventDispacher.ts';

import { global, getNodeLvl } from "../global.svelte.js";


export class ConceptGraph {
    graph : Object;

    ForceGraph3D : Object;
    THREE : Object;

    imgLoadedElement : Map<string, HTMLImageElement>;
    nodeElement : Map<number, HTMLElement>;
    selectedNode ;
    spriteElement ;
    styleElement : HTMLStyleElement;

    constructor() {
        this.imgLoadedElement = new Map();
        this.nodeElement = new Map();
    }

    async draw(container, data){
        this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js');
        this.ForceGraph3D = (await import('3d-force-graph')).default;
        this.graph = new this.ForceGraph3D(container,  { controlType: 'fly'});
        const wait = (msec) => new Promise((resolve, _) => {
            setTimeout(resolve, msec);
        });

        this.styleElement = addStyleElement();
        this.updateClassesStyle(data.classes);
        this.nodeElement = createNodesHtmlElement(data.nodes);
        this.spriteElement = new Map();

        this.configureSimulation(data);
        this.update(data);

        (async () => {
            await wait(0);
            this.loadALlNodesImgAndUpdateGraph(data);
        })();

    }

    private configureSimulation(data){
        this.graph.d3Force("link").distance( (d) => this.setLinkStrengthBasedOnLevel(getNodeLvl(d.source.id), getNodeLvl(d.target.id)));
        this.graph.d3Force("charge").strength(() => -100);
        this.graph.d3Force("center").strength(0.1);
        this.graph.cooldownTime(15000);
        this.graph.d3AlphaDecay(.005);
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
    }

    private update(data){

        this.updateClassesStyle(data.classes);
        this.updateHTMLEelement(data.nodes)

        this.graph.graphData(data)
        //.backgroundColor("rgb(225,225,225)")
        //.backgroundColor("white")
        //.linkColor((el) => "black")
        .backgroundColor("rgb(64,64,64)")
        .linkColor((el) => "white")
        .linkWidth((link) => Math.min(getNodeLvl((!link.source.id) ? link.source : link.source.id), getNodeLvl((!link.source.id) ? link.source : link.target.id)/2))
        .linkOpacity(0.4)
        .onNodeClick(onNodeClickEvent)
        .nodeThreeObject(node => {
            this.spriteElement.set(node.id, htmlToSprite(this.THREE, this.nodeElement.get(node.id)));
            this.setNodeSize(node.id);
            return this.spriteElement.get(node.id);
        });
    }

    private loadALlNodesImgAndUpdateGraph(data){
        for(const node of data.nodes)
            if(node.type === "img") this.loadImageAndUpdateWhenLoaded(data, node);
    }

    private loadImageAndUpdateWhenLoaded(data, node : Node){
        let img = new Image;
        img.src = node.data;
        img.onload = (() => {
            this.nodeElement.get(node.id).appendChild(img);
            this.update(data);
        });
    }

    private setLinkStrengthBasedOnLevel(sourcelvl : number, targetlvl : number)
    {
        //const min_level = Math.min(sourcelvl, targetlvl);
        //const min_level = (sourcelvl + targetlvl) / 2;
        const min_level = Math.max(sourcelvl, targetlvl);
        //let levelStrength = Math.pow(min_level, 4);
        let levelStrength = Math.exp(min_level * 1 * 0.5) * 0.001;
        return (levelStrength);
    }

    public highlightSourceNode(node){
        this.nodeElement.get(node.id).classList.add("sourceSelected");
    }
    public nonHighlightSourceNode(node){
        this.nodeElement.get(node.id).classList.remove("sourceSelected");
    }

    public highlightTargetNode(node){
        this.nodeElement.get(node.id).classList.add("targetSelected");
    }
    public nonHighlightTargetNode(node){
        this.nodeElement.get(node.id).classList.remove("targetSelected");
    }

    public updateNodesElementType(node : Node){
        for(let type of ["md","text","latex","img","audio", "3dgs"]) this.nodeElement.get(node.id).classList.remove(type);
        this.nodeElement.get(node.id).classList.add(node.type);
        addNodeElementData(node, this.nodeElement.get(node.id));
    }

    public updateNodesElementClasses(data, selectedNode : [Node], newClass : string){
        for(let node of selectedNode.sources){
            for(let cls of data.classes) this.nodeElement.get(node.id).classList.remove(cls.name);
            this.nodeElement.get(node.id).classList.add(newClass);
        }
    }

    public setNodeSize(nodeId){
        //const size = 0.015;
        const size = 1.6;
        const {width, height} = getVirtualElementSize(this.nodeElement.get(nodeId));
        let lvl = getNodeLvl(nodeId);
        let lvl_factor = size * Math.pow(lvl, 1.3) 
        //let lvl_factor = size * Math.exp(lvl * 0.5) * 0.01;

        //htmlsprite.scale.set(width * lvl_factor, height * lvl_factor);
        this.spriteElement.get(nodeId).material = getHTMLelementMaterial(this.THREE, this.nodeElement.get(nodeId));
        this.spriteElement.get(nodeId).scale.set(width / height * lvl_factor, lvl_factor);
    }
    public updateNodeSize(nodeId){
        this.setNodeSize(nodeId);
        this.graph.d3Force("link").distance( (d) => this.setLinkStrengthBasedOnLevel(getNodeLvl(d.source.id), getNodeLvl(d.target.id)));
    }

    public renameNodeClass(nodeId: number, formerName : string, newName : string){
        this.nodeElement.get(nodeId).classList.remove(formerName);
        this.nodeElement.get(nodeId).classList.add(newName);
    }

    public updateClassesStyle(classes : [Class]){
        this.styleElement.textContent = makeCssFromClassArray(classes);
    }

    public toggleSimulation(toggle : boolean){
        if(toggle){
            this.graph.cooldownTicks(Infinity);
            this.graph.d3ReheatSimulation();
        }
        else
            this.graph.cooldownTicks(0);
    }

    public updateSelectedNodesStyle(newSelectedNode){
    }
}
