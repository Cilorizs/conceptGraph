import { buildAdjacency, findCommunities } from './communities';

export type Size = { width: number; height: number };
export type Box = { x: number; y: number; width: number; height: number }; // x, y: center
export type Group = Box & { hub: number; members: number[] };

const COLUMN_GAP = 70;
const ROW_GAP = 8;
const GROUP_PADDING = 40;
const GROUP_GAP = 40;
/** Leaves room for a title when all the groups are on screen. */
const MIN_GROUP_WIDTH = 1500;
const MIN_GROUP_HEIGHT = 420;
const GROUP_RESOLUTION = 8;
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
    readonly groups: Group[];
    readonly groupOf: Int32Array;
    private neighbors: number[][];

    constructor(count: number, private ends: ArrayLike<number>, levels: number[]) {
        this.neighbors = buildAdjacency(count, ends);
        const communities = findCommunities(count, ends, GROUP_RESOLUTION);
        const alone = communities.filter((members) => members.length === 1).flat();
        const groups = communities.filter((members) => members.length > 1);
        if (alone.length) groups.push(alone);
        // The most general node gives its name to the group.
        const importance = (index: number) => levels[index] * 1000 + this.neighbors[index].length;
        this.groups = groups.map((members) => ({
            members, x: 0, y: 0, width: 0, height: 0,
            hub: members.reduce((best, index) => (importance(index) > importance(best) ? index : best))
        }));
        this.groupOf = new Int32Array(count);
        this.groups.forEach((group, g) => group.members.forEach((index) => (this.groupOf[index] = g)));
    }

    isLinked(index: number) { return this.neighbors[index].length > 0; }

    /** Writes the position of every node, group by group, as x, y, z triplets. */
    overview(sizes: Size[], positions: Float32Array) {
        const local = new Float32Array(positions.length / 3 * 2);
        this.groups.forEach((group, g) => this.layoutGroup(group, g, sizes, local));
        this.packGroups();
        for (const group of this.groups)
            for (const index of group.members) {
                positions[3 * index] = group.x + local[2 * index];
                positions[3 * index + 1] = group.y + local[2 * index + 1];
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

    private layoutGroup(group: Group, g: number, sizes: Size[], local: Float32Array) {
        const waiting = new Set(group.members);
        let left = Infinity, right = -Infinity, offset = 0;
        const roots = [group.hub, ...group.members];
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

    /** Puts each group at the closest free place to the groups it is linked to. */
    private packGroups() {
        const links = this.groups.map(() => new Map<number, number>());
        for (let i = 0; i < this.ends.length; i += 2) {
            const a = this.groupOf[this.ends[i]], b = this.groupOf[this.ends[i + 1]];
            if (a === b) continue;
            links[a].set(b, (links[a].get(b) ?? 0) + 1);
            links[b].set(a, (links[b].get(a) ?? 0) + 1);
        }
        const placed: number[] = [];
        const waiting = new Set(this.groups.keys());
        const free = (group: Group, x: number, y: number) => placed.every((p) => {
            const other = this.groups[p];
            return Math.abs(other.x - x) >= (other.width + group.width) / 2 + GROUP_GAP ||
                Math.abs(other.y - y) >= (other.height + group.height) / 2 + GROUP_GAP;
        });
        while (waiting.size) {
            // Next: the group most linked to what is already placed, then the largest.
            let next = -1, bestScore = -1;
            for (const g of waiting) {
                let linked = 0;
                for (const [other, weight] of links[g]) if (!waiting.has(other)) linked += weight;
                const score = linked * 1e4 + this.groups[g].members.length;
                if (score > bestScore) [next, bestScore] = [g, score];
            }
            waiting.delete(next);
            const group = this.groups[next];
            let x = 0, y = 0, weight = 0;
            for (const [other, w] of links[next]) {
                if (waiting.has(other)) continue;
                x += this.groups[other].x * w;
                y += this.groups[other].y * w;
                weight += w;
            }
            if (weight) [x, y] = [x / weight, y / weight];
            // Spiral, wider than high like a screen.
            for (let step = 0; ; step++) {
                const radius = 25 * Math.sqrt(step), angle = step * 2.399963;
                const px = x + radius * Math.cos(angle) * 2.2, py = y + radius * Math.sin(angle);
                if (!free(group, px, py)) continue;
                [group.x, group.y] = [px, py];
                break;
            }
            placed.push(next);
        }
    }
}
