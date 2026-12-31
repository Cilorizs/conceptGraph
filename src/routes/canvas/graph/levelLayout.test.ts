import { expect, test } from 'vitest';
import { LevelLayout } from './levelLayout';

const levels = Array.from({ length: 200 }, (_, i) => (i === 0 ? 9 : i < 10 ? 7 : i < 60 ? 4 : 1));
const ends = levels.flatMap((_, i) => (i === 0 ? [] : [i, i < 10 ? 0 : i < 60 ? 1 + (i % 9) : 10 + (i % 50)]));
const cards = (scale = 1) => levels.map((_, i) => ({ width: scale * (60 + (i * 37) % 200), height: 20 + (i % 3) * 15 }));

function check(target: Float32Array, sizes: ReturnType<typeof cards>) {
    for (let a = 0; a < levels.length; a++)
        for (let b = 0; b < levels.length; b++) {
            const dx = Math.abs(target[3 * a] - target[3 * b]), dy = target[3 * b + 1] - target[3 * a + 1];
            if (levels[a] > levels[b]) expect(dy).toBeGreaterThan((sizes[a].height + sizes[b].height) / 2); // y points down
            if (a < b) expect(dx >= (sizes[a].width + sizes[b].width) / 2 || Math.abs(dy) >= (sizes[a].height + sizes[b].height) / 2).toBe(true);
        }
}

test('the higher levels are above the lower ones, and no card overlaps another', () => {
    const target = new Float32Array(600), layout = new LevelLayout(levels, ends);
    layout.arrange(cards(), target);
    check(target, cards());
    expect(layout.bands.map(({ level }) => level)).toEqual([9, 7, 4, 1]);
    expect(layout.box.width / layout.box.height).toBeGreaterThan(0.8);
    expect(layout.box.width / layout.box.height).toBeLessThan(4);

    const rows = levels.map((_, i) => target[3 * i + 1]);
    layout.respace(cards(2), target, [0, 0]);
    check(target, cards(2));
    expect(levels.map((_, i) => target[3 * i + 1])).toEqual(rows);
});

test('making room for a card does not move the node in the middle of the view', () => {
    const target = new Float32Array(600), layout = new LevelLayout(levels, ends), sizes = cards();
    layout.arrange(sizes, target);
    const middle = [...target.subarray(3 * 150, 3 * 150 + 2)] as [number, number];
    sizes[0] = { width: 900, height: 700 }; // above it
    layout.respace(sizes, target, middle);
    check(target, sizes);
    expect(target[450]).toBeCloseTo(middle[0], 2);
    expect(target[451]).toBeCloseTo(middle[1], 2);
    expect(layout.bands[0].bottom - layout.bands[0].top).toBeCloseTo(700);
});

test('a node stands under the one it is linked to', () => {
    // Two separate branches, whose nodes come in the wrong order.
    const target = new Float32Array(18);
    new LevelLayout([5, 5, 3, 3, 1, 1], [0, 3, 1, 2, 2, 4, 3, 5]).arrange(Array(6).fill({ width: 100, height: 20 }), target);
    const x = (index: number) => target[3 * index];
    expect(x(3)).toBeCloseTo(x(0));
    expect(x(5)).toBeCloseTo(x(0));
    expect(x(2)).toBeCloseTo(x(1));
    expect(x(4)).toBeCloseTo(x(1));
});

test('accepts an empty graph and nodes without links', () => {
    new LevelLayout([], []).arrange([], new Float32Array(0));
    const target = new Float32Array(6);
    new LevelLayout([2, 2], []).arrange(Array(2).fill({ width: 100, height: 20 }), target);
    expect([...target].every(Number.isFinite)).toBe(true);
    expect(target[0]).not.toBe(target[3]);
});
