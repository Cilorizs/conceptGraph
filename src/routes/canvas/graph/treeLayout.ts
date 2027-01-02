import type { Box, Size } from './groupLayout';

/** The branches spread further sideways, like a screen and like the cards. */
const STRETCH = 1.8;
const RING_GAP = 70;
const STEP = 6;
const MARGIN_X = 24;
const MARGIN_Y = 14;
/** Beyond the direct neighbors, which are always shown. */
const MAX_NODES = 200;
/** Of a usual view: the rows are stacked until the tree looks like it. */
const ASPECT = 1.6;
const MAX_STACK = 30;
const MAX_COLUMNS = 12;
/** How much further to the right each step of a list is. */
const INDENT = 45;

/** A way for the branches to grow: along x or y, toward the positive or the negative side. */
type Side = { axis: 'x' | 'y'; sign: 1 | -1 };
const DOWN: Side = { axis: 'y', sign: 1 }, UP: Side = { axis: 'y', sign: -1 }, LEFT: Side = { axis: 'x', sign: -1 }, RIGHT: Side = { axis: 'x', sign: 1 };
/** For each value of the setting. `levels`: what is more general than the root is above it, and the rest below. */
const TREE_SHAPES: readonly ('star' | 'levels' | 'rings' | 'list' | readonly Side[])[] =
    ['star', [RIGHT, LEFT], [DOWN, UP], [DOWN], [UP], [LEFT], [RIGHT], 'levels', 'rings', 'list'];

export type TreeLayout = {
    /** Every node of the tree, with the one it hangs from (-1 for the root). */
    parents: Map<number, number>;
    positions: Map<number, [number, number]>;
    box: Box; // relative to the root
};

type Positions = TreeLayout['positions'];
type Children = Map<number, number[]>;

/** Lays out the neighborhood of a node as a tree growing from it. `shape` is the value of the setting. */
export function layoutTree(root: number, neighbors: number[][], sizes: Size[], levels: number[], maxDepth: number, shape = 0): TreeLayout {
    const kind = TREE_SHAPES[shape];
    /** With `levels`, the branches never turn back: only what is more general above, and more precise below. */
    const above = new Set<number>();
    const isAllowed = (parent: number, index: number) => kind !== 'levels' || parent === root ||
        (above.has(parent) ? levels[index] > levels[parent] : levels[index] < levels[parent]);
    const parents = new Map([[root, -1]]);
    const children = new Map<number, number[]>([[root, []]]);
    const rows = [[root]];
    for (let depth = 1; depth <= maxDepth; depth++) {
        const row: number[] = [];
        for (const parent of rows[depth - 1])
            for (const index of neighbors[parent]) {
                if (parents.has(index) || (depth > 1 && parents.size >= MAX_NODES) || !isAllowed(parent, index)) continue;
                if (parent === root ? levels[index] > levels[root] : above.has(parent)) above.add(index);
                parents.set(index, parent);
                children.set(index, []);
                children.get(parent)!.push(index);
                row.push(index);
            }
        if (!row.length) break;
        rows.push(row);
    }

    const placeRows = (sides: readonly Side[], sideOf?: (index: number) => number) =>
        findBest(MAX_STACK, sizes, (stack) => placeInRows(rows, children, sizes, sides, stack, sideOf));
    const positions = kind === 'star' ? placeInStar(rows, children, sizes)
        : kind === 'rings' ? placeInRings(rows, children, sizes)
        : kind === 'list' ? findBest(MAX_COLUMNS, sizes, (columns) => placeInList(root, children, sizes, columns))
        : kind === 'levels' ? placeRows([UP, DOWN], (index) => (above.has(index) ? 0 : 1))
        : placeRows(kind);

    return { parents, positions, box: boxAround(positions, sizes) };
}

function boxAround(positions: Positions, sizes: Size[]): Box {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const [index, [x, y]] of positions) {
        const { width, height } = sizes[index];
        left = Math.min(left, x - width / 2);
        right = Math.max(right, x + width / 2);
        top = Math.min(top, y - height / 2);
        bottom = Math.max(bottom, y + height / 2);
    }
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

/**
 * Each branch gets a share of the circle that depends on its number of leaves, and each card
 * moves away from the root until it overlaps nothing.
 */
