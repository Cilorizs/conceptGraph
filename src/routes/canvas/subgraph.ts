import type { Node, GraphLink } from "$lib/db/schema.js";
import { conceptGraph, global, nodeHTMLElementDrawer } from "../global.svelte";
import { refreshHiddenNodes } from "./nodeFilters";

type Mode = {
    label : string,
    description : string,
    /** Whether the walk that began at level `start` goes on from a node of level `from` to one of level `to`. */
    follows : (from : number, to : number, start : number, isFromStart : boolean) => boolean,
    /** Whether the nodes where the walk stops are shown too: all of them, only the neighbors of the start, or none. */
    border : "all" | "start" | "none",
};

/** The ways to choose what belongs to the subgraph of a node, from the narrowest. */
export const subgraphModes = {
    below : {
        label : "Dessous",
        description : "Seulement ce qui descend du nœud.",
        follows : (from, to) => to < from,
        border : "none",
    },
    neighbors : {
        label : "Voisins",
        description : "Ce qui descend du nœud, et tous ses voisins directs.",
        follows : (from, to) => to < from,
        border : "start",
    },
    level : {
        label : "Paliers",
        description : "Comme « Voisins », en passant aussi entre nœuds de même niveau.",
        // At the level of the start, only its own neighbors: going further quickly covers the graph.
        follows : (from, to, start, isFromStart) => to <= from && (to < start || isFromStart),
        border : "start",
    },
    wide : {
        label : "Étendu",
        description : "Remonte aussi, pour trouver les concepts reliés par des nœuds plus petits. Peut couvrir tout le graphe.",
        follows : (_from, to, start) => to < start,
        border : "all",
    },
} as const satisfies Record<string, Mode>;

export type SubgraphMode = keyof typeof subgraphModes;

/** Where the browser remembers the last choices. */
const MODE_KEY = "subgraphMode", DEPTH_KEY = "subgraphDepth", ALONE_KEY = "subgraphAlone";

/** The largest depth that can be chosen, before having no limit. */
export const MAX_DEPTH = 10;

/** `depth` is the largest number of links between the start and the other nodes. */
export const getSubgraphOfNode = (start : Node, modeId : SubgraphMode, allLinks : GraphLink[] = global.data.links, depth = Infinity) =>
    walk(start, subgraphModes[modeId], allLinks, groupByNode(allLinks), depth);

/** The subgraphs of several nodes, put together. */
export function getSubgraphOfNodes(starts : Node[], modeId : SubgraphMode, allLinks : GraphLink[] = global.data.links, depth = Infinity){
    const linksOf = groupByNode(allLinks), nodes = new Map<number, Node>(), links = new Set<GraphLink>();
    for(const start of starts){
        const subgraph = walk(start, subgraphModes[modeId], allLinks, linksOf, depth);
        for(const node of subgraph.nodes) nodes.set(node.id, node);
        for(const link of subgraph.links) links.add(link);
    }
    return { nodes : [...nodes.values()], links : [...links] };
}

function groupByNode(links : GraphLink[]){
    const linksOf = new Map<number, GraphLink[]>();
    for(const link of links)
        for(const id of new Set([link.source.id, link.target.id])){
            const known = linksOf.get(id);
            if(known) known.push(link);
            else linksOf.set(id, [link]);
        }
    return linksOf;
}

function walk(start : Node, { follows, border } : Mode, allLinks : GraphLink[], linksOf : Map<number, GraphLink[]>, depth : number){
    const levelOf = (node : Node) => node.lvl ?? 1;
    const nodes = new Map([[start.id, start]]);
    const walked = new Set([start.id]);

    // One step further from the start each time, for each node to be reached by its shortest way.
    for(let step = 0, reached = [start]; reached.length && step < depth; step++){
        const next : Node[] = [];
        for(const node of reached) for(const link of linksOf.get(node.id) ?? []){
            const other = link.source.id === node.id ? link.target : link.source;
            const isFollowed = follows(levelOf(node), levelOf(other), levelOf(start), node.id === start.id);
            if(isFollowed || border === "all" || (border === "start" && node.id === start.id)) nodes.set(other.id, other);
            if(!isFollowed || walked.has(other.id)) continue;
            walked.add(other.id);
            next.push(other);
        }
        reached = next;
    }

    // The links between two nodes of the border were not walked, and would make the wide mode even larger.
    const links = allLinks.filter(({ source, target }) => nodes.has(source.id) && nodes.has(target.id)
        && (border !== "all" || walked.has(source.id) || walked.has(target.id)));
    return {nodes : [...nodes.values()], links};
}

