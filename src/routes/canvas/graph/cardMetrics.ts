import type { Node } from '$lib/db/schema';
import { DATA_ADDRESS } from '../embeddedFiles';

export type CardStyle = {
    fill: [number, number, number, number];
    border: [number, number, number];
    borderWidth: number;
    borderRadius: number;
    padding: number;
    minWidth: number;
    maxWidth: number;
    lineHeight: number;
    font: string;
};
/** Before scaling. `text` is the size of the largest text of the card. */
export type CardSize = { width: number; height: number; text: number };

/** The size of the nodes is the height of a card this high before scaling: about one line of text, 1.5 x 100px, and a thin frame. */
export const LINE_CARD_HEIGHT = 180;
/** Size of the text of a card, before scaling. */
export const TEXT_SIZE = 100;
/** Size in pixels below which a text cannot be read: a dot takes the place of its card. */
export const MIN_READABLE_TEXT = 8;
/** Diameter of a dot in pixels. The largest is for a text that can almost be read: about as high as a card of one line. */
export const MIN_DOT = 3, MAX_DOT = 7;

/** Whether the largest text of a card, `pixels` high on the screen, can be read. */
export const isReadable = (pixels: number, { height, text }: CardSize) => (pixels * text) / height >= MIN_READABLE_TEXT;

/** How much larger than the text the titles of Markdown are, from the first level, as in the style of the nodes. The others are not. */
const TITLE_SCALES = [1.5, 1.25, 1.1];

/** Size of the largest text of a node, before scaling. The letters of a formula look as large as the text around it. */
export function largestText({ type, data }: Pick<Node, 'type' | 'data'>) {
    if (type !== 'md') return TEXT_SIZE;
    const levels = [...(data ?? '').matchAll(/^ {0,3}(#{1,3})[ \t]+\S/gm)].map(([, signs]) => signs.length);
    return TEXT_SIZE * (levels.length ? TITLE_SCALES[Math.min(...levels) - 1] : 1);
}

/** The text is reduced for a long word to fit, but not below this share of its size: the word is then cut. */
export const MIN_TEXT_SHARE = 0.5;

/** World width of a link. It grows with the lowest level of its two nodes, as fast as the nodes do. */
export function linkWidth(sourceLvl: number, targetLvl: number) {
    return 10 * Math.pow(1.6, Math.min(sourceLvl, targetLvl) - 5);
}

/** Parses the `rgb()`/`rgba()` colors returned by getComputedStyle, as 0..1 channels. */
export function parseColor(color: string): [number, number, number, number] {
    const [r = 0, g = 0, b = 0, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
    return [r / 255, g / 255, b / 255, a];
}

/** A block of Markdown that is drawn, and its width. Its height is two thirds of it, as in the style of the nodes. */
const PLOT = /^ {0,3}```[ \t]*graphe[ \t]*\n[^]*?(?:\n {0,3}```[ \t]*$|$(?![^]))/gim, PLOT_WIDTH = 900;

/** Lines and width of a text whose words go to the next line when they do not fit. */
function wrap(text: string, width: number, measureText: (text: string) => number) {
    const space = measureText(' ');
    let lines = 1, used = 0, longest = 0;
    for (const word of text.split(/\s+/)) {
        const length = measureText(word);
        if (used && used + space + length > width) {
            lines++;
            used = length;
        } else used += (used ? space : 0) + length;
        longest = Math.max(longest, used);
    }
    // As in CSS, a text on several lines takes all the width.
    return { lines, width: lines > 1 ? width : Math.min(width, longest) };
}

/**
 * Approximates the size of a node without building its HTML. The exact size replaces
 * it once the node has been displayed.
 */
export function estimateCardSize(node: Pick<Node, 'type' | 'data'>, style: CardStyle, measureText: (text: string) => number): CardSize {
    const { minWidth, maxWidth } = style;
    const frame = 2 * (style.padding + style.borderWidth);
    if (node.type === 'img') return { width: maxWidth, height: maxWidth / 2, text: TEXT_SIZE };
    if (node.type === 'audio') return { width: maxWidth, height: style.lineHeight + frame, text: TEXT_SIZE };

    const plotHeight = Math.min(maxWidth - frame, PLOT_WIDTH) / 1.5;
    if (node.type === 'plot') return { width: Math.min(maxWidth, PLOT_WIDTH + frame), height: plotHeight + frame, text: TEXT_SIZE };

    let text = (node.data ?? '').replace(DATA_ADDRESS, ''), plotCount = 0;
    if (node.type === 'md') text = text.replace(PLOT, () => (plotCount++, '\n'));
    // LaTeX commands are far longer than what they draw.
    if (node.type !== 'text') text = text.replace(/\\[a-zA-Z]+/g, 'x').replace(/[#*_`${}^\\]/g, '');
    const paragraphs = node.type === 'text' ? [text] : text.split('\n').filter((line) => line.trim());
    const wrapped = paragraphs.map((line) => wrap(line.trim(), maxWidth - frame, measureText));
    const rows = wrapped.reduce((total, { lines }) => total + lines, 0);
    return {
        width: Math.max(minWidth, plotCount && Math.min(maxWidth, PLOT_WIDTH + frame), ...wrapped.map(({ width }) => width + frame)),
        height: Math.max(plotCount ? 0 : 1, rows) * style.lineHeight + frame + plotCount * plotHeight,
        text: largestText(node)
    };
}
