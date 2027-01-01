import type { Node } from '$lib/db/schema';
import { DATA_ADDRESS } from '../embeddedFiles';

export type CardStyle = {
    fill: [number, number, number, number];
    border: [number, number, number];
    borderWidth: number;
    borderRadius: number;
    padding: number;
    minWidth: number;
    /** The same for all the cards. */
    height: number;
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
/** Diameter of a dot in pixels. The largest is for a text that can almost be read: about as high as a card of one line. */
export const MIN_DOT = 3, MAX_DOT = 7;

/** Whether the largest text of a card, `pixels` high on the screen, has at least the size `minText`. Otherwise, a dot takes the place of the card. */
export const isReadable = (pixels: number, { height, text }: CardSize, minText: number) => (pixels * text) / height >= minText;

/** How much larger than the text the titles of Markdown are, from the first level, as in the style of the nodes. The others are not. */
const TITLE_SCALES = [1.5, 1.25, 1.1];

/** Size of the largest text of a node, before scaling. The letters of a formula look as large as the text around it. */
export function largestText({ type, data }: Pick<Node, 'type' | 'data'>) {
    if (type !== 'md') return TEXT_SIZE;
    const levels = [...(data ?? '').matchAll(/^ {0,3}(#{1,3})[ \t]+\S/gm)].map(([, signs]) => signs.length);
    return TEXT_SIZE * (levels.length ? TITLE_SCALES[Math.min(...levels) - 1] : 1);
}

/** A long word is cut rather than reducing the text below this share of the size that the height allows. */
export const MIN_WORD_SHARE = 0.5;
/** The text is reduced to fit in the height, down to this share of its size. */
export const MIN_TEXT_SHARE = 0.05;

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
function wrap(words: number[], space: number, width: number) {
    let lines = 1, used = 0, longest = 0;
    for (const length of words) {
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
 * Approximates the width of a node and the size of its text without building its HTML. The exact size
 * replaces it once the node has been displayed. The height is always the same.
 */
export function estimateCardSize(node: Pick<Node, 'type' | 'data'>, style: CardStyle, measureText: (text: string) => number): CardSize {
    const { minWidth, maxWidth, height } = style;
    const frame = 2 * (style.padding + style.borderWidth);
    if (node.type === 'img') return { width: maxWidth, height, text: TEXT_SIZE };
    if (node.type === 'audio') return { width: maxWidth, height, text: TEXT_SIZE };

    // As high as its card.
    if (node.type === 'plot') return { width: Math.min(maxWidth, 1.5 * (height - frame) + frame), height, text: TEXT_SIZE };

    let text = (node.data ?? '').replace(DATA_ADDRESS, ''), plotCount = 0;
    if (node.type === 'md') text = text.replace(PLOT, () => (plotCount++, '\n'));
    // LaTeX commands are far longer than what they draw.
    if (node.type !== 'text') text = text.replace(/\\[a-zA-Z]+/g, 'x').replace(/[#*_`${}^\\]/g, '');
    const paragraphs = node.type === 'text' ? [text] : text.split('\n').filter((line) => line.trim());
    const space = measureText(' '), words = paragraphs.map((line) => line.trim().split(/\s+/).map(measureText));
    /** The card with a text of this share of its size. Rather than the text, the card is enlarged, which is the same. */
    const layOut = (share: number) => {
        const room = (maxWidth - frame) / share, plotWidth = plotCount && Math.min(room, PLOT_WIDTH);
        const wrapped = words.map((line) => wrap(line, space, room));
        const rows = wrapped.reduce((total, { lines }) => total + lines, 0);
        return {
            width: share * Math.max(plotWidth, ...wrapped.map(({ width }) => width)),
            height: share * (rows * style.lineHeight + plotCount * (plotWidth / 1.5))
        };
    };
    const share = largestShare((share) => layOut(share).height <= height - frame);
    return { width: Math.min(maxWidth, Math.max(minWidth, layOut(share).width + frame)), height, text: share * largestText(node) };
}

/** How many times the size of a text is tried: the last ones are 2% apart. */
const SHARE_STEPS = 7;

/** The largest share of its size with which a text fits. */
function largestShare(fits: (share: number) => boolean) {
    if (fits(1)) return 1;
    let low = MIN_TEXT_SHARE, high = 1;
    for (let step = 0; step < SHARE_STEPS; step++) {
        const share = Math.sqrt(low * high);
        if (fits(share)) low = share;
        else high = share;
    }
    return low;
}
