import {SvelteSet} from "svelte/reactivity";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import {ConceptGraph} from "./canvas/ConceptGraph";
import {GraphHTMLElementDrawer} from "./canvas/GraphHTMLElementDrawer";

export let global = $state({
    selectedNode : {
        sources : new SvelteSet(),
        targets : new SvelteSet()
    },
    lastNodeIdClicked : undefined,
    showEditor : false,
    editingClass : false,
    editedClass : undefined,
    editorData : "",
    editedNodeType : "text",
    isSimulationToggled : true,
})

class NodeEditionPerformer{
    editingNode;

    copyNode(node){
        this.editingNode = {};
        this.editingNode.id = node.id;
        this.editingNode.type = node.type;
        this.editingNode.data = node.data;
        this.editingNode.lvl = node.lvl;
        this.editingNode.class = node.class;
    }

    modify(data, type){
        if(!this.editingNode)
            throw new Error("no this.editingNode selected");

        this.editingNode.data = data;
        this.editingNode.type = type;
    }

    replaceNode(){
        return {...this.editingNode};
    }
}

export let graphData = {};
export let nodeEditionPerformer = new NodeEditionPerformer();
export let editedNodeType = "text";
export let graphHTMLElementDrawer = new GraphHTMLElementDrawer();
export let conceptGraph = new ConceptGraph(graphHTMLElementDrawer);
export let pendingModifStorer = new PendingModifStorer();

export function getNodeLvl(nodeId){
    return graphData.nodes.find(node => node.id == nodeId).lvl;
}

