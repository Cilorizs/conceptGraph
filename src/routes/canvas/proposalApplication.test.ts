// @vitest-environment jsdom
import { beforeEach, expect, test } from "vitest";
import type { Proposal } from "$lib/ai/proposal";
import { DEFAULT_CLASS, NEW_CLASS_STYLE } from "$lib/db/classStyle";
import type { GraphLink, Node } from "$lib/db/schema";
import { global, pendingModifStorer, type Data } from "../global.svelte";
import { applyProposal } from "./proposalApplication";
import { graphHistory, redo, startHistory, undo } from "./undo";

const empty : Proposal = { classes : [], add : [], update : [], remove : [], link : [], unlink : [], message : "" };

beforeEach(() => {
    const nodes = [1, 2, 3].map((id) : Node => ({ id, type : "md", data : `${id}`, lvl : 2, class : DEFAULT_CLASS }));
    const link = (source : number, target : number) => ({ source : nodes[source - 1], target : nodes[target - 1], type : "text", data : "" });
    global.data = { nodes, links : [link(1, 2), link(2, 3)], classes : [{ ...NEW_CLASS_STYLE, name : DEFAULT_CLASS, position : 0 }],
        sqliteSequence : [{ seq : 3 }], database : { id : "test" } } as unknown as Data;
    global.selectedNode.sources.clear();
    pendingModifStorer.clear();
    startHistory();
});

const getState = () => structuredClone({
    nodes : global.data.nodes.map((node : Node) => ({ ...node })).sort((a : Node, b : Node) => a.id - b.id),
    links : global.data.links.map(({ source, target } : GraphLink) => `${source.id},${target.id}`).sort(),
    classes : global.data.classes.map(({ name } : { name : string }) => name),
});

test("applies all the changes, undone and redone at once", () => {
    const before = getState();
    global.selectedNode.sources.add(global.data.nodes[2]);
    applyProposal({
        ...empty,
        classes : [{ name : "titre", style : NEW_CLASS_STYLE }],
        add : [{ name : "n1", type : "md", lvl : 4, class : "titre", data : "nouveau" }],
        update : [{ id : 1, changes : { data : "changé", lvl : 3 } }],
        remove : [3],
        link : [["n1", 1], [2, 1]], // the second exists in the other direction
        unlink : [],
    });
    const after = getState();
    expect(after).toEqual({
        nodes : [
            { id : 1, type : "md", data : "changé", lvl : 3, class : DEFAULT_CLASS },
            { id : 2, type : "md", data : "2", lvl : 2, class : DEFAULT_CLASS },
            { id : 4, type : "md", data : "nouveau", lvl : 4, class : "titre" },
        ],
        links : ["1,2", "4,1"],
        classes : [DEFAULT_CLASS, "titre"],
    });
    expect(global.selectedNode.sources.size).toBe(0);
    expect(graphHistory.done.map(({ label }) => label)).toEqual(["génération par l'IA"]);

    undo();
    expect(getState()).toEqual(before);
    expect(graphHistory.done).toEqual([]);
    redo();
    expect(getState()).toEqual(after);
});

test("removes a link whatever its direction", () => {
    applyProposal({ ...empty, unlink : [[2, 1], [1, 3]] });
    expect(getState().links).toEqual(["2,3"]);
    expect(pendingModifStorer.getPendingModification().links.remove).toEqual(["1,2"]);
});
