import { expect, test } from 'vitest';
import { findCommunities } from './communities';
import { GroupLayout } from './groupLayout';

// Two triangles joined by one link, then a node alone.
const ends = [0, 1, 1, 2, 2, 0, 3, 4, 4, 5, 5, 3, 2, 3];
const levels = [1, 5, 1, 1, 1, 7, 1];
const sizes = levels.map((_, i) => ({ width: 100 + 20 * i, height: 20 }));

function overlaps(shown: number[], positions: Float32Array) {
    return shown.some((a) => shown.some((b) => a < b &&
        Math.abs(positions[3 * a] - positions[3 * b]) < (sizes[a].width + sizes[b].width) / 2 &&
        Math.abs(positions[3 * a + 1] - positions[3 * b + 1]) < (sizes[a].height + sizes[b].height) / 2));
}

test('groups the nodes that are linked together', () => {
    expect(findCommunities(7, ends).map((group) => group.sort())).toEqual([[0, 1, 2], [3, 4, 5], [6]]);
    expect(findCommunities(3, [])).toEqual([[0], [1], [2]]);
});

test('lays out every group without overlap, named after its highest node', () => {
    const layout = new GroupLayout(7, ends, levels, { maxMembers: 30, maxDepth: 4 });
    const positions = new Float32Array(21).fill(NaN);
    layout.overview(sizes, positions);
    expect(layout.groups.map((group) => group.hub)).toContain(5);
    expect(overlaps([0, 1, 2, 3, 4, 5, 6], positions)).toBe(false);
    for (const i of levels.keys()) expect(Number.isFinite(positions[3 * i] + positions[3 * i + 1])).toBe(true);
});

test('focuses on a node: it stays in place, with its neighborhood around it', () => {
    const layout = new GroupLayout(7, ends, levels, { maxMembers: 30, maxDepth: 4 });
    const positions = new Float32Array(21);
    layout.overview(sizes, positions);
    const before = positions.slice(6, 8);
    const { shown } = layout.focus(2, sizes, positions);
    expect(positions.slice(6, 8)).toEqual(before);
    expect([...shown].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(overlaps([...shown], positions)).toBe(false);
});

test('shows fewer levels of neighbors when they do not fit, but always the direct ones', () => {
    const layout = new GroupLayout(7, ends, levels, { maxMembers: 30, maxDepth: 4 });
    const positions = new Float32Array(21);
    layout.overview(sizes, positions);
    expect([...layout.focus(0, sizes, positions, () => false).shown].sort()).toEqual([0, 1, 2]);
});
