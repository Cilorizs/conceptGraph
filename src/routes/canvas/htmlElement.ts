import type { Class, Node } from '$lib/server/db/schema';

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

export function makeCssFromClassArray(classes : Class[]) : string {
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
type NodeContentRenderer = (node: Node, element: HTMLDivElement) => void;

const renderNodeContent: Record<Node['type'], NodeContentRenderer> = {
    text: (node, element) => {
        element.textContent = node.data ?? '';
    },
    md: (node, element) => {
        const converter = new showdown.Converter({ extensions: [katexExtension()] });
        element.innerHTML = converter.makeHtml(node.data ?? '');
    },
    latex: (node, element) => {
        element.innerHTML = katex.renderToString(node.data ?? '', { displayMode: true, throwOnError: false });
    },
    img: (node, element) => {
        const image = document.createElement('img');
        image.src = node.data ?? '';
        image.alt = '';
        element.appendChild(image);
    },
    audio: (node, element) => {
        const audio = document.createElement('audio');
        audio.src = node.data ?? '';
        audio.controls = true;
        element.appendChild(audio);
    },
    '3dgs': () => {}
};

export function addNodeElementData(node: Node, el: HTMLDivElement) {
    el.replaceChildren();
    renderNodeContent[node.type](node, el);
}

export function createNodeHtmlElement(node : Node){
    let el =  document.createElement('div');

    addNodeElementData(node, el);
    el.classList.add(node.type);
    if (node.class) el.classList.add(node.class);
    el.classList.add("node");

    return el;
}

export function createNodesHtmlElement(nodes : Node[]){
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
