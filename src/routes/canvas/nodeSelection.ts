import type { Node } from "$lib/db/schema";
import { global, conceptGraph, nodeHTMLElementDrawer } from "../global.svelte";
import { getAllLinksOfNode } from "./links";

/** Last source selected, whose links are highlighted. */
let highlightedId : number | undefined;

function highlightLinksOf(nodeId : number | undefined){
    highlightedId = nodeId;
    refreshHighlightedLinks();
}

/** To call after links were added or removed, or once the highlighted node may no longer be a source. */
export function refreshHighlightedLinks(){
    if(highlightedId !== undefined){
        const ids = [...global.selectedNode.sources].map(({ id }) => id);
        if(!ids.includes(highlightedId)) highlightedId = ids.at(-1);
    }
    conceptGraph.hightlightLinks(highlightedId === undefined ? [] : getAllLinksOfNode(global.data.links, highlightedId));
}

export function selectNode(node : Node, event : PointerEvent){
    if(event.ctrlKey){
        if(event.shiftKey)
            toggleTarget(node)
        else
            toggleSource(node)
    }
    else{
        if(event.shiftKey){
            if(global.selectedNode.targets.has(node))
                removeFromTarget(node);
            else{
                global.selectedNode.targets.forEach((node) => { nodeHTMLElementDrawer.nonHighlightTargetNode(node)});
                global.selectedNode.targets.clear();
                addToTarget(node);
            }
        }
        else{
            if(global.selectedNode.sources.has(node))
                removeFromSource(node);
            else{
                global.selectedNode.sources.forEach((node) => { nodeHTMLElementDrawer.nonHighlightSourceNode(node)});
                global.selectedNode.sources.clear();
                addToSource(node);
            }
        }
    }
}

function toggleTarget(node : Node){
    if(global.selectedNode.targets.has(node))
        removeFromTarget(node);
    else
        addToTarget(node);
}

export function toggleSource(node : Node){
    if(global.selectedNode.sources.has(node))
        removeFromSource(node);
    else
        addToSource(node);
}

function addToSource(node : Node){
    global.selectedNode.sources.add(node);
    highlightLinksOf(node.id);
    removeFromTarget(node);
    nodeHTMLElementDrawer.highlightSourceNode(node);
}

function removeFromSource(node : Node){
    global.selectedNode.sources.delete(node);
    nodeHTMLElementDrawer.nonHighlightSourceNode(node);
    if(node.id === highlightedId) refreshHighlightedLinks();
}

function addToTarget(node : Node){
    global.selectedNode.targets.add(node);
    removeFromSource(node);
    nodeHTMLElementDrawer.highlightTargetNode(node);
}

function removeFromTarget(node : Node){
    global.selectedNode.targets.delete(node);
    nodeHTMLElementDrawer.nonHighlightTargetNode(node);
}

export function clearSelectedSource(){
    for(let node of global.selectedNode.sources)
        removeFromSource(node)
}

/** Unselects the sources and the targets. Returns whether there were any. */
export function clearSelection(){
    const { sources, targets } = global.selectedNode;
    if(!sources.size && !targets.size) return false;
    clearSelectedSource();
    for(const node of targets)
        removeFromTarget(node);
    highlightLinksOf(undefined);
    return true;
}

/** Unselects the nodes that fulfill the condition. */
export function unselect(condition : (node : Node) => boolean){
    for(const node of [...global.selectedNode.sources]) if(condition(node)) removeFromSource(node);
    for(const node of [...global.selectedNode.targets]) if(condition(node)) removeFromTarget(node);
}

/** Selects many sources at once, instead of what was selected unless `isExtending`. */
export function selectSources(nodes : Node[], isExtending : boolean){
    if(!isExtending) clearSelection();
    for(const node of nodes){
        if(global.selectedNode.sources.has(node)) continue;
        global.selectedNode.sources.add(node);
        removeFromTarget(node);
        nodeHTMLElementDrawer.highlightSourceNode(node);
    }
    highlightLinksOf(undefined); // those of so many nodes would hide the graph
}
