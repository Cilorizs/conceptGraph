import type { Class, Node } from "$lib/db/schema";
import { conceptGraph, global, nodeHTMLElementDrawer, pendingModifStorer } from "../global.svelte";
import { configurationIds, isShared, type ConfigurationId } from "$lib/configurations";
import { GraphHistory, linkKey, settingKey, type Entry, type Key, type Kind } from "../history.svelte";
import { refreshHiddenNodes } from "./nodeFilters";
import { showLinkChanges } from "./links";
import { useSelectedEnds } from "./pathEnds";

export const graphHistory = new GraphHistory();

let isReverting = false;
let isScheduled = false;

/** To call once the database is loaded. From then on, every change to save can also be undone. */
export function startHistory(){
    graphHistory.start(getState());
    pendingModifStorer.onChange = touch;
}

const getState = () => ({ ...global.data, settings : conceptGraph.getSettings() });

function touch(kind : Kind, key : Key){
    if(isReverting) return;
    graphHistory.touch(kind, key);
    if(isScheduled) return;
    // Once the action is over: all that it changes is undone together.
    isScheduled = true;
    queueMicrotask(commit);
}

/** Changes a setting of the active configuration, or of all of them when they share it. */
export function changeSetting(key : string, value : number){
    conceptGraph.setSetting(key, value);
    global.settingRevision++;
    for(const id of isShared(key) ? configurationIds : [conceptGraph.active.id]) touch("settings", settingKey(id, key));
}

export function showConfiguration(id : ConfigurationId){
    if(id === "paths" && id !== global.configuration) useSelectedEnds();
    conceptGraph.setConfiguration(id);
    global.configuration = id;
}

function commit(label? : string){
    isScheduled = false;
    graphHistory.commit(getState(), Date.now(), label);
}

/** Undoes together all that `change` does, under this name. */
export function changeAsOne(label : string, change : () => void){
    commit();
    change();
    commit(label);
}

export function undo(){
    commit();
    revert(graphHistory.undo(), "before");
}

/** Undoes the last action as if it had never been made. */
export function discardLast(){
    commit();
    revert(graphHistory.discard(), "before");
}

export function redo(){
    commit();
    revert(graphHistory.redo(), "after");
}

/** Gives back to everything the entry changed the state it had on this side of it, and saves it. */
function revert(entry : Entry | undefined, side : "before" | "after"){
    if(!entry) return;
    isReverting = true;
    try {
        if(entry.settings.size) revertSettings(entry, side);
        if(entry.classes.size) revertClasses(entry, side);
        const nodes = revertNodes(entry, side);
        if(entry.links.size) revertLinks(entry, side, nodes);
        if(entry.links.size || [...entry.nodes.values()].some(({ before, after }) => !before || !after)) conceptGraph.update(global.data);
        if(entry.classes.size || entry.nodes.size) refreshHiddenNodes();
        if(entry.links.size || entry.nodes.size) showLinkChanges(); // the levels count too
    }
    finally {
        isReverting = false;
    }
}

function revertSettings({ settings } : Entry, side : "before" | "after"){
    for(const change of settings.values()){
        const { id, key, value } = change[side]!;
        if(!isShared(key)) showConfiguration(id); // the user must see what is undone
        conceptGraph.setSetting(key, value);
    }
    global.settingRevision++;
}

function revertClasses({ classes } : Entry, side : "before" | "after"){
    const kept : Class[] = global.data.classes.filter(({ name } : Class) => !classes.has(name) || classes.get(name)![side]);
    // First the deleted ones: a class that comes back may take the name of another.
    for(const [name, change] of classes) if(!change[side]) pendingModifStorer.removeClass(name as string);
    for(const [name, change] of classes){
        const cls = change[side];
        if(!cls) continue;
        const existing = kept.find((other) => other.name === name);
        if(existing){
            Object.assign(existing, cls);
            pendingModifStorer.modifyClass(cls.name, cls);
        }
        else {
            kept.push({ ...cls });
            pendingModifStorer.createClass(cls);
        }
    }
    global.data.classes = kept.sort((a, b) => a.position - b.position);
    nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
}

/** Returns the nodes of the graph by id. */
function revertNodes({ nodes } : Entry, side : "before" | "after"){
    const isRemoved = (id : number) => nodes.has(id) && !nodes.get(id)![side];
    if([...nodes.keys()].some((id) => isRemoved(id as number))){
        for(const selection of [global.selectedNode.sources, global.selectedNode.targets] as Set<Node>[])
            for(const node of [...selection]) if(isRemoved(node.id)) selection.delete(node);
        global.data.nodes = global.data.nodes.filter(({ id } : Node) => !isRemoved(id));
        for(const id of nodes.keys()){
            if(!isRemoved(id as number)) continue;
            nodeHTMLElementDrawer.removeHTMLElement(id as number);
            pendingModifStorer.removeNode(id as number);
        }
    }

    const byId = new Map<number, Node>(global.data.nodes.map((node) => [node.id, node]));
    for(const [id, change] of nodes){
        const node = change[side];
        if(!node) continue;
        const existing = byId.get(id as number);
        if(existing){
            Object.assign(existing, node);
            conceptGraph.updateNode(existing);
            conceptGraph.updateNodeLevel(existing.id);
        }
        else {
            const index = global.data.nodes.push({ ...node }) - 1;
            byId.set(node.id, global.data.nodes[index]); // reactive, unlike what was pushed
            pendingModifStorer.addNode(node.id);
        }
        pendingModifStorer.modifyNode(node);
    }
    return byId;
}

function revertLinks({ links } : Entry, side : "before" | "after", nodes : Map<number, Node>){
    global.data.links = global.data.links.filter((link) => {
        const change = links.get(linkKey(link.source, link.target));
        return !change || change[side];
    });
    for(const { before, after } of links.values()){
        const link = side === "before" ? before : after, other = (side === "before" ? after : before)!;
        if(!link){
            pendingModifStorer.removeLink(other.source, other.target);
            continue;
        }
        const source = nodes.get(link.source), target = nodes.get(link.target);
        if(!source || !target) continue; // never drawn without its two nodes
        global.data.links.push({ ...link, source, target });
        pendingModifStorer.addLink(link.source, link.target);
        pendingModifStorer.modifyLink(link);
    }
}
