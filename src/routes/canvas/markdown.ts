import DOMPurify from 'dompurify';
import katex from 'katex';
import { Marked, type TokenizerAndRendererExtension } from 'marked';
import type { Node } from '$lib/db/schema';
import { FileFolder } from './embeddedFiles';
import { createPlotElement, findPlotError } from './plot/plotElement';

// The text of the nodes comes from a file that anyone may have written: none of it may run a script,
// load anything by itself, or change the page around the node.

/** `trust` is off by default: no link nor image. The sizes are bounded for a formula not to cover the page. */
export const renderFormula = (formula: string, displayMode: boolean) =>
    katex.renderToString(formula.trim(), { displayMode, throwOnError: false, maxSize: 50 });

/** The formulas of the text being converted, by the number that stands for them in its HTML. */
let formulas: { text: string; displayMode: boolean }[] = [];
/** In the same way, the text of its plots. */
let plots: string[] = [];

/** A block of code with this language is drawn. */
const PLOT_LANGUAGE = 'graphe';

const formulaExtension = (name: string, level: 'block' | 'inline', rule: RegExp, start: (source: string) => number | undefined): TokenizerAndRendererExtension => ({
    name, level, start,
    tokenizer(source) {
        const match = rule.exec(source);
        if (match) return { type: name, raw: match[0], text: match[1] ?? match[2], displayMode: match[1] !== undefined };
    },
    renderer({ text, displayMode }) {
        const index = formulas.push({ text, displayMode }) - 1;
        return displayMode ? `<div data-formula="${index}"></div>` : `<span data-formula="${index}"></span>`;
    }
});

/** `#Title`, without the space that the standard asks for. */
const tightTitle: TokenizerAndRendererExtension = {
    name: 'tightTitle', level: 'block', start: (source) => source.match(/^#{1,6}[^#\s]/m)?.index,
    tokenizer(source) {
        const match = /^(#{1,6})([^#\s][^\n]*)(?:\n|$)/.exec(source);
        if (match) return { type: 'heading', raw: match[0], depth: match[1].length, text: match[2], tokens: this.lexer.inline(match[2]) };
    }
};

const markdown = new Marked({
    async: false,
    extensions: [
        tightTitle,
        // Alone on its lines, a formula may hold empty lines, or some that look like a list or a title.
        formulaExtension('formulaBlock', 'block', /^ {0,3}\$\$((?:(?!\$\$)[^])+)\$\$[ \t]*(?:\n|$)/, (source) => source.match(/^ {0,3}\$\$/m)?.index),
        formulaExtension('formula', 'inline', /^\$\$([^]+?)\$\$|^\$([^$]+?)\$/, (source) => source.match(/\$/)?.index)
    ],
    renderer: {
        checkbox: ({ checked }) => checked ? '☑ ' : '☐ ',
        // `false` leaves the other blocks to the usual renderer.
        code: ({ text, lang }) => lang?.trim().toLowerCase() === PLOT_LANGUAGE && `<div data-plot="${plots.push(text) - 1}"></div>`
    }
});

const ALLOWED_TAGS = [
    'a', 'abbr', 'audio', 'b', 'blockquote', 'br', 'center', 'code', 'dd', 'del', 'details', 'div', 'dl', 'dt', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'hr', 'i', 'img', 'ins', 'kbd', 'li', 'mark', 'ol', 'p', 'pre', 's', 'small', 'span', 'strong', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'tfoot',
    'th', 'thead', 'tr', 'u', 'ul'
];
/** Neither `style`, `class` nor `id`: with them, a node could cover the page or pass for a part of it. */
const ALLOWED_ATTR = ['align', 'alt', 'colspan', 'controls', 'data-formula', 'data-plot', 'height', 'href', 'open', 'rowspan', 'src', 'start', 'title', 'width'];
/** The web, a mail, or a path without protocol. */
const ALLOWED_URI_REGEXP = /^(?:https?:|mailto:|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i;

/** Why the first wrong formula of a node cannot be drawn, in the words of KaTeX, or else its first wrong plot. */
export function findFormulaError(type: Node['type'], text: string): string | undefined {
    if (type === 'plot') return findPlotError(text);
    if (type !== 'md' && type !== 'latex') return;
    formulas = [];
    plots = [];
    if (type === 'latex') formulas.push({ text, displayMode: true });
    else markdown.parse(new FileFolder().fold(text));
    for (const { text, displayMode } of formulas) {
        try {
            katex.renderToString(text.trim(), { displayMode, maxSize: 50, strict: 'ignore' });
        } catch (error) {
            return error instanceof katex.ParseError ? error.message.replace('KaTeX parse error: ', '') : String(error);
        }
    }
    for (const text of plots) {
        const error = findPlotError(text);
        if (error) return error;
    }
}

/** What a Markdown text draws, safe to insert in the page once its media are checked. */
export function renderMarkdown(text: string): DocumentFragment {
    formulas = [];
    plots = [];
    const files = new FileFolder();
    const html = markdown.parse(files.fold(text)) as string;
    const fragment = DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOWED_URI_REGEXP, ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false, RETURN_DOM_FRAGMENT: true })!;
    for (const media of fragment.querySelectorAll('img, audio')) {
        const source = media.getAttribute('src');
        if (source) media.setAttribute('src', files.unfold(source));
    }
    for (const link of fragment.querySelectorAll('a')) {
        const address = link.getAttribute('href') ?? '';
        if (files.unfold(address) !== address) link.removeAttribute('href'); // only the media may hold a file
        link.target = '_blank'; // the page may hold changes that are not saved yet
        link.rel = 'noopener noreferrer';
    }
    // After the cleaning, which would damage them: KaTeX needs styles and MathML, and escapes the text itself.
    for (const element of fragment.querySelectorAll<HTMLElement>('[data-formula]')) {
        const formula = formulas[Number(element.dataset.formula)];
        if (formula) element.innerHTML = renderFormula(formula.text, formula.displayMode);
        element.removeAttribute('data-formula');
    }
    for (const element of fragment.querySelectorAll<HTMLElement>('[data-plot]')) {
        const text = plots[Number(element.dataset.plot)];
        if (text !== undefined) element.replaceWith(createPlotElement(text));
        else element.removeAttribute('data-plot');
    }
    return fragment;
}