function placeInStar(rows: number[][], children: Children, sizes: Size[]): Positions {
    const [root] = rows[0];
    const leaves = new Map<number, number>();
    for (const index of rows.flat().reverse())
        leaves.set(index, Math.max(1, children.get(index)!.reduce((sum, child) => sum + leaves.get(child)!, 0)));

    const positions = new Map<number, [number, number]>([[root, [0, 0]]]);
    const angles = new Map([[root, { angle: 0, span: 2 * Math.PI }]]);
    const distances = new Map([[root, 0]]);
    const placed = [root];
    const isFree = (index: number, x: number, y: number) => placed.every((other) => {
        const [ox, oy] = positions.get(other)!;
        return Math.abs(ox - x) >= (sizes[other].width + sizes[index].width) / 2 + MARGIN_X ||
            Math.abs(oy - y) >= (sizes[other].height + sizes[index].height) / 2 + MARGIN_Y;
    });

    for (const parent of rows.flat()) {
        const branches = children.get(parent)!;
        if (!branches.length) continue;
        const { angle, span } = angles.get(parent)!;
        const share = (index: number) => (span * leaves.get(index)!) / leaves.get(parent)!;
        // The first branch of the root goes straight to the right.
        let start = parent === root ? -share(branches[0]) / 2 : angle - span / 2;
        for (const index of branches) {
            const size = share(index), direction = start + size / 2;
            start += size;
            // A branch never comes back toward the root.
            angles.set(index, { angle: direction, span: Math.min(size, 0.8 * Math.PI) });
            let distance = distances.get(parent)! + RING_GAP;
            const at = (): [number, number] => [distance * STRETCH * Math.cos(direction), distance * Math.sin(direction)];
            while (!isFree(index, ...at())) distance += STEP;
            distances.set(index, distance);
            positions.set(index, at());
            placed.push(index);
        }
    }
    return positions;
}

/** Tries the values from 1 to `max`, and keeps the one with which the tree is seen as large as possible. */
function findBest(max: number, sizes: Size[], place: (value: number) => Positions): Positions {
    let best: Positions = new Map(), bestScale = 0;
    for (let value = 1; value <= max; value++) {
        const positions = place(value), box = boxAround(positions, sizes);
        const scale = Math.min(ASPECT / box.width, 1 / box.height);
        if (scale > bestScale) [best, bestScale] = [positions, scale];
    }
    return best;
}

/**
 * The nodes at the same distance from the root are aligned, and each one is in the middle of its own branches.
 * Those without any branch stand behind each other, by groups of `stack`. `sideOf` chooses the side of each branch
 * of the root. Otherwise, they are shared between the sides, each one going to the emptiest.
 */
function placeInRows(rows: number[][], children: Children, sizes: Size[], sides: readonly Side[], stack: number, sideOf?: (index: number) => number): Positions {
    const [root] = rows[0];
    const isFlat = sides[0].axis === 'x';
    const length = (index: number) => (isFlat ? sizes[index].width : sizes[index].height);
    const breadth = (index: number) => (isFlat ? sizes[index].height + MARGIN_Y : sizes[index].width + MARGIN_X);

    /** Room taken across the direction by each node with all its branches. */
    const rooms = new Map<number, number>();
    const roomOf = (group: number[]) => Math.max(...group.map((index) => rooms.get(index)!));
    const sumRooms = (groups: number[][]) => groups.reduce((sum, group) => sum + roomOf(group), 0);
    const group = (nodes: number[]) => {
        const groups: number[][] = [];
        let last: number[] = [];
        for (const index of nodes) {
            if (children.get(index)!.length) groups.push([index]);
            else if (last.length && last.length < stack) last.push(index);
            else groups.push(last = [index]);
        }
        return groups;
    };
    const branches = new Map<number, number[][]>();
    for (const index of rows.flat().reverse()) {
        branches.set(index, group(children.get(index)!));
        rooms.set(index, Math.max(breadth(index), sumRooms(branches.get(index)!)));
    }

    const positions: Positions = new Map([[root, [0, 0]]]);
    const shared = sides.map((_, i) => (sideOf ? group(children.get(root)!.filter((index) => sideOf(index) === i)) : []));
    if (!sideOf) for (const branch of branches.get(root)!) {
        const taken = shared.map(sumRooms);
        shared[taken.indexOf(Math.min(...taken))].push(branch);
    }
    sides.forEach(({ sign }, i) => {
        const branchesOf = (index: number) => (index === root ? shared[i] : branches.get(index)!);
        let start = length(root) / 2 + RING_GAP, parents = [root];
        for (;;) {
            const row = parents.flatMap(branchesOf);
            if (!row.length) break;
            const step = Math.max(...row.flat().map(length)) + (isFlat ? MARGIN_X : MARGIN_Y);
            for (const parent of parents) {
                let across = positions.get(parent)![isFlat ? 1 : 0] - sumRooms(branchesOf(parent)) / 2;
                for (const branch of branchesOf(parent)) {
                    const middle = across + roomOf(branch) / 2;
                    branch.forEach((index, line) => {
                        const along = sign * (start + line * step + length(index) / 2);
                        positions.set(index, isFlat ? [along, middle] : [middle, along]);
                    });
                    across += roomOf(branch);
                }
            }
            // The stacks may go further than that: what follows has its own room beside them.
            start += step + RING_GAP;
            parents = row.flat();
        }
    });
    return positions;
}

