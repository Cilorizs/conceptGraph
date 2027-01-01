import { expect, test } from 'vitest';
import { levelGrowths } from './levelGrowth';

test('the usual graphs keep the full step between two levels', () => {
    expect(levelGrowths([0, 3, 12])).toEqual([0, 3, 12]);
    expect(levelGrowths([])).toEqual([]);
});

test('with more levels, they stay in order without growing more', () => {
    expect(levelGrowths([0, 1, 12, 24])).toEqual([0, 0.5, 6, 12]);
    expect(Math.max(...levelGrowths([1, 50, 1e9]))).toBe(12);
});

test('leaving out the highest levels does not change the size of the others', () => {
    const levels = [1, 7, 14, 28];
    expect(levelGrowths(levels.slice(0, 3), 28)).toEqual(levelGrowths(levels).slice(0, 3));
});
