import { expect, test } from 'vitest';
import { estimateCardSize, isReadable, largestText, type CardStyle } from './cardMetrics';

test('a card can be read once its largest text is large enough, whatever its own height', () => {
    for (const [height, minText] of [[180, 8], [900, 8], [180, 20]]) {
        // Height of the card on the screen when a text of 100 has the smallest size that can be read.
        const limit = (minText / 100) * height;
        expect(isReadable(1.01 * limit, { width: 0, height, text: 100 }, minText)).toBe(true);
        expect(isReadable(0.9 * limit, { width: 0, height, text: 100 }, minText)).toBe(false);
        expect(isReadable(0.9 * limit, { width: 0, height, text: 150 }, minText)).toBe(true);
    }
});

test('the largest text of a node is its highest title', () => {
    const sizeOf = (data: string, type: 'md' | 'text' = 'md') => Math.round(largestText({ type, data }));
    expect(sizeOf('Un texte, sans titre')).toBe(100);
    expect(sizeOf('### Petit\n\nTexte')).toBe(110);
    expect(sizeOf('Texte\n\n### Petit\n\n# Grand')).toBe(150);
    expect(sizeOf('#étiquette')).toBe(100);
    expect(sizeOf('# Pas du Markdown', 'text')).toBe(100);
});

test('the plots count for the size of their drawing, not of their text', () => {
    const style = { padding: 30, borderWidth: 0, minWidth: 100, maxWidth: 1000, height: 460, lineHeight: 150 } as CardStyle;
    const estimate = (data: string) => estimateCardSize({ type: 'md', data }, style, (text) => 50 * text.length);
    const close = ({ width, height, text }: ReturnType<typeof estimate>) => [width, height, text].map((value) => Math.round(value / 20) * 20);
    // Reduced to two thirds, as its drawing is 600 high for a room of 400.
    expect(close(estimate('```graphe\nf(x) = x^2\ng(x) = 2\n```'))).toEqual([660, 460, 60]);
    expect(estimateCardSize({ type: 'plot', data: 'x^2' }, style, () => 0)).toMatchObject({ width: 660, height: 460 });
    expect(estimate('### Title\n\n```graphe\nx\n```\n\nText').text).toBeLessThan(60);
});