/** The nodes at the same distance from the root are on the same ring, large enough for all of them. */
function placeInRings(rows: number[][], children: Children, sizes: Size[]): Positions {
    const [root] = rows[0];
    // A share of the circle is smaller on a small ring: the nodes close to the root ask for more.
    const weights = new Map<number, number>();
    const sumWeights = (nodes: number[]) => nodes.reduce((sum, index) => sum + weights.get(index)!, 0);
    for (let depth = rows.length - 1; depth >= 0; depth--)
        for (const index of rows[depth]) weights.set(index, Math.max((rows.length - 1) / Math.max(1, depth), sumWeights(children.get(index)!)));

    const angles = new Map([[root, { angle: 0, span: 2 * Math.PI }]]);
    for (const parent of rows.flat()) {
        const branches = children.get(parent)!, total = sumWeights(branches);
        const { angle, span } = angles.get(parent)!;
        const share = (index: number) => (span * weights.get(index)!) / total;
        // The first branch of the root goes straight to the right.
        let start = parent === root && branches.length ? -share(branches[0]) / 2 : angle - span / 2;
        for (const index of branches) {
            // A branch never comes back toward the root.
            angles.set(index, { angle: start + share(index) / 2, span: Math.min(share(index), 0.8 * Math.PI) });
            start += share(index);
        }
    }

    const positions: Positions = new Map([[root, [0, 0]]]);
    let radius = 0, previous = rows[0];
    for (const row of rows.slice(1)) {
        const overlaps = (a: number, [ax, ay]: [number, number], b: number, [bx, by]: [number, number]) =>
            Math.abs(ax - bx) < (sizes[a].width + sizes[b].width) / 2 + MARGIN_X && Math.abs(ay - by) < (sizes[a].height + sizes[b].height) / 2 + MARGIN_Y;
        for (radius += RING_GAP; ; radius = radius * 1.02 + STEP) {
            const places = row.map((index): [number, number] => {
                const { angle } = angles.get(index)!;
                return [radius * STRETCH * Math.cos(angle), radius * Math.sin(angle)];
            });
            const isFree = row.every((index, i) => previous.every((other) => !overlaps(index, places[i], other, positions.get(other)!))
                && places.every((place, j) => j <= i || !overlaps(index, places[i], row[j], place)));
            if (!isFree) continue;
            row.forEach((index, i) => positions.set(index, places[i]));
            break;
        }
        previous = row;
    }
    return positions;
}

/** One node under the other, each one further to the right than the node it hangs from. The branches of the root are dealt in columns. */
function placeInList(root: number, children: Children, sizes: Size[], columns: number): Positions {
    const list = (index: number, depth: number): [number, number][] => [[index, depth], ...children.get(index)!.flatMap((child) => list(child, depth + 1))];
    const branches = children.get(root)!.map((index) => list(index, 1));
    const heightOf = (branch: [number, number][]) => branch.reduce((sum, [index]) => sum + sizes[index].height + MARGIN_Y, 0);
    const columnHeight = branches.reduce((sum, branch) => sum + heightOf(branch), 0) / columns;

    const positions: Positions = new Map([[root, [0, 0]]]);
    const firstLeft = -sizes[root].width / 2, firstTop = sizes[root].height / 2 + 2 * MARGIN_Y;
    let left = firstLeft, top = firstTop, right = left;
    for (const branch of branches) {
        // A branch is never cut. It goes where more than half of it fits.
        if (top > firstTop && top - firstTop + heightOf(branch) / 2 > columnHeight) {
            left = right + MARGIN_X;
            top = firstTop;
        }
        for (const [index, depth] of branch) {
            const { width, height } = sizes[index], start = left + depth * INDENT;
            positions.set(index, [start + width / 2, top + height / 2]);
            right = Math.max(right, start + width);
            top += height + MARGIN_Y;
        }
        top += MARGIN_Y;
    }
    return positions;
}
