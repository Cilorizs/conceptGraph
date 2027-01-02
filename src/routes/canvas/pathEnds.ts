import type { Node } from "$lib/db/schema";
import { conceptGraph, global } from "../global.svelte";
import type { PathEnds } from "./graph/configurations/Configuration";

function setPathEnds(ends : PathEnds){
    global.pathEnds = ends;
    conceptGraph.setPathEnds(ends);
}

const idsOf = (nodes : Iterable<Node>) => [...nodes].map(({ id }) => id);

/** Shows the paths between the selected sources and targets, if there are both. Otherwise, the paths stay the same. */
export function useSelectedEnds(){
    const sources = idsOf(global.selectedNode.sources), targets = idsOf(global.selectedNode.targets);
    if(!sources.length || !targets.length) return;
    const { pathEnds } = global;
    const isSame = (a : number[], b : number[]) => a.length === b.length && a.every((id) => b.includes(id));
    if(isSame(sources, pathEnds.sources) && isSame(targets, pathEnds.targets)) return; // keeps the avoided nodes
    setPathEnds({ sources, targets, avoided : [] });
}

/** The selected nodes that the paths can go around. */
export function getAvoidable(){
    const { sources, targets, avoided } = global.pathEnds;
    return idsOf(global.selectedNode.sources).filter((id) => ![...sources, ...targets, ...avoided].includes(id));
}

export const avoidSelected = () => setPathEnds({ ...global.pathEnds, avoided : [...global.pathEnds.avoided, ...getAvoidable()] });
export const stopAvoiding = (id : number) => setPathEnds({ ...global.pathEnds, avoided : global.pathEnds.avoided.filter((other) => other !== id) });
