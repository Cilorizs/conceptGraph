import { forceCenter, forceLink, forceManyBody, forceSimulation } from 'd3-force-3d';
import { expect, test } from 'vitest';
import { linkDistance, nodeCharge } from './forces';
import { createGroupForce } from './groupForce';

/** Two themes of 10 nodes each around a hub, and a last node linked twice to the first and once to the second. */
function layOut(grouping: number, dims: 2 | 3) {
    const pairs = [[0, 10], [20, 1], [20, 2], [20, 11]];
    for (const hub of [0, 10]) for (let i = 1; i < 10; i++) pairs.push([hub, hub + i], [hub + i, hub + (i % 9) + 1]);
    const nodes: any[] = Array.from({ length: 21 }, (_, i) => ({ lvl: i % 10 || i === 20 ? 3 : 10 }));
    const links = pairs.map(([source, target]) => ({ source: nodes[source], target: nodes[target] }));
    const group = createGroupForce(nodes, links, pairs.flat(), () => ({ grouping, linkStrength: 1 }));
    const link = forceLink(links).distance((l: any) => linkDistance(1, l.source.lvl, l.target.lvl)).strength(group.strength);
    const simulation = forceSimulation(nodes, dims).stop().alphaMin(0).alphaDecay(0).velocityDecay(0.4)
        .force('link', link).force('group', group.force).force('charge', forceManyBody().strength((n: any) => nodeCharge(8, n.lvl))).force('center', forceCenter());
    simulation.tick(600);
    const distance = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
    const nearest = Math.min(...nodes.slice(0, 20).map((node) => distance(node, nodes[20])));
    const toThemes = [0, 10].map((hub) => nodes.slice(hub, hub + 10).reduce((sum, node) => sum + distance(node, nodes[20]) / 10, 0));
    return { nodes, nearest, toThemes };
}

test.each([2, 3] as const)('in %iD, a node between two themes joins the one it is the most linked to', (dims) => {
    const alone = layOut(0, dims), grouped = layOut(0.5, dims);
    expect(grouped.nodes.every(({ x, y }) => Number.isFinite(x + y))).toBe(true);
    expect(grouped.nearest).toBeLessThan(alone.nearest);
    expect(grouped.toThemes[0]).toBeLessThan(alone.toThemes[0]);
    expect(grouped.toThemes[0]).toBeLessThan(grouped.toThemes[1]);
});

test('without grouping, the links keep the strength of the library and nothing else moves the nodes', () => {
    const nodes = [0, 1, 2].map((i) => ({ lvl: 1, x: i, y: 0, vx: 0, vy: 0 }));
    const links = [{ source: nodes[0], target: nodes[1] }, { source: nodes[1], target: nodes[2] }, { source: nodes[0], target: nodes[2] }];
    const { strength, force } = createGroupForce(nodes, links, [0, 1, 1, 2, 0, 2], () => ({ grouping: 0, linkStrength: 1 }));
    expect(links.map(strength)).toEqual([0.5, 0.5, 0.5]);
    force(1);
    expect(nodes.map(({ vx, vy }) => [vx, vy])).toEqual([[0, 0], [0, 0], [0, 0]]);
});

test('however grouped, the links between two themes still pull their own nodes a little', () => {
    const nodes = Array.from({ length: 8 }, () => ({ lvl: 1, x: 0, y: 0 })), ends: number[] = [];
    for (const first of [0, 4]) for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) ends.push(first + j, first + i);
    ends.push(0, 4);
    const links = Array.from({ length: ends.length / 2 }, (_, i) => ({ source: nodes[ends[2 * i]], target: nodes[ends[2 * i + 1]] }));
    const { strength } = createGroupForce(nodes, links, ends, () => ({ grouping: 1, linkStrength: 1 }));
    // The last link is the only one between the two themes, and its nodes have four links.
    expect(strength(links.at(-1)!, links.length - 1)).toBeCloseTo(0.1 / 4);
    expect(strength(links[0], 0)).toBeCloseTo(1 / 3); // inside a theme, as in the library
});
