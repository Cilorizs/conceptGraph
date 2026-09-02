import type {Class, Link, Node} from '$lib/server/db/schema';
import { katexExtension, getVirtualElementSize, makeCssFromClassArray, addStyleElement, htmlToSprite, createNodesHtmlElement, createNodeHtmlElement, addNodeElementData} from './htmlElement.ts';
import {getLink, getAllNodeLinks} from './data.ts';
import { onNodeClickEvent, selectNode } from './nodeSelection.ts';

import {editNode} from "./nodeEditing.js";

import { global } from "../global.svelte.js";


export class ConceptGraph {
    imgLoadedElement : Map<string, HTMLImageElement>;
    nodeElement : Map<number, HTMLElement>;

    graph : Object;

    ForceGraph3D : Object;
    THREE : Object;

    constructor() {
        this.imgLoadedElement = new Map();
        this.nodeElement = new Map();
    }

    async draw(container){
        this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js');
        this.ForceGraph3D = (await import('3d-force-graph')).default;
        this.graph = new this.ForceGraph3D(container);
        const wait = (msec) => new Promise((resolve, _) => {
            setTimeout(resolve, msec);
        });

        addStyleElement(makeCssFromClassArray(global.data.classes));
        this.nodeElement = createNodesHtmlElement(global.data.nodes);

        this.update();

        (async () => {
            await wait(2000);
            this.loadALlNodesImgAndUpdateGraph(global.data.nodes);
        })();

    }

    private update(){
        const size = 0.1;

        this.graph.d3Force("link")
        .distance( (d) => this.setLinkStrength(d));

        this.graph.graphData(global.data)
        //.backgroundColor("rgb(225,225,225)")
        //.linkColor("rgb(255,0,0)")
        .linkWidth(0)
        .linkOpacity(0.2)
        .onNodeClick(onNodeClickEvent)
        .nodeThreeObject(node => {
            if(!this.nodeElement.has(node.id)){
                let el = createNodeHtmlElement(node);
                this.nodeElement.set(node.id, el);
            }
            else{
                addNodeElementData(node, this.nodeElement.get(node.id));
            }

            let el = this.nodeElement.get(node.id);
            const {width, height} = getVirtualElementSize(el);
            const htmlsprite = htmlToSprite(this.THREE, el);
            htmlsprite.scale.set(width * size, height*size);
            return htmlsprite;
        });
    }

    private loadALlNodesImgAndUpdateGraph(nodes : [Node]){
        for(const node of nodes)
            {
                if(node.type === "img")
                    this.loadImageAndUpdateWhenLoaded(node);
            }
    }

    private loadImageAndUpdateWhenLoaded(node : Node){
        let img = new Image;
        img.src = node.data;
        img.onload = (() => {
            this.nodeElement.get(node.id).appendChild(img);
            this.update();
        });
    }

    private setLinkStrength(d) // Remove from class
    {
        let sourceNode = global.data.nodes.find(node => node.id == d.source.id);
        let targetNode = global.data.nodes.find(node => node.id == d.target.id);

        let sourcelvl = global.data.classes.find(obj => obj.name === sourceNode.class).lvl;
        let targetlvl = global.data.classes.find(obj => obj.name === targetNode.class).lvl;

        const max_level = Math.max(sourcelvl, targetlvl);

        const sourceWidth = this.nodeElement.get(targetNode.id).getBoundingClientRect().width;
        const sourceHeight = this.nodeElement.get(targetNode.id).getBoundingClientRect().height;

        const targetWidth = this.nodeElement.get(sourceNode.id).getBoundingClientRect().width;
        const targetHeight = this.nodeElement.get(sourceNode.id).getBoundingClientRect().height;

        const sourceMaxSize = Math.max(sourceWidth, sourceHeight);
        const targetMaxSize = Math.max(targetWidth, targetHeight);


        const sizeStrength = (sourceMaxSize + targetMaxSize) / 2;
        let levelStrength = 1;

        if(max_level == 1) levelStrength = 5;
        if(max_level == 2) levelStrength = 2;
        if(max_level == 3) levelStrength = 1;

        //return (levelStrength * 20) + (sizeStrength * 0.05);
        //return (levelStrength * 20) + (sizeStrength * 0.05);
        return (levelStrength * 20);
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

}

function onNodeClickEvent(node : Node, event : PointerEvent){
    if(node.id == global.lastNodeIdClicked)
        editNode(node);
    else
        global.lastNodeIdClicked = node.id;
        selectNode(node,event);
}

