import { expect, test } from 'vitest';
import { bulkBounds } from './cameras';
import { sortByPriority } from './LabelLayer';
import { mergeSettings } from './settings';
import { estimateCardSize, linkWidth, parseColor, type CardStyle } from './cardMetrics';

const style: CardStyle = {
    fill: [1, 1, 1, 1], border: [0, 0, 0], borderWidth: 5, padding: 10,
    minWidth: 100, maxWidth: 530, lineHeight: 150, font: ''
};
const measure = (text: string) => text.length * 10;

test('parses computed colors', () => {
    expect(parseColor('rgb(255, 0, 51)')).toEqual([1, 0, 0.2, 1]);
    expect(parseColor('rgba(0, 0, 0, 0.5)')).toEqual([0, 0, 0, 0.5]);
});

test('estimates the size of a card', () => {
    expect(estimateCardSize({ type: 'text', data: '' }, style, measure)).toEqual({ width: 100, height: 180 });
    expect(estimateCardSize({ type: 'text', data: 'a'.repeat(20) }, style, measure)).toEqual({ width: 230, height: 180 });
    expect(estimateCardSize({ type: 'text', data: 'a'.repeat(120) }, style, measure)).toEqual({ width: 530, height: 480 });
});

test('frames the bulk of the graph, not its outliers', () => {
    const positions = new Float32Array(300);
    for (let i = 0; i < 100; i++) positions[3 * i] = i * 100;
    positions[297] = 1e6;
    const { center, radius } = bulkBounds(positions, 2);
    expect(center[0]).toBeCloseTo(4950, -2);
    expect(radius).toBeLessThan(5100);
});

test('labels the highest levels first, then the largest', () => {
    const levels = [3, 9, 5, 5];
    const heights = [200, 20, 30, 60];
    expect(sortByPriority([0, 1, 2, 3], levels, heights)).toEqual([1, 3, 2, 0]);
});

test('the width of a link follows the lowest level of its nodes', () => {
    expect(linkWidth(5, 9)).toBe(10);
    expect(linkWidth(9, 5)).toBe(10);
    expect(linkWidth(6, 6)).toBeCloseTo(16);
});

test('saved settings replace the defaults, unless they are invalid', () => {
    const defaults = { params: { theta: 0.9, alphaDecay: 0 }, distance: 10 };
    expect(mergeSettings(defaults, { params: { theta: 2, alphaDecay: 'x' }, distance: null, other: 1 }))
        .toEqual({ params: { theta: 2, alphaDecay: 0 }, distance: 10 });
    expect(mergeSettings(defaults, null)).toEqual(defaults);
});
