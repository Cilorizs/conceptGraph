import { buildAdjacency } from './communities';
import type { Box, Size } from './groupLayout';

export type LevelBand = { level: number; top: number; bottom: number };

const CARD_GAP = 24;
const ROW_GAP = 30;
/** Leaves room between two levels to see the links. */
const BAND_GAP = 160;
/** The whole graph is about this many times wider than high, like a screen. */
const ASPECT = 1.8;
const SWEEPS = 12;

/**
 * Lays out the graph downwards: one band per level, the highest at the top. A band has as many rows
 * as it needs not to be far wider than the others. In a row the cards never overlap, and
 * stand as close as possible to the nodes they are linked to.
 */
export class LevelLayout {
    bands: LevelBand[] = [];
    box: Box = { x: 0, y: 0, width: 1, height: 1 };

    private neighbors: number[][];
    /** Nodes of each level, from the highest one. */
    private groups: number[][];
    /** Rows of each level, from left to right. */
    private rows: number[][][] = [];
    /** Where each node would like to be, and where it is. */
    private wanted: Float64Array;
    private x: Float64Array;
    private y: Float64Array;
    /** Added to every position. */
    private offset = { x: 0, y: 0 };

    constructor(private levels: number[], ends: ArrayLike<number>) {
        this.neighbors = buildAdjacency(levels.length, ends);
        const byLevel = Map.groupBy(levels.keys(), (index) => levels[index]);
        this.groups = [...byLevel].sort(([a], [b]) => b - a).map(([, nodes]) => nodes);
        this.wanted = new Float64Array(levels.length);
        this.x = new Float64Array(levels.length);
        this.y = new Float64Array(levels.length);
    }

    /** Chooses the place of every node, and writes it to `target`. */
    arrange(sizes: Size[], target: Float32Array) {
        const width = this.chooseWidth(sizes);
        this.startFromBranches(width);
        for (let sweep = 0; sweep < SWEEPS; sweep++) {
            // Down, then up: the nodes follow those above them, then those below.
            const order = this.groups.map((_, i) => (sweep % 2 ? this.groups.length - 1 - i : i));
            for (const i of order) {
                if (sweep) for (const index of this.groups[i]) this.wanted[index] = this.averageOfNeighbors(index);
                this.rows[i] = this.fillRows(this.groups[i], sizes, width);
                for (const row of this.rows[i]) this.spread(row, sizes);
            }
        }
        this.stack(sizes);
        this.write(sizes, target);
    }

    /**
     * Makes room for cards whose size changed. Every node keeps its row and its neighbors, and
     * the one closest to the middle of the view does not move under the eyes of the user.
     */
    respace(sizes: Size[], target: Float32Array, [middleX, middleY]: [number, number]) {
        const { x, y, offset } = this;
        const distance = (index: number) => Math.hypot(x[index] + offset.x - middleX, y[index] + offset.y - middleY);
        let fixed = 0;
        for (let i = 1; i < x.length; i++) if (distance(i) < distance(fixed)) fixed = i;
        const oldX = x[fixed], oldY = y[fixed];

        for (const row of this.rows.flat()) this.spread(row, sizes);
        this.stack(sizes);
        offset.x += oldX - x[fixed];
        offset.y += oldY - y[fixed];
        this.write(sizes, target);
    }

    private rowCount(group: number[], sizes: Size[], width: number) {
        return Math.max(1, Math.ceil(group.reduce((sum, index) => sum + sizes[index].width + CARD_GAP, 0) / width));
    }

    /** The width at which the graph has the expected proportions. */
    private chooseWidth(sizes: Size[]) {
        const heights = this.groups.map((group) => group.reduce((max, index) => Math.max(max, sizes[index].height), 0) + ROW_GAP);
        let low = 1, high = sizes.reduce((sum, size) => sum + size.width + CARD_GAP, 1);
        for (let i = 0; i < 30; i++) {
            const width = Math.sqrt(low * high);
            const height = this.groups.reduce((sum, group, j) => sum + this.rowCount(group, sizes, width) * heights[j] + BAND_GAP, 0);
            if (width < height * ASPECT) low = width;
            else high = width;
        }
        return high;
    }

