import { expect, test } from 'vitest';
import { isLight, isShared, toHexColor } from './configurations';

test('the colors are numbers', () => {
    expect([0x404040, 0xff, 0].map(toHexColor)).toEqual(['#404040', '#0000ff', '#000000']);
    expect([0xffffff, 0xffff00, 0x404040, 0x0000ff, 0].map(isLight)).toEqual([true, true, false, false, false]);
});

test('the background is the same in every view', () => {
    expect(['background', 'nodeSize', 'unknown'].map(isShared)).toEqual([true, false, false]);
});
