import { getVirtualElementSize, makeCssFromClassArray, addStyleElement, htmlToSprite, createNodesHtmlElement, createNodeHtmlElement, addNodeElementData, getHTMLelementMaterial} from './htmlElement.ts';
import { getNodeLvl } from "../global.svelte.js";

export class GraphHTMLElementDrawer {
    imgLoadedElement : Map<string, HTMLImageElement>;
    nodeElement : Map<number, HTMLElement>;
    spriteElement ;
    detailSpriteElement : Map<number, any>;
    styleElement : HTMLStyleElement;
    simpleDistance = 20000;
    hiddenDistance = 30000;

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
        this.detailSpriteElement = new Map();
        this.loadAllImgAsync(data.nodes);
    }

    public getNodeSprite(node: Node){
            const detailSprite = htmlToSprite(this.THREE, this.nodeElement.get(node.id));
            const lod = new this.THREE.LOD();
            const simpleMarker = new this.THREE.Mesh(
                new this.THREE.PlaneGeometry(0.6, 0.6),
                new this.THREE.MeshBasicMaterial({ color: 0xffffff })
            );
            lod.addLevel(detailSprite, 0);
            lod.addLevel(simpleMarker, this.simpleDistance);
            lod.addLevel(new this.THREE.Object3D(), this.hiddenDistance);
            this.spriteElement.set(node.id, lod);
            this.detailSpriteElement.set(node.id, detailSprite);
            this.updateNodeSize(node.id);
            return lod;
    }

    public setLODDistances(simpleDistance: number, hiddenDistance: number){
        if (simpleDistance < 0 || hiddenDistance < simpleDistance)
            throw new RangeError("LOD distances must be non-negative and the hidden distance cannot be less than the simple distance");

        this.simpleDistance = simpleDistance;
        this.hiddenDistance = hiddenDistance;
        this.spriteElement?.forEach((lod) => {
            lod.levels[1].distance = simpleDistance;
            lod.levels[2].distance = hiddenDistance;
        });
    }

    private loadAllImgAsync(nodes : [Node]){
        for(const node of nodes)
            if(node.type === "img") this.loadImgAsync(node);
    }

    private loadImgAsync(node : Node){
        let img = new Image;
        img.src = node.data;
        img.onload = (() => {
            this.nodeElement.get(node.id).appendChild(img);
        });
    }

    public updateNodeSize(nodeId){
        const size = 5;
        const {width, height} = getVirtualElementSize(this.nodeElement.get(nodeId));
        let lvl = getNodeLvl(nodeId);
        let lvl_factor = size * Math.pow(1.6, lvl) + 1;

        const detailSprite = this.detailSpriteElement.get(nodeId);
        const oldMaterial = detailSprite.material;
        detailSprite.material = getHTMLelementMaterial(this.THREE, this.nodeElement.get(nodeId));
        if (oldMaterial) {
            oldMaterial.map?.dispose();
            oldMaterial.dispose();
        }
        detailSprite.scale.set(width / height, 1, 1);
        this.spriteElement.get(nodeId).scale.set(lvl_factor, lvl_factor, lvl_factor);
    }

    public addHTMLElement(node : Node){
        let el = createNodeHtmlElement(node);
        this.nodeElement.set(node.id, el);
    }

    public removeHTMLElement(nodeId : number){
        this.nodeElement.get(nodeId).remove();
        this.nodeElement.delete(nodeId);
    }

    public highlightSourceNode(node){
        let html = this.nodeElement.get(node.id);

        html.classList.remove(node.class);
        html.classList.add("sourceSelected");
    }
    public nonHighlightSourceNode(node){
        let html = this.nodeElement.get(node.id);

        html.classList.remove("sourceSelected");
        html.classList.add(node.class);
    }

    public highlightTargetNode(node){
        let html = this.nodeElement.get(node.id);

        html.classList.remove(node.class);
        html.classList.add("targetSelected");
    }
    public nonHighlightTargetNode(node){
        let html = this.nodeElement.get(node.id);

        html.classList.remove("targetSelected");
        html.classList.add(node.class);
    }

    public updateNode(node : Node){
        for(let type of ["md","text","latex","img","audio", "3dgs"]) this.nodeElement.get(node.id).classList.remove(type);
        this.nodeElement.get(node.id).classList.add(node.type);
        addNodeElementData(node, this.nodeElement.get(node.id));
        this.updateNodeSize(node.id);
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

    public setOpacityOfEveryNodeNotIn(nodes : [Nodes]){
        for(let elementId of this.nodeElement.keys()){
            if(!nodes.find((n) => n.id === elementId))
                this.nodeElement.get(elementId).style.opacity = "0.1";
            else
                this.nodeElement.get(elementId).style.opacity = "1";
        }
    }

    public resetOpacityOfEveryNode(){
        this.nodeElement.forEach((k,v) => k.style.opacity = "1");
    }
}
