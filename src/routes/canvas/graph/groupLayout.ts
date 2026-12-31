import { buildAdjacency } from './communities';
import { buildGroupTree, type GroupNode, type GroupOptions } from './groupTree';
import { packBoxes, widenBoxes } from './packBoxes';

export type Size = { width: number; height: number };
export type Box = { x: number; y: number; width: number; height: number }; // x, y: center
export type Group = Box & {
    /** Node that gives its name to the group, or -1. */
    hub: number;
    members: number[];
    parent: Group | null;
    /** The subgroups, placed under the title, or nothing: the group then shows its nodes. */
    children: Group[];
    /** 0 for the groups that are in no other. */
    depth: number;
    /** Height kept free for the title, above the subgroups. */
    header: number;
};

const COLUMN_GAP = 70;
const ROW_GAP = 8;
const GROUP_PADDING = 40;
const GROUP_GAP = 40;
/** Leaves room for a title when all the groups are on screen. */
const MIN_GROUP_WIDTH = 1500;
const MIN_GROUP_HEIGHT = 420;
/** Share of the height of a group taken by its title. */
const HEADER_SHARE = 0.13;
const MIN_HEADER = 380;
/** How many nodes a focused view shows at most, beyond the direct neighbors. */
const MAX_FOCUSED = 45;

type Tree = { index: number; children: Tree[]; span: number };

/**
 * Lays out a tree like a mind map: the root in the middle, its branches on both sides,
 * one column per depth. The cards of a column never overlap. Returns the bounds.
 */
function layoutMindMap(root: Tree, sizes: Size[], place: (index: number, x: number, y: number) => void) {
    const measure = (tree: Tree): number => {
        const children = tree.children.reduce((sum, child) => sum + measure(child), 0) + ROW_GAP * Math.max(0, tree.children.length - 1);
        return (tree.span = Math.max(sizes[tree.index].height, children));
    };
    measure(root);

    const sides: Tree[][] = [[], []];
    const spans = [0, 0];
    for (const branch of [...root.children].sort((a, b) => b.span - a.span)) {
        const side = spans[1] <= spans[0] ? 1 : 0;
        sides[side].push(branch);
        spans[side] += branch.span + ROW_GAP;
    }

    const half = sizes[root.index].width / 2;
    let left = -half, right = half, top = -sizes[root.index].height / 2, bottom = -top;
    place(root.index, 0, 0);
    sides.forEach((branches, side) => {
        const direction = side ? 1 : -1;
        let column = branches.map((tree) => tree), edge = half;
        // Vertical position of the top of each subtree.
        const tops = new Map<Tree, number>();
        const stack = (trees: Tree[], center: number) => {
            const span = trees.reduce((sum, tree) => sum + tree.span, 0) + ROW_GAP * (trees.length - 1);
            let y = center - span / 2;
            for (const tree of trees) {
                tops.set(tree, y);
                y += tree.span + ROW_GAP;
            }
        };
        stack(column, 0);
        while (column.length) {
            const inner = edge + COLUMN_GAP;
            const next: Tree[] = [];
            for (const tree of column) {
                const { width, height } = sizes[tree.index];
                const y = tops.get(tree)! + tree.span / 2;
                place(tree.index, direction * (inner + width / 2), y);
                edge = Math.max(edge, inner + width);
                top = Math.min(top, y - height / 2);
                bottom = Math.max(bottom, y + height / 2);
                stack(tree.children, y);
                next.push(...tree.children);
            }
            column = next;
        }
        if (side) right = edge;
        else left = -edge;
    });
    return { left, right, top, bottom };
}

/** Breadth-first tree: every node hangs from the closest one to the root. */
function buildTree(root: number, neighbors: number[][], accept: (index: number, depth: number) => boolean) {
    const tree: Tree = { index: root, children: [], span: 0 };
    const seen = new Set([root]);
    let depth = 0;
    for (let row = [tree]; row.length; ) {
        depth++;
        const next: Tree[] = [];
        for (const parent of row)
            for (const index of neighbors[parent.index]) {
                if (seen.has(index) || !accept(index, depth)) continue;
                seen.add(index);
                const child: Tree = { index, children: [], span: 0 };
                parent.children.push(child);
                next.push(child);
            }
        row = next;
    }
    return { tree, seen };
}

export class GroupLayout {
    /** Every group, each before its subgroups. */
    readonly groups: Group[] = [];
    /** The smallest group around each node, as an index in `groups`. */
    readonly groupOf: Int32Array;
    private roots: Group[];
    private importance: (index: number) => number;
    private neighbors: number[][];

    constructor(count: number, private ends: ArrayLike<number>, levels: number[], options: GroupOptions) {
        this.neighbors = buildAdjacency(count, ends);
        this.groupOf = new Int32Array(count);
        const add = ({ hub, members, children }: GroupNode, parent: Group | null): Group => {
            const group: Group = { hub, members, parent, children: [], depth: parent ? parent.depth + 1 : 0, header: 0, x: 0, y: 0, width: 0, height: 0 };
            // The subgroups come after, and replace it.
            for (const index of members) this.groupOf[index] = this.groups.length;
            this.groups.push(group);
            group.children = children.map((child) => add(child, group));
            return group;
        };
        this.importance = (index) => levels[index] * 1000 + this.neighbors[index].length;
        this.roots = buildGroupTree(levels, ends, options).map((root) => add(root, null));
    }

