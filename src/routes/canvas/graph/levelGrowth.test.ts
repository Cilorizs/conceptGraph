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
