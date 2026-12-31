import type { Box } from './groupLayout';

/** The whole is about this many times wider than high, like a screen. */
const ASPECT = 1.8;
/** How much a box prefers to be next to those it is linked to, rather than to fill a hole. */
const LINK_WEIGHT = 0.25;

/**
 * Places boxes side by side, without overlap, the most linked ones close to each other. Every box is
 * aligned with others. Centers the whole on 0, and returns its size. `links` counts, for each box,
 * its links with the others.
 */
export function packBoxes(boxes: Box[], links: Map<number, number>[], gap: number) {
    const placed: number[] = [];
    const waiting = new Set(boxes.keys());
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;

    while (waiting.size) {
        // Next: the largest box, or a smaller one if it is far more linked to what is already placed.
        let next = -1, bestScore = -1;
        for (const b of waiting) {
            let linked = 0;
            for (const [other, weight] of links[b]) if (!waiting.has(other)) linked += weight;
            const score = boxes[b].width * boxes[b].height * (1 + Math.min(3, linked / 4));
            if (score > bestScore) [next, bestScore] = [b, score];
        }
        waiting.delete(next);
        const box = boxes[next];
        const { width, height } = box;

        let x = 0, y = 0, weight = 0;
        for (const [other, w] of links[next]) {
            if (waiting.has(other)) continue;
            x += boxes[other].x * w;
            y += boxes[other].y * w;
            weight += w;
        }
        if (weight) [x, y] = [x / weight, y / weight];

        // Against a side of a box, and aligned with a side of another.
        const xs = new Set<number>(), ys = new Set<number>();
        for (const p of placed) {
            const other = boxes[p];
            for (const side of [-1, 1]) {
                xs.add(other.x + side * ((other.width + width) / 2 + gap)).add(other.x + (side * (other.width - width)) / 2);
                ys.add(other.y + side * ((other.height + height) / 2 + gap)).add(other.y + (side * (other.height - height)) / 2);
            }
        }
        if (!placed.length) {
            xs.add(0);
            ys.add(0);
        }
        let bestCost = Infinity;
        for (const cx of xs) for (const cy of ys) {
            const spanX = Math.max(right, cx + width / 2) - Math.min(left, cx - width / 2);
            const spanY = Math.max(bottom, cy + height / 2) - Math.min(top, cy - height / 2);
            // Without links, stays close to the middle.
            const cost = Math.max(spanX, spanY * ASPECT) + 0.1 * (spanX + spanY * ASPECT) + LINK_WEIGHT * (Math.abs(cx - x) + Math.abs(cy - y) * ASPECT);
            if (cost >= bestCost) continue;
            const isFree = placed.every((p) => {
                const other = boxes[p];
                return Math.abs(other.x - cx) >= (other.width + width) / 2 + gap - 0.01 || Math.abs(other.y - cy) >= (other.height + height) / 2 + gap - 0.01;
            });
            if (isFree) [box.x, box.y, bestCost] = [cx, cy, cost];
        }
        left = Math.min(left, box.x - width / 2);
        right = Math.max(right, box.x + width / 2);
        top = Math.min(top, box.y - height / 2);
        bottom = Math.max(bottom, box.y + height / 2);
        placed.push(next);
    }
    if (!boxes.length) return { width: 0, height: 0 };
    for (const box of boxes) {
        box.x -= (left + right) / 2;
        box.y -= (top + bottom) / 2;
    }
    return { width: right - left, height: bottom - top };
}

/** Widens the boxes to fill the holes beside them, once packed in a given width. */
export function widenBoxes(boxes: Box[], width: number, gap: number) {
    for (const box of boxes) {
        let left = -width / 2, right = width / 2;
        for (const other of boxes) {
            if (other === box || Math.abs(other.y - box.y) >= (other.height + box.height) / 2 + gap - 0.01) continue;
            if (other.x < box.x) left = Math.max(left, other.x + other.width / 2 + gap);
            else right = Math.min(right, other.x - other.width / 2 - gap);
        }
        box.x = (left + right) / 2;
        box.width = right - left;
    }
}
