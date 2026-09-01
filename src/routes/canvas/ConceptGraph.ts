import type { Class, Link, Node} from '$lib/server/db/schema';
import { katexExtension, getVirtualElementSize, makeCssFromClassArray, addStyleElement, htmlToSprite, getLink, getAllNodeLinks} from './Canvas.ts';
import showdown from 'showdown';


export class ConceptGraph {
    sourceNodeSelected : Set<Node>;
    targetNodeSelected : Set<Node>;
    imgLoadedElement : Map<string, HTMLImageElement>;

    data : Object;
    graph : Object;

    ForceGraph3D : Object;
    THREE : Object;

    converter : Object;

    constructor(data) {
        this.sourceNodeSelected = new Set();
        this.targetNodeSelected = new Set();
        this.imgLoadedElement = new Map();

        this.data = data;

        this.converter = new showdown.Converter({
            extensions: [
                katexExtension(),
            ]
        });
    }

    async draw(container){
        this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js');
        this.ForceGraph3D = (await import('3d-force-graph')).default;
        this.graph = new this.ForceGraph3D(container);
        const wait = (msec) => new Promise((resolve, _) => {
                setTimeout(resolve, msec);
        });

        addStyleElement(makeCssFromClassArray(this.data.classes));
        this.update();

        (async () => {
         await wait(2000);
         this.loadALlNodesImgAndUpdateGraph(this.data.nodes);
         })();
    }

    private update(){
        const size = 0.1;

        this.graph.d3Force("link")
        .distance( (d) => this.setLinkStrength(d));

        this.graph.graphData(this.data)
        //.backgroundColor("rgb(225,225,225)")
        .linkColor("rgb(255,0,0)")
        .linkWidth(0)
        .linkOpacity(0.2)
        .onNodeClick(this.selectNode.bind(this))
        .nodeThreeObject(node => {
            node.element = document.createElement('div');

            this.addSpecificElementData(node);

            this.addSelectedClasses(node);
            node.element.classList.add(node.type);
            node.element.classList.add(node.class);
            node.element.classList.add("node");

            if(node.element) node.element.remove();

            const {width, height} = getVirtualElementSize(node.element);

            const htmlsprite = htmlToSprite(this.THREE, node.element);
            htmlsprite.scale.set(width * size, height*size);
            return htmlsprite;
        });
    }

    private makeNodeHTMLElement(node){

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
            this.imgLoadedElement.set(node.data, img);
            this.update(img)
        });
    }

    private setLinkStrength(d) // Remove from class
    {
        let sourcelvl = this.data.classes.find(obj => obj.name === d.source.class).lvl;
        let targetlvl = this.data.classes.find(obj => obj.name === d.target.class).lvl;

        const max_level = Math.max(sourcelvl, targetlvl);

        const sourceWidth = d.target.element.getBoundingClientRect().width;
        const sourceHeight = d.target.element.getBoundingClientRect().height;

        const targetWidth = d.target.element.getBoundingClientRect().width;
        const targetHeight = d.target.element.getBoundingClientRect().height;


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

    private addSpecificElementData(node : Node){
        if(node.type === "text")
            {
                node.element.textContent = node.data;
            }
            else if (node.type === "latex"){
                let html = katex.renderToString(node.data, { displayMode: true, throwOnError: false });
                node.element.innerHTML = html;
            }
            else if (node.type === "md"){
                let html = this.converter.makeHtml(node.data);
                node.element.innerHTML = html;
            }
            else if (node.type === "img"){
                let imgLoaded = this.imgLoadedElement.get(node.data);

                if(imgLoaded )
                    node.element = imgLoaded.cloneNode();
            }
    }

    private addSelectedClasses(node : Node){
        if(this.sourceNodeSelected.has(node)) node.element.classList.add("sourceSelected");
        if(this.targetNodeSelected.has(node)) node.element.classList.add("targetSelected");
    }

    private selectNode(node, event){
        if(event.ctrlKey){
            if(event.shiftKey)
                if(this.targetNodeSelected.has(node))
                    this.removeFromTarget(node);
            else
                this.addToTarget(node);
            else // !event.shiftKey
                if(this.sourceNodeSelected.has(node))
                    this.removeFromSource(node);
            else
                this.addToSource(node);
        }
        else{
            if(event.shiftKey){
                if(this.targetNodeSelected.has(node))
                    this.removeFromTarget(node);
                else{
                    this.targetNodeSelected.forEach(this.nonHighlightTargetNode);
                    this.targetNodeSelected.clear();
                    this.addToTarget(node);
                }
            }
            else{
                if(this.sourceNodeSelected.has(node))
                    this.removeFromSource(node);
                else{
                    this.sourceNodeSelected.forEach(this.nonHighlightSourceNode);
                    this.sourceNodeSelected.clear();
                    this.addToSource(node);
                }
            }
        }
    }

    private highlightSourceNode(node){
        node.element.classList.add("sourceSelected");
    }
    private nonHighlightSourceNode(node){
        node.element.classList.remove("sourceSelected");
    }

    private highlightTargetNode(node){
        node.element.classList.add("targetSelected");
    }
    private nonHighlightTargetNode(node){
        node.element.classList.remove("targetSelected");
    }

    private addToSource(node){
        this.sourceNodeSelected.add(node);
        this.removeFromTarget(node);
        this.highlightSourceNode(node);
    }
    private removeFromSource(node){
        this.sourceNodeSelected.delete(node);
        this.nonHighlightSourceNode(node);
    }

    private addToTarget(node){
        this.targetNodeSelected.add(node);
        this.removeFromSource(node);
        this.highlightTargetNode(node);
    }
    private removeFromTarget(node){
        this.targetNodeSelected.delete(node);
        this.nonHighlightTargetNode(node);
    }


    public makeLinks(){
        for(const sourceNode of this.sourceNodeSelected){
            for(const targetNode of this.targetNodeSelected){
                const link = getLink(this.data.links, sourceNode, targetNode)
                if(link !== undefined)
                    this.data.links.splice(link, 1)
                else
                    this.data.links.push({source : sourceNode, target: targetNode, type: "", data: ""})
            }
        }

        this.update();
    }

    private deleteNode(node){
        for(let i = 0; i < this.data.nodes.length; i++)
        if(node.id === data.nodes[i].id){
            this.data.nodes.splice(i, 1);

            for(const j of this.getAllNodeLinks(this.data.links, node).reverse()){
                this.data.links.splice(j, 1);
            }
        }
    }

    public deleteSelectedNodes(){
        for(let node of this.sourceNodeSelected)
            deleteNode(node);

        this.sourceNodeSelected.clear();

        update();
    }

}
