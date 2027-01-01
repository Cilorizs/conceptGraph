import {expect, test} from "vitest";
import type { GraphLink, Node } from "$lib/db/schema";
import { areAllLinked, getLinkPosition, getAllLinksIndexOfNode, getAllLinksOfNode } from "./links";

const node = (id : number) : Node => ({ id, type : "text", data : "", lvl : 1, class : null });
const link = (source : number, target : number) : GraphLink => ({ source : node(source), target : node(target), type : "", data : "" });
const links = [link(1, 2), link(3, 2), link(4, 3)];

test("finds a link in both directions", () => {
    expect(getLinkPosition(links, 1, 2)).toBe(0);
    expect(getLinkPosition(links, 2, 3)).toBe(1);
    expect(getLinkPosition(links, 1, 6)).toBe(-1);
});

test("finds the links of a node", () => {
    expect(getAllLinksIndexOfNode(links, 2)).toEqual([0, 1]);
    expect(getAllLinksOfNode(links, 2)).toEqual([links[0], links[1]]);
});

test("tells whether all the nodes are linked, in any direction", () => {
    expect(areAllLinked(links, [node(1), node(3)], [node(2)])).toBe(true);
    expect(areAllLinked(links, [node(2)], [node(1), node(3)])).toBe(true);
    expect(areAllLinked(links, [node(1), node(4)], [node(2)])).toBe(false);
    expect(areAllLinked(links, [node(1)], [])).toBe(false);
});
