import type { Node } from "$lib/db/schema";
import { global, conceptGraph, nodeHTMLElementDrawer } from "../global.svelte";
import { getAllLinksOfNode } from "./links";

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
    conceptGraph.hightlightLinks(getAllLinksOfNode(global.data.links, node.id))
    removeFromTarget(node);
    nodeHTMLElementDrawer.highlightSourceNode(node);
}

function removeFromSource(node : Node){
    global.selectedNode.sources.delete(node);
    nodeHTMLElementDrawer.nonHighlightSourceNode(node);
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
    conceptGraph.hightlightLinks([]);
    global.lastNodeIdClicked = undefined; // the next click selects the node again, instead of editing it
    return true;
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
    conceptGraph.hightlightLinks([]); // those of so many nodes would hide the graph
    global.lastNodeIdClicked = undefined;
}
