
<script lang="ts">
import {onMount} from 'svelte';
import * as THREE from 'three';
import * as d3 from 'd3';
import showdown from 'showdown';
import katex from 'katex';

import type { Class, Link } from '$lib/server/db/schema';
    import {integer} from 'drizzle-orm/gel-core';

let graphContainer : HTMLDivElement;
let graph = $state();
let { data } = $props();

let imgLoadedElement = new Map();
let nodeElement = new Map();

let sourceNodeSelected = new Set();
let targetNodeSelected = new Set();

    const katexExtension = () => [{
        type: "lang",
        regex: /¨D¨D(.*)¨D¨D/g,
        replace: (_ : String, formula : String) => { return katex.renderToString(formula.trim(), { displayMode: true, throwOnError: false });
        }
    }, {
        type: "lang",
        regex: /¨D(.*)¨D/g,
        replace: (_ : String, formula : String) => { return katex.renderToString(formula.trim(), { displayMode: false, throwOnError: false }); }
        }
    ];

let converter = new showdown.Converter({
    extensions: [
        katexExtension(),
    ]
});

function makeCssFromClassArray(classes : [Class]) : string {
    let textContent : string = "";

    for (let cssclass of data.classes)
        textContent += "." + cssclass.name + "{" + cssclass.style + "}";

    return textContent;
}

function addStyleElement(css : string) {
    let style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
}

function addSpecificElementData(node : Node){
    if(node.type === "text")
    {
        node.element.textContent = node.data;
    }
    else if (node.type === "latex"){
        let html = katex.renderToString(node.data);
        node.element.innerHTML = html;
    }
    else if (node.type === "md"){
        let html = converter.makeHtml(node.data);
        node.element.innerHTML = html;
    }
    else if (node.type === "img"){
        let imgLoaded = imgLoadedElement.get(node.data);

        if(imgLoaded)
            node.element = imgLoaded.cloneNode();
    }
}

function getVirtualElementSize(element : HTMLElement) : {width : number, height : number} {
    document.body.appendChild(element); // Append to the DOM to make in obtain a natural size
    const { width, height } = element.getBoundingClientRect();
    element.remove(); 

    return {width, height};

}

function addSelectedClasses(node : Node){
    if(sourceNodeSelected.has(node)) node.element.classList.add("sourceSelected");
    if(targetNodeSelected.has(node)) node.element.classList.add("targetSelected");
}

