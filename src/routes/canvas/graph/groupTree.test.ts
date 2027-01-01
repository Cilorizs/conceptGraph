import { expect, test } from 'vitest';
import { GroupLayout, type Group } from './groupLayout';
import { buildGroupTree, type GroupNode } from './groupTree';

// A ring of eight groups, each made of five small ones whose nodes are all linked together.
const levels: number[] = [], ends: number[] = [];
const link = (a: number, b: number) => ends.push(a, b);
for (let g = 0; g < 8; g++)
    for (let part = 0; part < 5; part++) {
        const first = levels.length;
        for (let i = 0; i < 8; i++) {
            levels.push(i ? 1 : part ? 5 : 9);
            for (let j = 0; j < i; j++) link(first + j, first + i);
        }
        // Three links with each other small group, and only one with the next group.
        for (let other = 0; other < part; other++) for (let i = 0; i < 3; i++) link(first + i, first - 8 * (part - other) + i);
        if (!part && g) link(first, first - 40);
    }
levels.push(3); // linked to nothing
const options = { maxMembers: 12, maxDepth: 6 };
const flatten = (groups: GroupNode[]): GroupNode[] => groups.flatMap((group) => [group, ...flatten(group.children)]);

test('the subgroups share the nodes of their group, under another name', () => {
    const tree = buildGroupTree(levels, ends, options);
    expect(tree.flatMap((group) => group.members).sort((a, b) => a - b)).toEqual([...levels.keys()]);
    const all = flatten(tree);
    expect(all.some((group) => group.children.length > 1)).toBe(true);
    for (const { hub, members, children } of all) {
        if (!children.length) continue;
        expect(children.flatMap((child) => child.members).sort((a, b) => a - b)).toEqual([...members].sort((a, b) => a - b));
        expect(children.map((child) => child.hub)).not.toContain(hub);
    }
    expect(tree.at(-1)).toEqual({ hub: -1, members: [levels.length - 1], children: [] });
    expect(buildGroupTree([], [], options)).toEqual([]);
});

test('a node that cannot name a group only does when there is no other', () => {
    // The most general nodes, which would name the groups.
    const canName = (index: number) => levels[index] < 5;
    const all = flatten(buildGroupTree(levels, ends, { ...options, canName }));
    expect(all.filter(({ hub }) => hub >= 0).every(({ hub }) => canName(hub))).toBe(true);
    const none = flatten(buildGroupTree(levels, ends, { ...options, canName: () => false }));
    expect(none.every(({ hub, members }) => members.length === 1 || members.includes(hub))).toBe(true);
});

test('every group is inside its parent, under the title, and overlaps no other', () => {
    const layout = new GroupLayout(levels.length, ends, levels, options);
    const positions = new Float32Array(3 * levels.length);
    const sizes = levels.map((_, i) => ({ width: 60 + 20 * (i % 7), height: i % 5 ? 20 : 50 }));
    layout.overview(sizes, positions);
    const sides = ({ x, y, width, height }: Group) => ({ left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 });
    for (const group of layout.groups) {
        const a = sides(group);
        if (group.parent) {
            const p = sides(group.parent);
            expect(a.left > p.left && a.right < p.right && a.top >= p.top + group.parent.header - 1e-6 && a.bottom < p.bottom).toBe(true);
        }
        for (const other of layout.groups) {
            if (other === group || other.parent !== group.parent) continue;
            const b = sides(other);
            expect(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top).toBe(true);
        }
    }
    levels.forEach((_, i) => {
        const group = layout.groups[layout.groupOf[i]], box = sides(group);
        expect(group.children).toEqual([]);
        const card = sides({ ...sizes[i], x: positions[3 * i], y: positions[3 * i + 1] } as Group);
        expect(card.left > box.left && card.right < box.right && card.top >= box.top + group.header - 1e-3 && card.bottom < box.bottom).toBe(true);
    });
});

test('the groups share the whole area, and their nodes fill a good part of it', () => {
    for (const scale of [1, 30]) {
        const layout = new GroupLayout(levels.length, ends, levels, options);
        const sizes = levels.map((_, i) => ({ width: scale * (60 + 20 * (i % 7)), height: scale * (i % 5 ? 20 : 50) }));
        layout.overview(sizes, new Float32Array(3 * levels.length));
        const area = (boxes: { width: number; height: number }[]) => boxes.reduce((sum, { width, height }) => sum + width * height, 0);
        const roots = layout.groups.filter(({ parent }) => !parent);
        const left = Math.min(...roots.map((g) => g.x - g.width / 2)), right = Math.max(...roots.map((g) => g.x + g.width / 2));
        const top = Math.min(...roots.map((g) => g.y - g.height / 2)), bottom = Math.max(...roots.map((g) => g.y + g.height / 2));
        const whole = (right - left) * (bottom - top);
        expect(area(roots) / whole).toBeGreaterThan(0.9);
        expect(area(sizes) / whole).toBeGreaterThan(0.15);
    }
});

test('gathers many groups into fewer, and follows the size and the depth asked', () => {
    const depthOf = (groups: GroupNode[]): number => groups.length ? 1 + Math.max(...groups.map((group) => depthOf(group.children))) : 0;
    const tree = buildGroupTree(levels, ends, options);
    // The eight groups of the ring, and the node alone.
    expect(tree.length).toBeLessThan(8);
    expect(depthOf(tree)).toBe(3);
    expect(Math.max(...flatten(tree).filter((group) => !group.children.length).map((group) => group.members.length))).toBeLessThanOrEqual(12);
    expect(depthOf(buildGroupTree(levels, ends, { ...options, maxDepth: 2 }))).toBe(2);
    expect(depthOf(buildGroupTree(levels, ends, { maxMembers: 60, maxDepth: 6 }))).toBe(2);
});
