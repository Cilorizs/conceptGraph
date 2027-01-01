import { expect, test } from 'vitest';
import { removeRotation } from './removeRotation';

const turning = (positions: number[][], [a, b, c]: number[], moves: number[][] = []) => positions.map(([x, y, z], i) => {
    const [u = 0, v = 0, w = 0] = moves[i] ?? [];
    return { x, y, z, vx: b * z - c * y + u, vy: c * x - a * z + v, vz: a * y - b * x + w };
});
const velocities = (nodes: { vx: number; vy: number; vz?: number }[]) => nodes.flatMap(({ vx, vy, vz = 0 }) => [vx, vy, vz]);
const expectClose = (values: number[], expected: number[]) => values.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 5));

const corners = [[100, 20, 5], [-60, 80, 30], [10, -90, -70], [-50, -10, 35]]; // around 0

test('a graph that only turns stops, around any axis', () => {
    for (const rotation of [[0, 0, 0.1], [0.03, -0.05, 0.02]]) {
        const nodes = turning(corners, rotation);
        removeRotation(nodes);
        expectClose(velocities(nodes), Array(12).fill(0));
    }
});

test('a flat graph stops too, and gets no third axis', () => {
    const nodes = [[50, 0], [-20, 30], [-30, -30]].map(([x, y]) => ({ x: x + 500, y, vx: -0.1 * y, vy: 0.1 * x }));
    removeRotation(nodes);
    expectClose(velocities(nodes), Array(9).fill(0));
    expect(nodes.some((node) => 'vz' in node)).toBe(false);
});

test('the other moves stay: all the nodes together, or away from each other', () => {
    for (const move of [() => [3, -2, 1], ([x, y, z]: number[]) => [0.2 * x, 0.2 * y, 0.2 * z]]) {
        const moves = corners.map(move), nodes = turning(corners, [0.03, -0.05, 0.02], moves);
        removeRotation(nodes);
        expectClose(velocities(nodes), moves.flat());
    }
});

test('accepts no node, a single one, and nodes on a line', () => {
    removeRotation([]);
    for (const positions of [[[5, 5, 5]], [[-10, 0, 0], [10, 0, 0]]]) {
        const nodes = turning(positions, [0, 0.1, 0.1]);
        removeRotation(nodes);
        expect(velocities(nodes).every(Number.isFinite)).toBe(true);
        if (positions.length > 1) expectClose(velocities(nodes), Array(6).fill(0));
    }
});
