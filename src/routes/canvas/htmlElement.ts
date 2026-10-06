import type { Class } from '$lib/server/db/schema';
import { global } from "../global.svelte.js";

export const katexExtension = () => [{
    type: "lang",
    regex: /¨D¨D((.|\n)*?)¨D¨D/g,
    replace: (_ : String, formula : String) => {return katex.renderToString(formula.trim(), { displayMode: true, throwOnError: false });
    }
}, {
    type: "lang",
    regex: /¨D((.|\n)*?)¨D/g,
    replace: (_ : String, formula : String) => { return katex.renderToString(formula.trim(), { displayMode: false, throwOnError: false }); }
} ];

export function makeCssFromClassArray(classes : [Class]) : string {
    let textContent : string = "";

    for (let cssclass of classes)
        textContent += "." + cssclass.name + "{" + cssclass.style + "}";

    return textContent;
}

export function addStyleElement() {
    let styleElement = document.createElement('style');
    document.head.append(styleElement);

    return styleElement;
}
export function addNodeElementData(node : Node, el : HTMLDivElement){
    if(node.type === "text")
        {
            el.textContent = node.data;
        }
        else if (node.type === "latex"){
            let html = katex.renderToString(node.data, { displayMode: true, throwOnError: false });
            el.innerHTML = html;
        }
        else if (node.type === "md"){
            let converter = new showdown.Converter({
                extensions: [
                    katexExtension(),
                ]
            });

            let html = converter.makeHtml(node.data);
            el.innerHTML = html;
        }
        else if (node.type === "img"){
        }
}

export function createNodeHtmlElement(node : Node){
    let el =  document.createElement('div');

    addNodeElementData(node, el);
    el.classList.add(node.type);
    el.classList.add(node.class);
    el.classList.add("node");

    return el;
}

export function createNodesHtmlElement(nodes : [Node]){
    let nodeElementsm = new Map<number, HTMLDivElement>();

    for(let node of nodes){
        let el = createNodeHtmlElement(node)
        nodeElementsm.set(node.id, el);
    }

    return nodeElementsm;
}

export function getVirtualElementSize(element : HTMLElement) : {width : number, height : number} {
    document.body.appendChild(element); // Append to the DOM to make in obtain a natural size
    const { width, height } = element.getBoundingClientRect();
    element.remove(); 
    return {width, height};

}

export function getHTMLelementMaterial(THREE, htmlElement : HTMLElement){
    const imgTexture = new THREE.HTMLTexture(htmlElement);
    imgTexture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: imgTexture });
}

export function htmlToSprite(THREE, htmlElement : HTMLElement){
    const material = getHTMLelementMaterial(THREE, htmlElement);
    const htmlsprite = new THREE.Sprite(material);
    return htmlsprite;
}
