import type { Node } from '$lib/server/db/schema';

export type CardStyle = {
    fill: [number, number, number, number];
    border: [number, number, number];
    borderWidth: number;
    padding: number;
    minWidth: number;
    maxWidth: number;
    lineHeight: number;
    font: string;
};
export type CardSize = { width: number; height: number };

/** World width of a link. It grows with the lowest level of its two nodes, as fast as the nodes do. */
export function linkWidth(sourceLvl: number, targetLvl: number) {
    return 10 * Math.pow(1.6, Math.min(sourceLvl, targetLvl) - 5);
}

/** Parses the `rgb()`/`rgba()` colors returned by getComputedStyle, as 0..1 channels. */
export function parseColor(color: string): [number, number, number, number] {
    const [r = 0, g = 0, b = 0, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number);
    return [r / 255, g / 255, b / 255, a];
}

/**
 * Approximates the size of a node without building its HTML. The exact size replaces
 * it once the node has been displayed.
 */
export function estimateCardSize(node: Pick<Node, 'type' | 'data'>, style: CardStyle, measureText: (text: string) => number): CardSize {
    const frame = 2 * (style.padding + style.borderWidth);
    const contentMax = style.maxWidth - frame;
    if (node.type === 'img' || node.type === 'audio') return { width: 600, height: 300 };

    let text = node.data ?? '';
    // LaTeX commands are far longer than what they draw.
    if (node.type !== 'text') text = text.replace(/\\[a-zA-Z]+/g, 'x').replace(/[#*_`${}^\\]/g, '');
    const lines = node.type === 'text' ? [text.replace(/\s+/g, ' ')] : text.split('\n').filter((line) => line.trim());

    let width = 0, rows = 0;
    for (const line of lines) {
        const lineWidth = measureText(line);
        width = Math.max(width, Math.min(contentMax, lineWidth));
        rows += Math.max(1, Math.ceil(lineWidth / contentMax));
    }
    return { width: Math.max(style.minWidth, width + frame), height: Math.max(1, rows) * style.lineHeight + frame };
}
