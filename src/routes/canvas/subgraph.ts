import type { Node, GraphLink } from "$lib/db/schema.js";
import { conceptGraph, global, nodeHTMLElementDrawer } from "../global.svelte";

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

/** Where the browser remembers the last mode and depth used. */
const MODE_KEY = "subgraphMode", DEPTH_KEY = "subgraphDepth";

/** The largest depth that can be chosen, before having no limit. */
export const MAX_DEPTH = 10;

/** Node whose subgraph is shown. */
let shownStart : Node | undefined;

/** `depth` is the largest number of links between the start and the other nodes. */
export function getSubgraphOfNode(start : Node, modeId : SubgraphMode, allLinks : GraphLink[] = global.data.links, depth = Infinity){
    const { follows, border } : Mode = subgraphModes[modeId];
    const levelOf = (node : Node) => node.lvl ?? 1;
    const linksOf = new Map<number, GraphLink[]>();
    for(const link of allLinks)
        for(const id of new Set([link.source.id, link.target.id])){
            const known = linksOf.get(id);
            if(known) known.push(link);
            else linksOf.set(id, [link]);
        }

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

function fadeAround(start : Node){
    const { nodes, links } = getSubgraphOfNode(start, global.subgraphMode as SubgraphMode, global.data.links, global.subgraphDepth);
    nodeHTMLElementDrawer.setOpacityOfEveryNodeNotIn(nodes);
    conceptGraph.fadeLinksNotIn(links);
    shownStart = start;
}

/** Fades everything but the subgraph of the selected node. */
export function showSubgraph(){
    const start = global.selectedNode.sources.values().next().value as Node | undefined;
    if(start) fadeAround(start);
}

/** Returns whether a subgraph was shown. */
export function hideSubgraph(){
    const wasShown = shownStart !== undefined;
    nodeHTMLElementDrawer.resetOpacityOfEveryNode();
    conceptGraph.fadeLinksNotIn(null);
    shownStart = undefined;
    return wasShown;
}

/** Changes the mode, and the subgraph already shown. */
export function setSubgraphMode(mode : SubgraphMode){
    global.subgraphMode = mode;
    localStorage.setItem(MODE_KEY, mode);
    refreshSubgraph();
}

/** Changes the depth, and the subgraph already shown. Beyond `MAX_DEPTH`, there is no limit. */
export function setSubgraphDepth(depth : number){
    global.subgraphDepth = depth > MAX_DEPTH ? Infinity : depth;
    localStorage.setItem(DEPTH_KEY, String(global.subgraphDepth));
    refreshSubgraph();
}

/** Computes again the subgraph already shown, if any. */
export function refreshSubgraph(){
    if(!shownStart) return;
    const { id } = shownStart;
    const start = global.data.nodes.find((node : Node) => node.id === id);
    if(start) fadeAround(start);
    else hideSubgraph(); // the node was deleted
}

export function restoreSubgraphSettings(){
    const mode = localStorage.getItem(MODE_KEY);
    if(mode && Object.hasOwn(subgraphModes, mode)) global.subgraphMode = mode as SubgraphMode;
    const depth = Number(localStorage.getItem(DEPTH_KEY));
    if(Number.isInteger(depth) && depth >= 1 && depth <= MAX_DEPTH) global.subgraphDepth = depth;
}
