import { expect, test } from 'vitest';
import { layoutTree } from './treeLayout';

const link = (count: number, pairs: [number, number][]) => {
    const neighbors: number[][] = Array.from({ length: count }, () => []);
    for (const [a, b] of pairs) { neighbors[a].push(b); neighbors[b].push(a); }
    return neighbors;
};
const cards = (count: number) => Array.from({ length: count }, (_, i) => ({ width: 60 + (i * 37) % 200, height: 20 + (i % 3) * 15 }));
const levels = Array(400).fill(0);

test('hangs every node from the closest one to the root, up to the asked depth', () => {
    const neighbors = link(6, [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4]]); // 5 is alone
    expect([...layoutTree(0, neighbors, cards(6), levels, 2).parents]).toEqual([[0, -1], [1, 0], [2, 0], [3, 2]]);
    expect(layoutTree(0, neighbors, cards(6), levels, 3).parents.get(4)).toBe(3);
    expect([...layoutTree(5, neighbors, cards(6), levels, 3).positions]).toEqual([[5, [0, 0]]]);
});

test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])('no card overlaps another, even around a node with many neighbors, with the shape %i', (shape) => {
    const pairs: [number, number][] = [];
    for (let i = 1; i <= 60; i++) pairs.push([0, i], [i, 60 + i]);
    const sizes = cards(121);
    const { positions, box } = layoutTree(0, link(121, pairs), sizes, sizes.map((_, i) => (i ? (i > 60 ? 0 : 1) : 2)), 2, shape);
    expect(positions.size).toBe(121);
    const placed = [...positions];
    for (const [a, [ax, ay]] of placed) {
        expect(Math.abs(ax - box.x) + sizes[a].width / 2).toBeLessThanOrEqual(box.width / 2 + 0.001);
        for (const [b, [bx, by]] of placed)
            if (a < b) expect(Math.abs(ax - bx) >= (sizes[a].width + sizes[b].width) / 2 || Math.abs(ay - by) >= (sizes[a].height + sizes[b].height) / 2).toBe(true);
    }
});

test('always shows the direct neighbors', () => {
    const pairs = Array.from({ length: 300 }, (_, i): [number, number] => [0, i + 1]);
    expect(layoutTree(0, link(301, pairs), cards(301), levels, 1).positions.size).toBe(301);
});

test('the branches only grow in the asked directions, further at each step', () => {
    const neighbors = link(9, [[0, 1], [0, 2], [0, 3], [0, 4], [1, 5], [2, 6], [3, 7], [4, 8]]);
    const signs = (direction: number, axis: 0 | 1) => {
        const { positions } = layoutTree(0, neighbors, cards(9), levels, 2, direction);
        for (let i = 1; i <= 4; i++) {
            const [near, far] = [positions.get(i)![axis], positions.get(i + 4)![axis]];
            expect(Math.sign(far)).toBe(Math.sign(near));
            expect(Math.abs(far)).toBeGreaterThan(Math.abs(near));
        }
        return [...new Set([1, 2, 3, 4].map((i) => Math.sign(positions.get(i)![axis])))].sort();
    };
    expect(signs(1, 0)).toEqual([-1, 1]); // horizontal
    expect(signs(2, 1)).toEqual([-1, 1]); // vertical
    expect(signs(3, 1)).toEqual([1]); // down
    expect(signs(4, 1)).toEqual([-1]); // up
    expect(signs(5, 0)).toEqual([-1]); // left
    expect(signs(6, 0)).toEqual([1]); // right
});

test('the ends of the branches are stacked rather than in an endless row', () => {
    const pairs = Array.from({ length: 200 }, (_, i): [number, number] => [0, i + 1]);
    for (const direction of [1, 2, 3, 4, 5, 6, 7, 9]) {
        const { box, positions } = layoutTree(0, link(201, pairs), cards(201), levels, 1, direction);
        expect(positions.size).toBe(201);
        expect(box.width / box.height).toBeGreaterThan(0.8);
        expect(box.width / box.height).toBeLessThan(3.2);
    }
});

test('by level, what is more general is above, what is more precise is below, and nothing turns back', () => {
    //        0: the root, 1 above, 2 below; 3 above 1, 4 below 1, 5 below 2, 6 above 2, 7 at the same level as the root
    const { positions } = layoutTree(0, link(8, [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [0, 7]]), cards(8), [5, 6, 4, 7, 5, 3, 5, 5], 3, 7);
    expect([...positions.keys()].sort()).toEqual([0, 1, 2, 3, 5, 7]);
    const y = (index: number) => positions.get(index)![1];
    expect([3, 1, 0, 2, 5].map(y)).toEqual([3, 1, 0, 2, 5].map(y).sort((a, b) => a - b));
    expect(y(7)).toBeGreaterThan(0);
});

test('on rings, the nodes at the same distance are on the same ellipse', () => {
    const { positions } = layoutTree(0, link(10, [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [3, 7], [3, 8], [3, 9]]), cards(10), levels, 2, 8);
    const radius = (index: number) => { const [x, y] = positions.get(index)!; return Math.hypot(x / 1.8, y); };
    for (const index of [2, 3]) expect(radius(index)).toBeCloseTo(radius(1));
    for (const index of [5, 6, 7, 8, 9]) expect(radius(index)).toBeCloseTo(radius(4));
    expect(radius(4)).toBeGreaterThan(radius(1));
});

test('in a list, each node is under the one before it, and further to the right than the node it hangs from', () => {
    const sizes = Array(5).fill({ width: 200, height: 20 });
    const { positions } = layoutTree(0, link(5, [[0, 1], [1, 2], [2, 3], [1, 4]]), sizes, levels, 3, 9);
    const at = [0, 1, 2, 3, 4].map((index) => positions.get(index)!);
    for (let i = 1; i < 5; i++) expect(at[i][1]).toBeGreaterThan(at[i - 1][1]);
    for (const [parent, child] of [[0, 1], [1, 2], [2, 3], [1, 4]]) expect(at[child][0]).toBeGreaterThan(at[parent][0]);
});
