// @vitest-environment jsdom
import { expect, test } from 'vitest';
import { checkMediaOf, allowExternalMedia, getExternalHost } from './externalMedia';
import { findFormulaError, renderFormula, renderMarkdown } from './markdown';

function render(text: string) {
    const element = document.createElement('div');
    element.append(renderMarkdown(text));
    return element;
}

test('draws the text and the formulas', () => {
    const element = render('# Title\n- one\n- $a_1$ and $b_1$\n\n$$\nx\n\n= 1\n$$\n\n`$5`');
    expect(element.querySelector('h1')?.textContent).toBe('Title');
    expect(element.querySelectorAll('li')).toHaveLength(2);
    expect(element.querySelectorAll('.katex')).toHaveLength(3);
    expect(element.querySelectorAll('.katex-display')).toHaveLength(1);
    expect(element.querySelector('code')?.textContent).toBe('$5');
});

test('draws what is not standard, but used in the nodes', () => {
    const element = render('text\n#Title $x$\n$$a$$ $$b$$ $$c$$\n\n```\n#include <x>\n```');
    expect(element.querySelector('h1')?.querySelectorAll('.katex')).toHaveLength(1);
    expect(element.querySelectorAll('.katex-display')).toHaveLength(3);
    expect(element.querySelector('pre')?.textContent).toBe('#include <x>\n');
});

test.each([
    '<img src=x onerror="alert(1)">', '<svg onload="alert(1)"><script>alert(1)</script></svg>', '<script>alert(1)</script>',
    '<iframe src="https://example.com"></iframe>', '<style>header { display: none }</style>', '<div style="position: fixed" class="fixed" id="graph">x</div>',
    '<form action="https://example.com"><input name="password"><button>ok</button></form>', '<base href="https://example.com">',
    '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)></style></mglyph></table></mtext></math>',
    '[x](javascript:alert(1))', '<a href="java&#10;script:alert(1)">x</a>', '[x](data:text/html,<script>alert(1)</script>)', '<a href="vbscript:x">x</a>',
    '$<img src=x onerror=alert(1)>$', '$\\href{javascript:alert(1)}{x}$', '$\\htmlStyle{position: fixed}{x}$', '<span data-formula="7">x</span>'
])('makes %s harmless', (text) => {
    const element = render(text);
    // The styles of KaTeX are its own.
    const katexParts = new Set(element.querySelectorAll('.katex *, .katex, .katex-error'));
    expect(element.querySelector('script, iframe, style, form, input, button, base, svg:not(.katex svg)')).toBeNull();
    for (const part of element.querySelectorAll('*')) for (const { name, value } of part.attributes) {
        expect(name).not.toMatch(/^on/);
        if (name === 'href') expect(value).not.toMatch(/script|data:/);
        if (!katexParts.has(part)) expect(['style', 'class', 'id', 'data-formula']).not.toContain(name);
    }
    expect(element.innerHTML).not.toContain('position: fixed;');
});

test('a link opens beside the page, which it cannot reach', () => {
    const link = render('[x](https://example.com)').querySelector('a')!;
    expect([link.href, link.target, link.rel]).toEqual(['https://example.com/', '_blank', 'noopener noreferrer']);
});

test('the size of a formula is bounded', () => {
    expect(renderFormula('\\rule{9999em}{9999em}', true)).not.toMatch(/9999em;/);
});

test('tells what is wrong in a formula', () => {
    expect(findFormulaError('md', '$a$ then $\\fracc{1}{2}$')).toContain('\\fracc');
    expect(findFormulaError('latex', '\\frac{1}{')).toContain('expected');
    for (const [type, text] of [['md', 'no formula, `$\\fracc$`'], ['latex', '\\text{é}'], ['latex', ''], ['text', '$\\fracc$']] as const)
        expect(findFormulaError(type, text)).toBeUndefined();
});

test('an address being typed sends no request, even once the media are allowed', () => {
    const saved = 'https://other.example/a.png';
    const load = (source: string) => (checkMediaOf(`![](${saved})`)(document.createElement('img'), source) as HTMLImageElement).src;
    expect(load(saved)).toBeUndefined();
    allowExternalMedia('database');
    expect(load(saved)).toBe(saved);
    expect(load('https://other.example/b.png')).toBeUndefined();
    expect(load('https://other.example/a')).toBeUndefined();
    expect(load('data:image/png;base64,AA')).toBe('data:image/png;base64,AA');
});

test('tells the media of other sites', () => {
    const host = (source: string) => getExternalHost(source, 'https://concept.example/app/');
    expect(['data:image/png;base64,AA', './a.png', '/a.png', ''].map(host)).toEqual([null, null, null, null]);
    expect(['https://other.example/a', '//other.example/a', 'http://concept.example/a', 'https://%'].map(host))
        .toEqual(['other.example', 'other.example', 'concept.example', 'adresse invalide']);
});

test('a block of code named « graphe » is drawn, and no other', () => {
    const element = render('# Title\n\n```graphe\nx^2\n```\n\n```js\nx^2\n```\n\n<div data-plot="0">x</div><div data-plot="7">y</div>');
    expect(element.querySelector('.plot-view:not(.plot-error)')).not.toBeNull();
    expect(element.querySelector('pre')?.textContent).toBe('x^2\n');
    expect(element.querySelector('[data-plot]')).toBeNull();
    expect(render('```graphe\n<img src=x onerror=alert(1)>\n```').querySelector('img')).toBeNull();
    expect(findFormulaError('md', 'text\n\n```graphe\nx^2\nfoo(x)\n```')).toBe('Ligne 2 du graphe, « foo » est inconnu');
});
