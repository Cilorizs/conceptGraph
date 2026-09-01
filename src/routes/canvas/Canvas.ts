import type { Class, Link } from '$lib/server/db/schema';

export const katexExtension = () => [{
    type: "lang",
    regex: /¨D¨D(.*)¨D¨D/g,
    replace: (_ : String, formula : String) => { return katex.renderToString(formula.trim(), { displayMode: true, throwOnError: false });
    }
}, {
    type: "lang",
    regex: /¨D(.*)¨D/g,
    replace: (_ : String, formula : String) => { return katex.renderToString(formula.trim(), { displayMode: false, throwOnError: false }); }
} ];

export function makeCssFromClassArray(classes : [Class]) : string {
    let textContent : string = "";

    for (let cssclass of classes)
        textContent += "." + cssclass.name + "{" + cssclass.style + "}";

    return textContent;
}

export function addStyleElement(css : string) {
    let style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
}

export function getVirtualElementSize(element : HTMLElement) : {width : number, height : number} {
    document.body.appendChild(element); // Append to the DOM to make in obtain a natural size
    const { width, height } = element.getBoundingClientRect();
    element.remove(); 
    return {width, height};

}


export function htmlToSprite(THREE, htmlElement : HTMLElement){
    const imgTexture = new THREE.HTMLTexture(htmlElement);
    const material = new THREE.SpriteMaterial({ map: imgTexture });
    const htmlsprite = new THREE.Sprite(material);
    return htmlsprite;
}

export function getLink(links : [Link], source, target){
    for(let i = 0; i < links.length; i++){
        if( (links[i].source.id == source.id && links[i].target.id == target.id)
            || (links[i].target.id == source.id && links[i].source.id == target.id))
        return i;
    }
    return undefined;
}

export function getAllNodeLinks(links : [Link], source : Node){
    let nodesLinks = [];

    for(var i = 0; i < links.length; i++){
        if((links[i].source.id == source.id) || (links[i].target.id == source.id)){
            nodesLinks.push(i);
        }
    }

    return nodesLinks;
}
