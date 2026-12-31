import { expect, test } from 'vitest';
import { createMatcher, toSearchable } from './search';

const matches = (search : string, data : string | null) => createMatcher(search)(toSearchable(data));

test('ignores the case and the accents, on both sides', () => {
    expect(matches('energie', "L'Énergie cinétique")).toBe(true);
    expect(matches('ÉNERGIE', 'energie')).toBe(true);
    expect(matches('noeud', 'Un nœud')).toBe(true);
    expect(matches('nœud', 'Un noeud')).toBe(true);
    expect(matches('e\u0301nergie', 'énergie')).toBe(true);
});

test('finds the words in any order, but all of them', () => {
    expect(matches('cinetique  energie', "L'énergie cinétique")).toBe(true);
    expect(matches('energie potentielle', "L'énergie cinétique")).toBe(false);
});

test('finds nothing without a word', () => {
    expect(matches('', 'texte')).toBe(false);
    expect(matches('  ', 'un texte')).toBe(false);
    expect(matches('texte', null)).toBe(false);
});

test('ignores the content of the images, not the text around them', () => {
    const image = '![Schéma](data:image/png;base64,iVBORabcd) légende';
    expect(matches('abcd', image)).toBe(false);
    expect(matches('schema legende', image)).toBe(true);
    expect(matches('abcd', 'data:image/png;base64,iVBORabcd')).toBe(false);
    expect(matches('data', 'Les data: utiles')).toBe(true);
});
