import { forceCenter, forceLink, forceManyBody, forceSimulation } from 'd3-force-3d';
import { expect, test } from 'vitest';
import { createCenterForce, findParts } from './centerForce';
import { linkDistance, nodeCharge } from './forces';

type Dims = 2 | 3;
const params = { chargeStrength: 8, linkStrength: 1 };

/** Stars of these numbers of nodes, without any link between them. Returns the largest distance to the center after each of `steps`. */
function layOut(stars: number[], dims: Dims, { isPulled = true, start = 1, steps = [400, 400] } = {}) {
    const nodes: any[] = [], ends: number[] = [];
    for (const size of stars) {
        const hub = nodes.length;
        for (let i = 0; i < size; i++) {
            if (i) ends.push(hub, hub + i);
            nodes.push({ lvl: i || size === 1 ? 2 : 6 });
        }
    }
    const links = Array.from({ length: ends.length / 2 }, (_, i) => ({ source: nodes[ends[2 * i]], target: nodes[ends[2 * i + 1]] }));
    const simulation = forceSimulation(nodes, dims).stop().alphaMin(0).alphaDecay(0).velocityDecay(dims === 3 ? 0.4 : 0.08)
        .force('link', forceLink(links).distance((l: any) => linkDistance(1, l.source.lvl, l.target.lvl)))
        .force('charge', forceManyBody().strength((n: any) => nodeCharge(8, n.lvl))).force('center', forceCenter());
    if (isPulled) simulation.force('parts', createCenterForce(nodes, ends, dims, () => params));
    for (const node of nodes) for (const axis of ['x', 'y', 'z']) if (axis in node) node[axis] *= start;
    const extent = () => Math.max(...nodes.map(({ x, y, z = 0 }) => Math.hypot(x, y, z)));
    return { nodes, extents: steps.map((ticks) => { simulation.tick(ticks); return extent(); }) };
}

test('finds the nodes linked together', () => {
    const { of, count } = findParts(6, [0, 1, 3, 4, 4, 1]);
    expect(count).toBe(3);
    expect([...of]).toEqual([0, 0, 1, 0, 0, 2]);
});

test.each([2, 3] as const)('in %iD, the parts without a link stop moving away', (dims) => {
    for (const stars of [[25, 1], [10, 10, 10, 1, 1], Array(30).fill(1)]) {
        const [before, after] = layOut(stars, dims).extents;
        expect(after / before).toBeGreaterThan(0.9);
        expect(after / before).toBeLessThan(1.1);
        expect(layOut(stars, dims, { isPulled: false }).extents[1]).toBeGreaterThan(1.2 * after);
    }
});

test.each([2, 3] as const)('in %iD, parts already far away come back', (dims) => {
    const near = layOut([20, 20, 1], dims).extents[1], far = layOut([20, 20, 1], dims, { start: 1000, steps: [800, 400] }).extents[1];
    expect(far / near).toBeLessThan(1.2);
});

test.each([2, 3] as const)('in %iD, a lonely node stays out of a large part', (dims) => {
    const { nodes } = layOut([30, 1], dims);
    const distance = ({ x, y, z = 0 }: any, to: any) => Math.hypot(x - to.x, y - to.y, z - (to.z ?? 0));
    const radius = Math.max(...nodes.slice(0, 30).map((node) => distance(node, nodes[0])));
    expect(distance(nodes[30], nodes[0])).toBeGreaterThan(radius);
    expect(distance(nodes[30], nodes[0])).toBeLessThan(4 * radius);
});

test.each([2, 3] as const)('in %iD, the small parts go around a large one', (dims) => {
    const { nodes, extents } = layOut([30, ...Array(20).fill(1)], dims);
    const middle = (of: any[]) => ['x', 'y', 'z'].map((axis) => of.reduce((sum, node) => sum + (node[axis] ?? 0) / of.length, 0));
    const large = middle(nodes.slice(0, 30)), small = middle(nodes.slice(30));
    expect(Math.hypot(...large.map((value, i) => value - small[i]))).toBeLessThan(0.3 * extents[1]);
});

test('moves nothing in a graph in one part', () => {
    const nodes = [{ lvl: 1, x: 100, y: 0, vx: 0, vy: 0 }, { lvl: 1, x: 300, y: 50, vx: 0, vy: 0 }];
    createCenterForce(nodes, [0, 1], 2, () => params)(1);
    expect(nodes.map(({ vx, vy }) => [vx, vy])).toEqual([[0, 0], [0, 0]]);
});
