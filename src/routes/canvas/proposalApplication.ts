import type { End, Proposal } from "$lib/ai/proposal";
import type { Class, GraphLink, Node } from "$lib/db/schema";
import { conceptGraph, global, nodeHTMLElementDrawer, pendingModifStorer } from "../global.svelte";
import { forbidExternalMedia } from "./externalMedia";
import { getLinkPosition, showLinkChanges } from "./links";
import { refreshHiddenNodes, reveal } from "./nodeFilters";
import { unselect } from "./nodeSelection";
import { changeAsOne } from "./undo";

/** Any image or sound, in Markdown or in HTML. */
const MEDIA = /!\[|<\s*(img|audio)/i;

/** Makes all the changes at once: a single undo takes them back. */
export const applyProposal = (proposal : Proposal) => changeAsOne("génération par l'IA", () => apply(proposal));

function apply({ classes, add, update, remove, link, unlink } : Proposal){
    // The address of an image could take a part of the graph to another site: the user must agree again.
    const texts = [...add.map(({ data }) => data), ...update.map(({ changes }) => changes.data ?? "")];
    if(texts.some((text) => MEDIA.test(text))) forbidExternalMedia();

    addClasses(classes);
    removeNodes(new Set(remove));

    const byId = new Map<End, Node>(global.data.nodes.map((node : Node) => [node.id, node]));
    const updated = update.map(({ id, changes }) => Object.assign(byId.get(id)!, changes));
    for(const { name, ...node } of add){
        const id = ++global.data.sqliteSequence[0].seq;
        const index = global.data.nodes.push({ id, ...node }) - 1;
        byId.set(name, global.data.nodes[index]); // reactive, unlike what was pushed
        pendingModifStorer.addNode(id);
        pendingModifStorer.modifyNode(global.data.nodes[index]);
    }

    for(const [from, to] of unlink){
        const position = getLinkPosition(global.data.links, byId.get(from)!.id, byId.get(to)!.id);
        if(position !== -1) removeLinks((_, i) => i === position);
    }
    for(const [from, to] of link){
        const source = byId.get(from)!, target = byId.get(to)!;
        if(getLinkPosition(global.data.links, source.id, target.id) !== -1) continue;
        global.data.links.push({ source, target, type : "text", data : "" });
        pendingModifStorer.addLink(source.id, target.id);
    }

    conceptGraph.update(global.data);
    for(const node of updated){
        pendingModifStorer.modifyNode(node);
        conceptGraph.updateNode(node);
        conceptGraph.updateNodeLevel(node.id);
    }
    for(const { class : name, lvl } of add) reveal({ class : name, lvl }); // the new nodes must be seen
    refreshHiddenNodes();
    showLinkChanges();
}

function addClasses(classes : Proposal["classes"]){
    if(!classes.length) return;
    let position = Math.max(-1, ...global.data.classes.map((cls : Class) => cls.position));
    for(const { name, style } of classes){
        const cls = { name, ...style, position : ++position };
        global.data.classes.push(cls);
        pendingModifStorer.createClass(cls);
    }
    nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
}

function removeNodes(ids : Set<number>){
    if(!ids.size) return;
    unselect(({ id }) => ids.has(id));
    removeLinks(({ source, target }) => ids.has(source.id) || ids.has(target.id));
    global.data.nodes = global.data.nodes.filter(({ id } : Node) => !ids.has(id));
    for(const id of ids){
        nodeHTMLElementDrawer.removeHTMLElement(id);
        pendingModifStorer.removeNode(id);
    }
}

function removeLinks(isRemoved : (link : GraphLink, index : number) => boolean){
    global.data.links = global.data.links.filter((link : GraphLink, i : number) => {
        if(!isRemoved(link, i)) return true;
        pendingModifStorer.removeLink(link.source.id, link.target.id);
        return false;
    });
}
