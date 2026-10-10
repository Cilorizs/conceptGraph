import { global } from "../global.svelte.js";

export function selectNode(node, event){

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
                global.selectedNode.targets.forEach((node) => { global.conceptGraph.nonHighlightTargetNode(node)});
                global.selectedNode.targets.clear();
                addToTarget(node);
            }
        }
        else{
            if(global.selectedNode.sources.has(node))
                removeFromSource(node);
            else{
                global.selectedNode.sources.forEach((node) => { global.conceptGraph.nonHighlightSourceNode(node)});
                global.selectedNode.sources.clear();
                addToSource(node);
            }
        }
    }
    //global.conceptGraph.updateSelectedNodesStyle(global.selectedNode);
}

function toggleTarget(node){
    if(global.selectedNode.targets.has(node))
        removeFromTarget(node);
    else
        addToTarget(node);
}

export function toggleSource(node){
    if(global.selectedNode.sources.has(node))
        removeFromSource(node);
    else
        addToSource(node);
}

function addToSource(node){
    global.selectedNode.sources.add(node);
    removeFromTarget(node);
    global.conceptGraph.highlightSourceNode(node);
}

function removeFromSource(node){
    global.selectedNode.sources.delete(node);
    global.conceptGraph.nonHighlightSourceNode(node);
}

function addToTarget(node){
    global.selectedNode.targets.add(node);
    removeFromSource(node);
    global.conceptGraph.highlightTargetNode(node);
}

function removeFromTarget(node){
    global.selectedNode.targets.delete(node);
    global.conceptGraph.nonHighlightTargetNode(node);
}

export function clearSelectedSource(){
    for(let node of global.selectedNode.sources)
        removeFromSource(node)
}
