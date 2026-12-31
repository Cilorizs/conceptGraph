import type { Box, Size } from './groupLayout';

/** The branches spread further sideways, like a screen and like the cards. */
const STRETCH = 1.8;
const RING_GAP = 70;
const STEP = 6;
const MARGIN_X = 24;
const MARGIN_Y = 14;
/** Beyond the direct neighbors, which are always shown. */
const MAX_NODES = 200;

export type TreeLayout = {
    /** Every node of the tree, with the one it hangs from (-1 for the root). */
    parents: Map<number, number>;
    positions: Map<number, [number, number]>;
    box: Box; // relative to the root
};

/**
 * Lays out the neighborhood of a node as a tree growing in every direction from it.
 * Each branch gets a share of the circle that depends on its number of leaves, and each card
 * moves away from the root until it overlaps nothing.
 */
export function layoutTree(root: number, neighbors: number[][], sizes: Size[], maxDepth: number): TreeLayout {
    const parents = new Map([[root, -1]]);
    const children = new Map<number, number[]>([[root, []]]);
    const rows = [[root]];
    for (let depth = 1; depth <= maxDepth; depth++) {
        const row: number[] = [];
        for (const parent of rows[depth - 1])
            for (const index of neighbors[parent]) {
                if (parents.has(index) || (depth > 1 && parents.size >= MAX_NODES)) continue;
                parents.set(index, parent);
                children.set(index, []);
                children.get(parent)!.push(index);
                row.push(index);
            }
        if (!row.length) break;
        rows.push(row);
    }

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

    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const [index, [x, y]] of positions) {
        const { width, height } = sizes[index];
        left = Math.min(left, x - width / 2);
        right = Math.max(right, x + width / 2);
        top = Math.min(top, y - height / 2);
        bottom = Math.max(bottom, y + height / 2);
    }
    return { parents, positions, box: { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top } };
}
