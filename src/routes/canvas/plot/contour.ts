import type { Point, Range } from './plotScript';

type Surface = (x: number, y: number) => number;

/**
 * The lines along which `f` is zero, found where its sign changes between the corners of a grid (« marching squares »).
 * Each line is the list of its points, the first one again at the end when it is closed.
 */
export function traceZeros(f: Surface, [left, right]: Range, [bottom, top]: Range, columns: number, rows: number): Point[][] {
    const xAt = (i: number) => left + ((right - left) * i) / columns, yAt = (j: number) => bottom + ((top - bottom) * j) / rows;
    const width = columns + 1, values = new Float64Array(width * (rows + 1));
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) values[j * width + i] = f(xAt(i), yAt(j));

    /** The zero on each side of a cell, by number of the side: twice that of its first corner, plus one if it is vertical. */
    const zeros = new Map<number, Point | undefined>();
    const findZero = (corner: number, isVertical: boolean) => {
        const side = 2 * corner + Number(isVertical);
        if (!zeros.has(side)) {
            const i = corner % width, j = Math.floor(corner / width);
            zeros.set(side, bisect(f, [xAt(i), yAt(j)], isVertical ? [xAt(i), yAt(j + 1)] : [xAt(i + 1), yAt(j)]));
        }
        return side;
    };

    const neighbors = new Map<number, number[]>();
    const join = (a: number, b: number) => {
        if (!zeros.get(a) || !zeros.get(b)) return;
        for (const [from, to] of [[a, b], [b, a]]) {
            const known = neighbors.get(from);
            if (known) known.push(to);
            else neighbors.set(from, [to]);
        }
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
        const a = j * width + i, b = a + 1, d = a + width, c = d + 1;
        if (Number.isNaN(values[a] + values[b] + values[c] + values[d]) && [a, b, c, d].some((corner) => Number.isNaN(values[corner]))) continue;
        const [pa, pb, pc, pd] = [values[a] > 0, values[b] > 0, values[c] > 0, values[d] > 0];
        const sides: number[] = [];
        if (pa !== pb) sides.push(findZero(a, false));
        if (pb !== pc) sides.push(findZero(b, true));
        if (pc !== pd) sides.push(findZero(d, false));
        if (pd !== pa) sides.push(findZero(a, true));
        if (sides.length === 2) join(sides[0], sides[1]);
        else if (sides.length === 4) {
            // Two lines cross the cell: its center tells which corners they go around.
            const aroundB = f((xAt(i) + xAt(i + 1)) / 2, (yAt(j) + yAt(j + 1)) / 2) > 0 === pa;
            join(sides[0], sides[aroundB ? 1 : 3]);
            join(sides[2], sides[aroundB ? 3 : 1]);
        }
    }

    const lines: Point[][] = [], seen = new Set<number>();
    const follow = (start: number) => {
        const line: Point[] = [];
        let side: number | undefined = start;
        while (side !== undefined) {
            seen.add(side);
            line.push(zeros.get(side)!);
            side = neighbors.get(side)!.find((next) => !seen.has(next));
        }
        return line;
    };
    // The open lines are followed from one of their ends. The others are closed.
    for (const [side, next] of neighbors) if (next.length === 1 && !seen.has(side)) lines.push(follow(side));
    for (const side of neighbors.keys()) if (!seen.has(side)) {
        const line = follow(side);
        lines.push([...line, line[0]]);
    }
    return lines;
}

/** The zero between two points where the signs differ. None if the function is infinite there instead. */
function bisect(f: Surface, from: Point, to: Point): Point | undefined {
    const a = f(...from), b = f(...to);
    let low = 0, high = 1;
    const at = (t: number): Point => [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])];
    for (let i = 0; i < 20; i++) {
        const middle = (low + high) / 2;
        if (f(...at(middle)) > 0 === a > 0) low = middle;
        else high = middle;
    }
    const zero = at((low + high) / 2);
    return Math.abs(f(...zero)) <= Math.max(Math.abs(a), Math.abs(b)) ? zero : undefined;
}
