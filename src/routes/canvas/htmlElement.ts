import { cssClassName, toCss } from '$lib/db/classStyle';
import type { Class, Node } from '$lib/db/schema';
import { checkMedia, type MediaCheck } from './externalMedia';
import { renderFormula, renderMarkdown } from './markdown';
import { createPlotElement } from './plot/plotElement';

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

type NodeContentRenderer = (node: Node, element: HTMLDivElement, check: MediaCheck) => void;

const renderNodeContent: Record<Node['type'], NodeContentRenderer> = {
    text: (node, element) => {
        element.textContent = node.data ?? '';
    },
    md: (node, element, check) => {
        const content = renderMarkdown(node.data ?? '');
        // Before they join the page, which would load them.
        for (const media of content.querySelectorAll<HTMLImageElement | HTMLAudioElement>('img, audio')) {
            const source = media.getAttribute('src') ?? '';
            media.removeAttribute('src');
            media.replaceWith(check(media, source));
        }
        element.append(content);
    },
    latex: (node, element) => {
        element.innerHTML = renderFormula(node.data ?? '', true);
    },
    plot: (node, element) => {
        element.append(createPlotElement(node.data ?? ''));
    },
    img: (node, element, check) => {
        const image = document.createElement('img');
        image.alt = '';
        element.append(check(image, node.data ?? ''));
    },
    audio: (node, element, check) => {
        const audio = document.createElement('audio');
        audio.controls = true;
        element.append(check(audio, node.data ?? ''));
    },
    '3dgs': () => {}
};

export function addNodeElementData(node: Node, el: HTMLDivElement, check = checkMedia) {
    el.replaceChildren();
    renderNodeContent[node.type](node, el, check);
}

export function createNodeHtmlElement(node : Node){
    const el = document.createElement('div');
    addNodeElementData(node, el);
    return el;
}
