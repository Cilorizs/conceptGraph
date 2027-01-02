import { expect, test } from 'vitest';
import { PathFinder } from './paths';
import { layoutColumns } from './pathLayout';

const link = (count: number, pairs: [number, number][]) => {
    const neighbors: number[][] = Array.from({ length: count }, () => []);
    for (const [a, b] of pairs) { neighbors[a].push(b); neighbors[b].push(a); }
    return neighbors;
};
const sorted = (values: Iterable<number>) => [...values].sort((a, b) => a - b);
/** 0 to 3 by 1 or 2, or by 4 and 5 then 6; 7 is only linked to 1. */
const neighbors = link(9, [[0, 1], [0, 2], [1, 3], [2, 3], [0, 4], [4, 5], [5, 3], [1, 7]]);

test('shows every shortest path, then the longer ones, but never a dead end', () => {
    expect(sorted(new PathFinder(neighbors, [0], [3], 0).nodes)).toEqual([0, 1, 2, 3]);
    expect(sorted(new PathFinder(neighbors, [0], [3], 1).nodes)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(sorted(new PathFinder(neighbors, [0], [3], 2).nodes)).toEqual([0, 1, 2, 3, 4, 5]);
});

test('goes around the avoided nodes, and may find nothing', () => {
    const around = new PathFinder(neighbors, [0], [3], 0, new Set([1, 2]));
    expect(sorted(around.nodes)).toEqual([0, 3, 4, 5]);
    expect(around.lengths).toEqual([3]);
    expect(new PathFinder(neighbors, [0], [3], 0, new Set([1, 2, 4])).lengths).toEqual([]);
    expect(new PathFinder(neighbors, [0], [8], 2).nodes.size).toBe(0);
    // The ends are never avoided.
    expect(new PathFinder(neighbors, [0], [3], 0, new Set([0, 3])).lengths).toEqual([2]);
});

test('finds the links of the paths through a node', () => {
    const paths = new PathFinder(neighbors, [0], [3], 1);
    expect(paths.linksThrough(5)).toEqual(new Set([[0, 4], [4, 5], [3, 5]].map(([a, b]) => paths.linkKey(a, b))));
    expect(paths.linksThrough(0)).toEqual(paths.links);
    expect(paths.linksThrough(7).size).toBe(0);
});

test('gives the same links as walking every path', () => {
    let seed = 7;
    const random = (max: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % max;
    for (let round = 0; round < 60; round++) {
        const count = 12, pairs = new Map<string, [number, number]>();
        for (let i = 0; i < 12 + (round % 12); i++) {
            const a = random(count), b = random(count);
            if (a !== b) pairs.set([a, b].sort().join(), [a, b]);
        }
        const graph = link(count, [...pairs.values()]);
        for (const detour of [0, 1, 2]) {
            const found = new PathFinder(graph, [0], [1, 2], detour), expected = new Set<number>();
            for (const target of [1, 2]) {
                const all: number[][] = [];
                const go = (path: number[]) => {
                    const last = path.at(-1)!;
                    if (last === target) all.push(path);
                    else for (const next of graph[last]) if (!path.includes(next)) go([...path, next]);
                };
                go([0]);
                const shortest = Math.min(...all.map(({ length }) => length));
                for (const path of all) if (path.length <= shortest + detour)
                    for (let i = 1; i < path.length; i++) expected.add(found.linkKey(path[i - 1], path[i]));
            }
            expect(sorted(found.links)).toEqual(sorted(expected));
        }
    }
});

test.each([['right', 0, 0, 1], ['left', 1, 0, -1], ['down', 2, 1, 1], ['up', 3, 1, -1]])('goes from the sources to the targets to the %s, without any overlap', (_, direction, axis, sign) => {
    const paths = new PathFinder(neighbors, [0], [3, 7], 1), columns = paths.columns();
    expect(columns.get(0)).toBe(0);
    expect(columns.get(3)).toBe(columns.get(7));
    const sizes = Array.from({ length: 9 }, (_, i) => ({ width: 50 + 10 * i, height: 30 + i }));
    const { positions, box } = layoutColumns(columns, (a, b) => paths.links.has(paths.linkKey(a, b)), neighbors, sizes, direction);
    expect(positions.size).toBe(columns.size);
    for (const [a, [ax, ay]] of positions) {
        expect(Math.abs(ax - box.x) + sizes[a].width / 2).toBeLessThanOrEqual(box.width / 2 + 0.001);
        expect(Math.abs(ay - box.y) + sizes[a].height / 2).toBeLessThanOrEqual(box.height / 2 + 0.001);
        for (const [b, [bx, by]] of positions) {
            if (columns.get(a)! < columns.get(b)!) expect(sign * [ax, ay][axis]).toBeLessThan(sign * [bx, by][axis]);
            if (a < b) expect(Math.abs(ax - bx) >= (sizes[a].width + sizes[b].width) / 2 || Math.abs(ay - by) >= (sizes[a].height + sizes[b].height) / 2).toBe(true);
        }
    }
});
