import type { Box, Size } from './groupLayout';

const COLUMN_GAP = 75;
const CARD_GAP = 22;
/** How many times the nodes are sorted again, from left to right then back. */
const SWEEPS = 8;

/** Places the nodes in columns, each one close to those it is linked to, for the links to cross as little as possible. */
export function layoutColumns(columns: Map<number, number>, isLinked: (a: number, b: number) => boolean, neighbors: number[][], sizes: Size[]) {
    const byColumn = Map.groupBy(columns.keys(), (index) => columns.get(index)!);
    const ordered = [...byColumn].sort(([a], [b]) => a - b).map(([, nodes]) => nodes);
    const linked = new Map([...columns.keys()].map((index) => [index, neighbors[index].filter((other) => columns.has(other) && isLinked(index, other))]));
    const y = new Map<number, number>();
    const stack = (nodes: number[]) => {
        let top = -nodes.reduce((sum, index) => sum + sizes[index].height + CARD_GAP, -CARD_GAP) / 2;
        for (const index of nodes) {
            y.set(index, top + sizes[index].height / 2);
            top += sizes[index].height + CARD_GAP;
        }
    };
    ordered.forEach(stack);
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
        for (const nodes of sweep % 2 ? [...ordered].reverse() : ordered) {
            const wanted = new Map(nodes.map((index) => {
                const others = linked.get(index)!;
                return [index, others.length ? others.reduce((sum, other) => sum + y.get(other)!, 0) / others.length : y.get(index)!];
            }));
            nodes.sort((a, b) => wanted.get(a)! - wanted.get(b)!);
            stack(nodes);
        }
    }

    const positions = new Map<number, [number, number]>();
    let left = 0, height = 0;
    for (const nodes of ordered) {
        const width = Math.max(...nodes.map((index) => sizes[index].width));
        for (const index of nodes) {
            positions.set(index, [left + width / 2, y.get(index)!]);
            height = Math.max(height, 2 * Math.abs(y.get(index)!) + sizes[index].height);
        }
        left += width + COLUMN_GAP;
    }
    const width = Math.max(1, left - COLUMN_GAP);
    const box: Box = { x: width / 2, y: 0, width, height: Math.max(1, height) };
    return { positions, box };
}