    /** First places: each node hangs from its closest node above, and the branches stand side by side. */
    private startFromBranches(width: number) {
        const { levels, neighbors } = this;
        const children: number[][] = levels.map(() => []);
        const roots: number[] = [];
        for (const index of this.groups.flat()) {
            let parent = -1;
            for (const other of neighbors[index])
                if (levels[other] > levels[index] && (parent < 0 || levels[other] < levels[parent])) parent = other;
            (parent < 0 ? roots : children[parent]).push(index);
        }
        const leaves = new Map<number, number>();
        for (const index of this.groups.flat().reverse())
            leaves.set(index, Math.max(1, children[index].reduce((sum, child) => sum + leaves.get(child)!, 0)));
        const total = roots.reduce((sum, index) => sum + leaves.get(index)!, 0);
        const starts = new Map<number, number>();
        const place = (nodes: number[], start: number) => {
            for (const index of nodes) {
                starts.set(index, start);
                start += leaves.get(index)!;
            }
        };
        place(roots, 0);
        for (const index of this.groups.flat()) {
            place(children[index], starts.get(index)!);
            this.wanted[index] = this.x[index] = ((starts.get(index)! + leaves.get(index)! / 2) / total - 0.5) * width;
        }
    }

    private averageOfNeighbors(index: number) {
        const linked = this.neighbors[index];
        return linked.length ? linked.reduce((sum, other) => sum + this.x[other], 0) / linked.length : this.x[index];
    }

    /** Deals the nodes from left to right, each to the row that is the least filled. */
    private fillRows(group: number[], sizes: Size[], width: number) {
        const rows: number[][] = Array.from({ length: this.rowCount(group, sizes, width) }, () => []);
        const filled = rows.map(() => 0);
        for (const index of [...group].sort((a, b) => this.wanted[a] - this.wanted[b])) {
            const row = filled.indexOf(Math.min(...filled));
            rows[row].push(index);
            filled[row] += sizes[index].width + CARD_GAP;
        }
        return rows;
    }

    /** Moves the cards of a row as little as possible from where they want to be, without overlap. */
    private spread(row: number[], sizes: Size[]) {
        // Without the room taken by the previous cards, the positions only have to be increasing.
        const blocks: { sum: number; count: number }[] = [];
        const offsets: number[] = [];
        row.forEach((index, i) => {
            const previous = row[i - 1];
            offsets.push(i ? offsets[i - 1] + (sizes[previous].width + sizes[index].width) / 2 + CARD_GAP : 0);
            let block = { sum: this.wanted[index] - offsets[i], count: 1 };
            for (let last = blocks.at(-1); last && last.sum / last.count >= block.sum / block.count; last = blocks.at(-1)) {
                block = { sum: last.sum + block.sum, count: last.count + block.count };
                blocks.pop();
            }
            blocks.push(block);
        });
        let i = 0;
        for (const { sum, count } of blocks)
            for (const end = i + count; i < end; i++) this.x[row[i]] = sum / count + offsets[i];
    }

    /** Puts the rows under each other. */
    private stack(sizes: Size[]) {
        let y = 0;
        for (const rows of this.rows) {
            for (const row of rows) {
                const height = this.heightOf(row, sizes);
                for (const index of row) this.y[index] = y + height / 2;
                y += height + ROW_GAP;
            }
            y += BAND_GAP - ROW_GAP;
        }
    }

    private heightOf(row: number[], sizes: Size[]) { return row.reduce((max, index) => Math.max(max, sizes[index].height), 0); }

    private write(sizes: Size[], target: Float32Array) {
        const { offset } = this;
        let left = Infinity, right = -Infinity;
        this.x.forEach((x, index) => {
            target[3 * index] = x + offset.x;
            target[3 * index + 1] = this.y[index] + offset.y;
            left = Math.min(left, x + offset.x - sizes[index].width / 2);
            right = Math.max(right, x + offset.x + sizes[index].width / 2);
        });
        this.bands = this.rows.map((rows) => {
            const first = rows[0], last = rows.at(-1)!;
            return {
                level: this.levels[first[0]],
                top: this.y[first[0]] + offset.y - this.heightOf(first, sizes) / 2,
                bottom: this.y[last[0]] + offset.y + this.heightOf(last, sizes) / 2
            };
        });
        if (!this.bands.length) return;
        const { top } = this.bands[0], { bottom } = this.bands.at(-1)!;
        this.box = { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
    }
}
