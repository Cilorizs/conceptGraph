import katex from 'katex';
import showdown from 'showdown';
import { cssClassName, toCss } from '$lib/db/classStyle';
import type { Class, Node } from '$lib/db/schema';

export const katexExtension = () => [{
    type: "lang",
    regex: /¨D¨D((.|\n)*?)¨D¨D/g,
    replace: (_ : string, formula : string) => {return katex.renderToString(formula.trim(), { displayMode: true, throwOnError: false });
    }
}, {
    type: "lang",
    regex: /¨D((.|\n)*?)¨D/g,
    replace: (_ : string, formula : string) => { return katex.renderToString(formula.trim(), { displayMode: false, throwOnError: false }); }
} ];

export function makeCssFromClassArray(classes : Class[]) : string {
    let textContent : string = "";

    for (let cssclass of classes)
        textContent += "." + cssClassName(cssclass.name) + "{" + toCss(cssclass) + "}";

    return textContent;
}

export function addStyleElement() {
    let styleElement = document.createElement('style');
    document.head.append(styleElement);

    return styleElement;
}

const markdownConverter = new showdown.Converter({ extensions: [katexExtension()] });

type NodeContentRenderer = (node: Node, element: HTMLDivElement) => void;

const renderNodeContent: Record<Node['type'], NodeContentRenderer> = {
    text: (node, element) => {
        element.textContent = node.data ?? '';
    },
    md: (node, element) => {
        element.innerHTML = markdownConverter.makeHtml(node.data ?? '');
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
    const el = document.createElement('div');
    addNodeElementData(node, el);
    return el;
}
