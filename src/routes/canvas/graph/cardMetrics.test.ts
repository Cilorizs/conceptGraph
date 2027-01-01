import { expect, test } from 'vitest';
import { isReadable, largestText, MIN_READABLE_TEXT } from './cardMetrics';

test('a card can be read once its largest text is large enough, whatever its own height', () => {
    for (const height of [180, 900]) {
        // Height of the card on the screen when a text of 100 has the smallest size that can be read.
        const limit = (MIN_READABLE_TEXT / 100) * height;
        expect(isReadable(1.01 * limit, { width: 0, height, text: 100 })).toBe(true);
        expect(isReadable(0.9 * limit, { width: 0, height, text: 100 })).toBe(false);
        expect(isReadable(0.9 * limit, { width: 0, height, text: 150 })).toBe(true);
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
