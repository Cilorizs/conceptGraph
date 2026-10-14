import { selectedNode, graphData, conceptGraph, graphHTMLElementDrawer } from "../global.svelte.js";
import { getAllLinksOfNode } from "./links";

export function selectNode(node, event){
    if(event.ctrlKey){
        if(event.shiftKey)
            toggleTarget(node)
        else
            toggleSource(node)
    }
    else{
        if(event.shiftKey){
            if(selectedNode.targets.has(node))
                removeFromTarget(node);
            else{
                selectedNode.targets.forEach((node) => { graphHTMLElementDrawer.nonHighlightTargetNode(node)});
                selectedNode.targets.clear();
                addToTarget(node);
            }
        }
        else{
            if(selectedNode.sources.has(node))
                removeFromSource(node);
            else{
                selectedNode.sources.forEach((node) => { graphHTMLElementDrawer.nonHighlightSourceNode(node)});
                selectedNode.sources.clear();
                addToSource(node);
            }
        }
    }
    //graphHTMLElementDrawer.updateSelectedNodesStyle(selectedNode);
}

function toggleTarget(node){
    if(selectedNode.targets.has(node))
        removeFromTarget(node);
    else
        addToTarget(node);
}

export function toggleSource(node){
    if(selectedNode.sources.has(node))
        removeFromSource(node);
    else
        addToSource(node);
}

function addToSource(node){
    selectedNode.sources.add(node);
    conceptGraph.hightlightLinks(getAllLinksOfNode(graphData.links, node.id))
    removeFromTarget(node);
    graphHTMLElementDrawer.highlightSourceNode(node);
}

function removeFromSource(node){
    selectedNode.sources.delete(node);
    graphHTMLElementDrawer.nonHighlightSourceNode(node);
}

function addToTarget(node){
    selectedNode.targets.add(node);
    removeFromSource(node);
    graphHTMLElementDrawer.highlightTargetNode(node);
}

function removeFromTarget(node){
    selectedNode.targets.delete(node);
    graphHTMLElementDrawer.nonHighlightTargetNode(node);
}

export function clearSelectedSource(){
    for(let node of selectedNode.sources)
        removeFromSource(node)
}
