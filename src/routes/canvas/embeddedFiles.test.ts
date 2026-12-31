// @vitest-environment jsdom
import { expect, test } from 'vitest';
import { FileFolder } from './embeddedFiles';
import { findFormulaError, renderMarkdown } from './markdown';

const image = (letter : string, length = 500) => `data:image/png;base64,${letter.repeat(length)}`;

test('gives a short name to each file, and finds it back', () => {
    const folder = new FileFolder();
    const text = `a ![x](${image('A')}) b ![y](${image('B')}) <img src="${image('A')}"> data: c`;
    const folded = folder.fold(text);
    expect(folded).toBe('a ![x](fichier-joint-1) b ![y](fichier-joint-2) <img src="fichier-joint-1"> data: c');
    expect(folder.unfold(folded)).toBe(text);
    expect(folder.unfold('fichier-joint-9')).toBe('fichier-joint-9');
    expect(folder.fold(image('A'))).toBe('fichier-joint-1');
});

test('draws a text that holds large images', () => {
    const large = image('A', 4_000_000);
    const text = `**a** ![x](${large}) $\\fracc$ <img src='${large}'> [link](${large})`;
    const content = renderMarkdown(text);
    expect([...content.querySelectorAll('img')].map((img) => img.getAttribute('src') === large)).toEqual([true, true]);
    expect(content.querySelector('a')?.hasAttribute('href')).toBe(false);
    expect(content.querySelector('strong')?.textContent).toBe('a');
    expect(findFormulaError('md', text)).toContain('fracc');
});
