import { getVirtualElementSize, makeCssFromClassArray, addStyleElement, htmlToSprite, createNodesHtmlElement, createNodeHtmlElement, addNodeElementData, getHTMLelementMaterial} from './htmlElement.ts';
import { getNodeLvl } from "../global.svelte.js";

export class GraphHTMLElementDrawer {
    imgLoadedElement : Map<string, HTMLImageElement>;
    nodeElement : Map<number, HTMLElement>;
    spriteElement ;
    styleElement : HTMLStyleElement;

    THREE : Object;

    constructor(){
        this.imgLoadedElement = new Map();
        this.nodeElement = new Map();
    }

    public async draw(data){
        this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js');
        this.styleElement = addStyleElement();
        this.updateClassesStyle(data.classes);
        this.nodeElement = createNodesHtmlElement(data.nodes);
        this.spriteElement = new Map();
        this.loadAllImgAsync(data);
    }

    public getNodeSprite(node: Node){
            this.spriteElement.set(node.id, htmlToSprite(this.THREE, this.nodeElement.get(node.id)));
            this.setNodeSize(node.id);
            return this.spriteElement.get(node.id);
    }

    private loadAllImgAsync(data){
        for(const node of data.nodes)
            if(node.type === "img") this.loadImgAsync(data, node);
    }

    private loadImgAsync(data, node : Node){
        let img = new Image;
        img.src = node.data;
        img.onload = (() => {
            this.nodeElement.get(node.id).appendChild(img);
        });
    }

    public setNodeSize(nodeId){
        const size = 2;
        const {width, height} = getVirtualElementSize(this.nodeElement.get(nodeId));
        let lvl = getNodeLvl(nodeId);
        let lvl_factor = size * Math.pow(1.7, lvl) + 1;

        this.spriteElement.get(nodeId).material = getHTMLelementMaterial(this.THREE, this.nodeElement.get(nodeId));
        this.spriteElement.get(nodeId).scale.set(width / height * lvl_factor, lvl_factor);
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

    public updateNodes(node : Node){
        for(let type of ["md","text","latex","img","audio", "3dgs"]) this.nodeElement.get(node.id).classList.remove(type);
        this.nodeElement.get(node.id).classList.add(node.type);
        addNodeElementData(node, this.nodeElement.get(node.id));
        this.setNodeSize(node.id);
    }

    public updateNodesElementClasses(data, selectedNode : [Node], newClass : string){
        for(let node of selectedNode.sources){
            for(let cls of data.classes) this.nodeElement.get(node.id).classList.remove(cls.name);
            this.nodeElement.get(node.id).classList.add(newClass);
        }
    }


    public renameNodeClass(nodeId: number, formerName : string, newName : string){
        this.nodeElement.get(nodeId).classList.remove(formerName);
        this.nodeElement.get(nodeId).classList.add(newName);
    }

    public updateClassesStyle(classes : [Class]){
        this.styleElement.textContent = makeCssFromClassArray(classes);
    }
}