onMount( async () => {

        function loadALlNodesImgAndUpdateGraph(nodes){
            for(const node of nodes)
            {
                if(node.type === "img"){
                        let img = new Image;
                        img.src = node.data;
                        img.onload = (() => {
                                imgLoadedElement.set(node.data, img);
                                update(img)
                                });
                }
            }
        }

        let classesCss = makeCssFromClassArray(data.classes);
        addStyleElement(classesCss);

        const ForceGraph3D = (await import('3d-force-graph')).default;

        graph  = new ForceGraph3D(graphContainer);
        update();

        const wait = (msec) => new Promise((resolve, _) => {
                setTimeout(resolve, msec);
        });

        (async () => {
         await wait(2000);
         loadALlNodesImgAndUpdateGraph(data.nodes);
         })();


        function setLinkStrength(d)
        {
            let sourcelvl = data.classes.find(obj => obj.name === d.source.class).lvl;
            let targetlvl = data.classes.find(obj => obj.name === d.target.class).lvl;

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

            return (levelStrength * 20) + (sizeStrength * 0.05);
        }

        function update(imgLoaded){
            const size = 0.1;

            graph.d3Force("link")
                .distance( (d) => setLinkStrength(d));

            graph.graphData(data)
            //.backgroundColor("rgb(225,225,225)")
            .linkColor("rgb(255,0,0)")
            .linkWidth(0)
            .linkOpacity(0.2)
            .onNodeClick(selectNode)
            .nodeThreeObject(node => {
                    node.element = document.createElement('div');

                    addSpecificElementData(node);

                    addSelectedClasses(node);
                    node.element.classList.add(node.type);
                    node.element.classList.add(node.class);
                    node.element.classList.add("node");

                    if(node.element) node.element.remove();
                    console.log(node.element);

                    const {width, height} = getVirtualElementSize(node.element);

                    const htmlsprite = htmlToSprite(node.element);
                    htmlsprite.scale.set(width * size, height*size);
                    return htmlsprite;
                    });
            }

        function makeNodeHTMLElement(node){

        }

        function htmlToSprite(htmlElement : HTMLElement){
            const imgTexture = new THREE.HTMLTexture(htmlElement);
            const material = new THREE.SpriteMaterial({ map: imgTexture });
            const htmlsprite = new THREE.Sprite(material);
            return htmlsprite;
        }

        function highlightTargetNode(node){
            node.element.classList.add("targetSelected");
        }
        function nonHighlightTargetNode(node){
            node.element.classList.remove("targetSelected");
        }

        function highlightSourceNode(node){
            node.element.classList.add("sourceSelected");
        }
        function nonHighlightSourceNode(node){
            node.element.classList.remove("sourceSelected");
        }

        function addToSource(node){
            sourceNodeSelected.add(node);
            removeFromTarget(node);
            highlightSourceNode(node);
        }
        function removeFromSource(node){
            sourceNodeSelected.delete(node);
            nonHighlightSourceNode(node);
        }

        function addToTarget(node){
            targetNodeSelected.add(node);
            removeFromSource(node);
            highlightTargetNode(node);
        }
        function removeFromTarget(node){
            targetNodeSelected.delete(node);
            nonHighlightTargetNode(node);
        }

        function selectNode(node, event){
            if(event.ctrlKey){
                if(event.shiftKey)
                    if(targetNodeSelected.has(node))
                        removeFromTarget(node);
                    else
                        addToTarget(node);
                else // !event.shiftKey
                    if(sourceNodeSelected.has(node))
                        removeFromSource(node);
                    else
                        addToSource(node);
            }
            else{
                if(event.shiftKey){
                    if(targetNodeSelected.has(node))
                        removeFromTarget(node);
                    else{
                        targetNodeSelected.forEach(nonHighlightTargetNode);
                        targetNodeSelected.clear();
                        addToTarget(node);
                    }
                }
                else{
                    if(sourceNodeSelected.has(node))
                        removeFromSource(node);
                    else{
                        sourceNodeSelected.forEach(nonHighlightSourceNode);
                        sourceNodeSelected.clear();
                        addToSource(node);
                    }
                }
            }
        }

        function getLink(links : [Link], source, target){
            for(let i = 0; i < links.length; i++){
                if( (links[i].source.id == source.id && links[i].target.id == target.id)
                        || (links[i].target.id == source.id && links[i].source.id == target.id))
                    return i;
            }
            return undefined;
        }

        function getAllNodeLinks(links : [Link], source : Node){
            let nodesLinks = [];

            for(var i = 0; i < links.length; i++){
                console.log(links[i])
                if((links[i].source.id == source.id) || (links[i].target.id == source.id)){
                    console.log(links[i])
                        nodesLinks.push(i);
                    }
            }

            return nodesLinks;
        }

        function makeLinks(){
            for(const sourceNode of sourceNodeSelected){
                for(const targetNode of targetNodeSelected){
                    const link = getLink(data.links, sourceNode, targetNode)
                        if(link !== undefined)
                            data.links.splice(link, 1)
                        else
                            data.links.push({source : sourceNode, target: targetNode, type: "", data: ""})
                }
            }

            update();
        }

            function deleteNode(node){
                for(let i = 0; i < data.nodes.length; i++)
                    if(node.id === data.nodes[i].id){
                        data.nodes.splice(i, 1);

                        for(const j of getAllNodeLinks(data.links, node).reverse()){
                            data.links.splice(j, 1);
                        }
                    }
            }

            function deleteSelectedNodes(){
                for(let node of sourceNodeSelected)
                    deleteNode(node);

                sourceNodeSelected.clear();

                update();
                console.log(data.nodes);
            }

        function handleKeydown(event: KeyboardEvent) {
            if (event.key === 'L') {
                graph.makeLinks();
            }
            if (event.key === 'D') {
                graph.deleteSelectedNodes();
            }
        }

        graph.makeLinks = makeLinks;
        graph.handleKeydown = handleKeydown;
        graph.deleteSelectedNodes = deleteSelectedNodes;
}


);

            </script>

                <style>
                :global  {
                    .node {
                        padding: 1px 4px;
                        border-radius: 4px;
                        color : white;
                        position: absolute;
                        width: max-content;
                        max-width: 1200px;
                        flex-shrink: 0;
                        background-color: rgba(0,0,0,0.1);
                        user-select: none;
                        }

                    .text {
                    }

                    .sourceSelected {
                        background-color: blue;
                    }
                    .targetSelected {
                        background-color: red;
                    }
                }
            </style>

                <div bind:this={graphContainer} id="3d-graph"></div>
                <button onclick={graph.makeLinks} class="text">aaaa</button>
                <svelte:window onkeydown={graph.handleKeydown}></svelte:window>
