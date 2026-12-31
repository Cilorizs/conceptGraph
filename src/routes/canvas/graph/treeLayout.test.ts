import { expect, test } from 'vitest';
import { layoutTree } from './treeLayout';

const link = (count: number, pairs: [number, number][]) => {
    const neighbors: number[][] = Array.from({ length: count }, () => []);
    for (const [a, b] of pairs) { neighbors[a].push(b); neighbors[b].push(a); }
    return neighbors;
};
const cards = (count: number) => Array.from({ length: count }, (_, i) => ({ width: 60 + (i * 37) % 200, height: 20 + (i % 3) * 15 }));

test('hangs every node from the closest one to the root, up to the asked depth', () => {
    const neighbors = link(6, [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4]]); // 5 is alone
    expect([...layoutTree(0, neighbors, cards(6), 2).parents]).toEqual([[0, -1], [1, 0], [2, 0], [3, 2]]);
    expect(layoutTree(0, neighbors, cards(6), 3).parents.get(4)).toBe(3);
    expect([...layoutTree(5, neighbors, cards(6), 3).positions]).toEqual([[5, [0, 0]]]);
});

test('no card overlaps another, even around a node with many neighbors', () => {
    const pairs: [number, number][] = [];
    for (let i = 1; i <= 60; i++) pairs.push([0, i], [i, 60 + i]);
    const sizes = cards(121);
    const { positions, box } = layoutTree(0, link(121, pairs), sizes, 2);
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
    expect(layoutTree(0, link(301, pairs), cards(301), 1).positions.size).toBe(301);
});