    /** Writes the position of every node, group by group, as x, y, z triplets. */
    overview(sizes: Size[], positions: Float32Array) {
        const local = new Float32Array(positions.length / 3 * 2);
        // From the smallest groups to those that contain them, then each one where its parent is.
        for (const group of [...this.groups].reverse()) {
            if (group.children.length) this.layoutChildren(group);
            else this.layoutNodes(group, sizes, local);
        }
        packBoxes(this.roots, this.linksBetween(this.roots), GROUP_GAP * 2);
        for (const group of this.groups) {
            for (const child of group.children) {
                child.x += group.x;
                child.y += group.y;
            }
            if (group.children.length) continue;
            for (const index of group.members) {
                positions[3 * index] = group.x + local[2 * index];
                positions[3 * index + 1] = group.y + local[2 * index + 1];
            }
        }
    }

    /**
     * Places a node in the middle of its neighborhood, around its current position.
     * Shows as many levels of neighbors as `fits` accepts, and at least the direct ones.
     * Returns the nodes shown and their bounds.
     */
    focus(index: number, sizes: Size[], positions: Float32Array, fits: (box: Box) => boolean = () => true): { shown: Set<number>; box: Box } {
        const depths = new Map([[index, 0]]);
        const byDepth = [1];
        for (let row = [index], depth = 1; row.length && depth < 4; depth++) {
            const next: number[] = [];
            for (const from of row) for (const to of this.neighbors[from]) {
                if (depths.has(to)) continue;
                depths.set(to, depth);
                next.push(to);
            }
            byDepth.push(byDepth[depth - 1] + next.length);
            row = next;
        }
        let maxDepth = 1;
        while (maxDepth + 1 < byDepth.length && byDepth[maxDepth + 1] <= MAX_FOCUSED) maxDepth++;

        const x = positions[3 * index], y = positions[3 * index + 1];
        for (; ; maxDepth--) {
            const focused = this.layoutNeighborhood(index, maxDepth, x, y, sizes, positions);
            if (maxDepth <= 1 || fits(focused.box)) return focused;
        }
    }

    private layoutNeighborhood(index: number, maxDepth: number, x: number, y: number, sizes: Size[], positions: Float32Array) {
        const { tree, seen } = buildTree(index, this.neighbors, (_, depth) => depth <= maxDepth);
        const bounds = layoutMindMap(tree, sizes, (i, dx, dy) => {
            positions[3 * i] = x + dx;
            positions[3 * i + 1] = y + dy;
        });
        return {
            shown: seen,
            box: {
                x: x + (bounds.left + bounds.right) / 2, y: y + (bounds.top + bounds.bottom) / 2,
                width: bounds.right - bounds.left, height: bounds.bottom - bounds.top
            }
        };
    }

    /** Places the subgroups relatively to the middle of their group. */
    private layoutChildren(group: Group) {
        const { width, height } = packBoxes(group.children, this.linksBetween(group.children), GROUP_GAP);
        widenBoxes(group.children, width, GROUP_GAP);
        group.width = width + 2 * GROUP_PADDING;
        group.header = Math.max(MIN_HEADER, ((height + 2 * GROUP_PADDING) * HEADER_SHARE) / (1 - HEADER_SHARE));
        group.height = height + 2 * GROUP_PADDING + group.header;
        for (const child of group.children) child.y += group.header / 2;
    }

    private layoutNodes(group: Group, sizes: Size[], local: Float32Array) {
        const g = this.groups.indexOf(group);
        const waiting = new Set(group.members);
        let left = Infinity, right = -Infinity, offset = 0;
        const roots = [...group.members].sort((a, b) => this.importance(b) - this.importance(a));
        for (const root of roots) {
            if (!waiting.has(root)) continue;
            const { tree, seen } = buildTree(root, this.neighbors, (i) => this.groupOf[i] === g);
            const placed: number[] = [];
            const bounds = layoutMindMap(tree, sizes, (i, x, y) => {
                local[2 * i] = x;
                local[2 * i + 1] = y;
                placed.push(i);
            });
            // Parts without a link between them are stacked.
            for (const i of placed) local[2 * i + 1] += offset - bounds.top;
            offset += bounds.bottom - bounds.top + ROW_GAP;
            left = Math.min(left, bounds.left);
            right = Math.max(right, bounds.right);
            for (const i of seen) waiting.delete(i);
        }
        const height = offset - ROW_GAP, center = (left + right) / 2;
        for (const i of group.members) {
            local[2 * i] -= center;
            local[2 * i + 1] -= height / 2;
        }
        group.width = Math.max(MIN_GROUP_WIDTH, right - left + 2 * GROUP_PADDING);
        group.height = Math.max(MIN_GROUP_HEIGHT, height + 2 * GROUP_PADDING);
    }

    /** Number of links between groups that have the same parent. */
    private linksBetween(groups: Group[]) {
        const placeOf = new Map(groups.flatMap((group, g) => group.members.map((index) => [index, g])));
        const links = groups.map(() => new Map<number, number>());
        for (let i = 0; i < this.ends.length; i += 2) {
            const a = placeOf.get(this.ends[i]), b = placeOf.get(this.ends[i + 1]);
            if (a === undefined || b === undefined || a === b) continue;
            links[a].set(b, (links[a].get(b) ?? 0) + 1);
            links[b].set(a, (links[b].get(a) ?? 0) + 1);
        }
        return links;
    }
}
