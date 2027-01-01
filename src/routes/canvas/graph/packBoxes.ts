import type { Box } from './groupLayout';

/** How much a box prefers to be next to those it is linked to, rather than to fill a hole. */
const LINK_WEIGHT = 0.15;

/**
 * Places boxes side by side in this order, without overlap, each one close to those it is linked to. Every box is
 * aligned with others. Centers the whole on 0, and returns its size: about `aspect` times wider than high.
 * `links` holds, for each box, those it is linked to.
 */
export function packBoxes(boxes: Box[], links: Iterable<number>[], gap: number, order: Iterable<number>, aspect: number) {
    const placed: Box[] = [];
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const next of order) {
        const box = boxes[next], { width, height } = box;
        let x = 0, y = 0, count = 0;
        for (const other of links[next]) {
            if (!placed.includes(boxes[other])) continue;
            x += boxes[other].x;
            y += boxes[other].y;
            count++;
        }
        // Without links, stays close to the middle.
        if (count) [x, y] = [x / count, y / count];

        // Against a side of a box, and aligned with a side of another.
        let bestCost = Infinity, blocker: Box | undefined;
        const isBlockedBy = (other: Box, cx: number, cy: number) =>
            Math.abs(other.x - cx) < (other.width + width) / 2 + gap - 0.01 && Math.abs(other.y - cy) < (other.height + height) / 2 + gap - 0.01;
        const consider = (cx: number, cy: number) => {
            const spanX = Math.max(right, cx + width / 2) - Math.min(left, cx - width / 2);
            const spanY = (Math.max(bottom, cy + height / 2) - Math.min(top, cy - height / 2)) * aspect;
            const cost = Math.max(spanX, spanY) + 0.1 * (spanX + spanY) + LINK_WEIGHT * (Math.abs(cx - x) + Math.abs(cy - y) * aspect);
            // What blocked a place often blocks the next one too.
            if (cost >= bestCost || (blocker && isBlockedBy(blocker, cx, cy))) return;
            blocker = placed.find((other) => isBlockedBy(other, cx, cy));
            if (!blocker) [box.x, box.y, bestCost] = [cx, cy, cost];
        };
        if (!placed.length) consider(0, 0);
        const xs = new Set<number>(), ys = new Set<number>();
        for (const other of placed) for (const side of [-1, 1]) {
            xs.add(other.x + side * ((other.width + width) / 2 + gap)).add(other.x + (side * (other.width - width)) / 2);
            ys.add(other.y + side * ((other.height + height) / 2 + gap)).add(other.y + (side * (other.height - height)) / 2);
        }
        for (const other of placed) {
            const besideX = (other.width + width) / 2 + gap, besideY = (other.height + height) / 2 + gap;
            for (const side of [-1, 1]) {
                for (const cy of ys) if (Math.abs(cy - other.y) <= besideY) consider(other.x + side * besideX, cy);
                for (const cx of xs) if (Math.abs(cx - other.x) <= besideX) consider(cx, other.y + side * besideY);
            }
        }
        left = Math.min(left, box.x - width / 2);
        right = Math.max(right, box.x + width / 2);
        top = Math.min(top, box.y - height / 2);
        bottom = Math.max(bottom, box.y + height / 2);
        placed.push(box);
    }
    if (!placed.length) return { width: 0, height: 0 };
    for (const box of placed) {
        box.x -= (left + right) / 2;
        box.y -= (top + bottom) / 2;
    }
    return { width: right - left, height: bottom - top };
}