function show(starts : Node[], added : number[] = []){
    const { nodes, links } = getSubgraphOfNodes(starts, global.subgraphMode as SubgraphMode, global.data.links, global.subgraphDepth);
    if(!global.isSubgraphAlone){
        showOutside();
        nodeHTMLElementDrawer.setOpacityOfEveryNodeNotIn(nodes);
        conceptGraph.fadeLinksNotIn(links);
    }
    global.subgraphStarts = starts.map(({ id }) => id);
    if(!global.isSubgraphAlone) return;
    stopFading();
    conceptGraph.holdLayout();
    global.subgraphAdded = added;
    global.subgraphNodes = new Set([...nodes.map(({ id }) => id), ...added]);
    refreshHiddenNodes();
    conceptGraph.reframe();
}

function stopFading(){
    nodeHTMLElementDrawer.resetOpacityOfEveryNode();
    conceptGraph.fadeLinksNotIn(null);
}

/** Draws again what is outside of the subgraph, with the layout it had before. */
function showOutside(){
    if(!global.subgraphNodes) return;
    global.subgraphNodes = null;
    conceptGraph.releaseLayout();
    refreshHiddenNodes();
    conceptGraph.reframe();
}

/** Those that were not deleted. */
const getStarts = () => global.data.nodes.filter(({ id } : Node) => global.subgraphStarts.includes(id)) as Node[];

/** Fades or hides everything but the subgraphs of the selected nodes. */
export function showSubgraph(){
    if(global.selectedNode.sources.size) show([...global.selectedNode.sources]);
}

/** Returns whether a subgraph was shown. */
export function hideSubgraph(){
    const wasShown = global.subgraphStarts.length > 0;
    global.subgraphStarts = [];
    stopFading();
    showOutside();
    return wasShown;
}

/** To call after a choice about the subgraph changed. */
function showAgain(){
    const starts = getStarts();
    if(starts.length) show(starts, global.subgraphNodes ? [...global.subgraphAdded] : []);
}

/** Chooses whether the rest is hidden or faded, also for the subgraph already shown. */
export function setSubgraphAlone(isAlone : boolean){
    global.isSubgraphAlone = isAlone;
    localStorage.setItem(ALONE_KEY, String(isAlone));
    showAgain();
}

/** Changes the mode, and the subgraph already shown. */
export function setSubgraphMode(mode : SubgraphMode){
    global.subgraphMode = mode;
    localStorage.setItem(MODE_KEY, mode);
    showAgain();
}

/** Changes the depth, and the subgraph already shown. Beyond `MAX_DEPTH`, there is no limit. */
export function setSubgraphDepth(depth : number){
    global.subgraphDepth = depth > MAX_DEPTH ? Infinity : depth;
    localStorage.setItem(DEPTH_KEY, String(global.subgraphDepth));
    showAgain();
}

/**
 * To call after nodes, links or levels changed. A subgraph shown alone keeps its nodes until it is asked for again:
 * otherwise, those that the user has just unlinked would disappear.
 */
export function refreshSubgraph(){
    if(!global.subgraphStarts.length) return;
    const starts = getStarts();
    if(!starts.length) hideSubgraph(); // all deleted
    else if(!global.subgraphNodes) show(starts);
}

export function restoreSubgraphSettings(){
    const mode = localStorage.getItem(MODE_KEY);
    if(mode && Object.hasOwn(subgraphModes, mode)) global.subgraphMode = mode as SubgraphMode;
    const depth = Number(localStorage.getItem(DEPTH_KEY));
    if(Number.isInteger(depth) && depth >= 1 && depth <= MAX_DEPTH) global.subgraphDepth = depth;
    global.isSubgraphAlone = localStorage.getItem(ALONE_KEY) === "true";
}
