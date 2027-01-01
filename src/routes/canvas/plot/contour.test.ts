import { expect, test } from 'vitest';
import { traceZeros } from './contour';

const trace = (f: (x: number, y: number) => number) => traceZeros(f, [-3, 3], [-3, 3], 61, 61);

test('a circle is one closed line', () => {
    const lines = trace((x, y) => x * x + y * y - 4);
    expect(lines).toHaveLength(1);
    expect(lines[0][0]).toEqual(lines[0].at(-1));
    for (const [x, y] of lines[0]) expect(Math.hypot(x, y)).toBeCloseTo(2, 4);
});

test('separate lines are not joined', () => {
    expect(trace((x, y) => x * y - 1)).toHaveLength(2);
    expect(trace((x) => x - 1)).toHaveLength(1);
    expect(trace(() => 1)).toHaveLength(0);
    expect(trace(() => NaN)).toHaveLength(0);
});

test('where the function is infinite is not a zero', () => expect(trace((x) => 1 / (x - 0.01))).toHaveLength(0));
