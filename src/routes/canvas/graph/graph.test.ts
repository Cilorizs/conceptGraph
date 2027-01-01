import { expect, test } from 'vitest';
import { bulkBounds } from './cameras';
import { sortByProximity } from './LabelLayer';
import { placeNewNodes } from './placement';
import { estimateCardSize, linkWidth, parseColor, type CardStyle } from './cardMetrics';

const style: CardStyle = {
    fill: [1, 1, 1, 1], border: [0, 0, 0], borderWidth: 5, borderRadius: 20, padding: 10,
    minWidth: 100, maxWidth: 530, lineHeight: 150, font: ''
};
const measure = (text: string) => text.length * 10;

test('parses computed colors', () => {
    expect(parseColor('rgb(255, 0, 51)')).toEqual([1, 0, 0.2, 1]);
    expect(parseColor('rgba(0, 0, 0, 0.5)')).toEqual([0, 0, 0, 0.5]);
});

test('a card is as wide as its text, up to a limit from which its height follows', () => {
    const estimate = (data: string, type: 'text' | 'md' = 'text') => estimateCardSize({ type, data }, style, measure);
    expect(estimate('')).toEqual({ width: 100, height: 180, text: 100 });
    expect(estimate('a'.repeat(20))).toEqual({ width: 230, height: 180, text: 100 });
    // 50 characters fit in a line. A longer word is not cut: the text gets smaller.
    expect(estimate('a'.repeat(60))).toEqual({ width: 530, height: 180, text: 100 });
    expect(estimate(Array(6).fill('a'.repeat(20)).join(' '))).toEqual({ width: 530, height: 480, text: 100 });
    expect(estimate('one\n\nthree', 'md')).toEqual({ width: 100, height: 330, text: 100 });
});

test('frames the bulk of the graph, not its outliers', () => {
    const positions = new Float32Array(300);
    for (let i = 0; i < 100; i++) positions[3 * i] = i * 100;
    positions[297] = 1e6;
    const { center, radius } = bulkBounds(positions, 2);
    expect(center[0]).toBeCloseTo(4950, -2);
    expect(radius).toBeLessThan(5100);
});

test('labels the closest nodes first, then those in the middle of the view', () => {
    const projection = { x: new Float32Array([0, 60, 50, 0]), y: new Float32Array([0, 50, 50, 0]), depth: new Float32Array([2, 2, 2, 1]) };
    expect(sortByProximity([0, 1, 2, 3], projection, 50, 50)).toEqual([3, 2, 1, 0]);
});

test('the width of a link follows the lowest level of its nodes', () => {
    expect(linkWidth(5, 9)).toBe(10);
    expect(linkWidth(9, 5)).toBe(10);
    expect(linkWidth(6, 6)).toBeCloseTo(16);
});

test('places the new nodes next to a linked one, step by step', () => {
    const positions = new Float32Array([5, 5, 0, ...Array(9).fill(NaN)]);
    placeNewNodes(positions, [true, false, false, false], [2, 1, 0, 1], [100, 200, 0]);
    expect([...positions]).toEqual([5, 5, 0, 15, 15, 10, 25, 25, 20, 100, 200, 0]);
});
