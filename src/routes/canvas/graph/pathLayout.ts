import type { Box, Size } from './groupLayout';

/** Between two columns, or two rows: the height of the view is smaller than its width. */
const COLUMN_GAP = 75, ROW_GAP = 50;
const CARD_GAP = 22;
/** How many times the nodes are sorted again, from left to right then back. */
const SWEEPS = 8;

/** For each value of the setting: to the right, to the left, down, up. */
const DIRECTIONS = [{ isFlat: true, sign: 1 }, { isFlat: true, sign: -1 }, { isFlat: false, sign: 1 }, { isFlat: false, sign: -1 }];

/**
 * Places the nodes in columns, each one close to those it is linked to, for the links to cross as little as possible.
 * The columns follow each other in the given direction: they are rows when it is vertical.
 */
export function layoutColumns(columns: Map<number, number>, isLinked: (a: number, b: number) => boolean, neighbors: number[][], sizes: Size[], direction = 0) {
    const { isFlat, sign } = DIRECTIONS[direction];
    const gap = isFlat ? COLUMN_GAP : ROW_GAP;
    /** Size of a card along the direction, and across it. */
    const lengthOf = (index: number) => (isFlat ? sizes[index].width : sizes[index].height);
    const breadthOf = (index: number) => (isFlat ? sizes[index].height : sizes[index].width);
    const byColumn = Map.groupBy(columns.keys(), (index) => columns.get(index)!);
    const ordered = [...byColumn].sort(([a], [b]) => a - b).map(([, nodes]) => nodes);
    const linked = new Map([...columns.keys()].map((index) => [index, neighbors[index].filter((other) => columns.has(other) && isLinked(index, other))]));
    const across = new Map<number, number>();
    const stack = (nodes: number[]) => {
        let top = -nodes.reduce((sum, index) => sum + breadthOf(index) + CARD_GAP, -CARD_GAP) / 2;
        for (const index of nodes) {
            across.set(index, top + breadthOf(index) / 2);
            top += breadthOf(index) + CARD_GAP;
        }
    };
    ordered.forEach(stack);
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
        for (const nodes of sweep % 2 ? [...ordered].reverse() : ordered) {
            const wanted = new Map(nodes.map((index) => {
                const others = linked.get(index)!;
                return [index, others.length ? others.reduce((sum, other) => sum + across.get(other)!, 0) / others.length : across.get(index)!];
            }));
            nodes.sort((a, b) => wanted.get(a)! - wanted.get(b)!);
            stack(nodes);
        }
    }

    const positions = new Map<number, [number, number]>();
    let start = 0, breadth = 1;
    for (const nodes of ordered) {
        const length = Math.max(...nodes.map(lengthOf));
        for (const index of nodes) {
            const along = sign * (start + length / 2), middle = across.get(index)!;
            positions.set(index, isFlat ? [along, middle] : [middle, along]);
            breadth = Math.max(breadth, 2 * Math.abs(middle) + breadthOf(index));
        }
        start += length + gap;
    }
    const length = Math.max(1, start - gap), middle = (sign * length) / 2;
    const box: Box = isFlat ? { x: middle, y: 0, width: length, height: breadth } : { x: 0, y: middle, width: breadth, height: length };
    return { positions, box };
}
