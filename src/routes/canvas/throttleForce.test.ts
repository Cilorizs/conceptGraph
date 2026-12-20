import { expect, test } from 'vitest';
import { throttleForce } from './throttleForce';

test('spreads skipped charge impulses across ticks', () => {
    const graphNodes = [{ x: 0, vx: 0 }];
    let calls = 0;
    const charge = (_alpha: number) => {
        calls++;
        graphNodes[0].vx += 12;
    };

    const force = throttleForce(charge, () => 2);
    force.initialize?.(graphNodes);

    const positions = [];
    for (let tick = 0; tick < 6; tick++) {
        force(1);
        graphNodes[0].x += graphNodes[0].vx;
        positions.push(graphNodes[0].x);
    }

    expect(calls).toBe(2);
    expect(positions).toEqual([4, 12, 24, 40, 60, 84]);
});
