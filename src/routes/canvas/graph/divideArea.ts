import type { Box } from './groupLayout';

/** A box is cut side by side rather than in height from this ratio: titles and cards are wide. */
const CUT_ASPECT = 1.3;

/**
 * Shares an area between boxes, in proportion to their `weights` and without any hole. The most linked ones are
 * close to each other. `links` counts, for each box, its links with the others.
 */
export function divideArea(area: Box, boxes: Box[], weights: number[], links: Map<number, number>[], gap: number) {
    const divide = ({ x, y, width, height }: Box, ids: number[]) => {
        if (!ids.length) return;
        if (ids.length === 1) return void Object.assign(boxes[ids[0]], { x, y, width, height });
        const [first, second] = cut(ids, weights, links);
        const sum = (part: number[]) => part.reduce((total, id) => total + weights[id], 0);
        const share = sum(first) / (sum(first) + sum(second));
        if (width > height * CUT_ASPECT) {
            const room = width - gap, a = room * share, b = room - a;
            divide({ x: x - (width - a) / 2, y, width: a, height }, first);
            divide({ x: x + (width - b) / 2, y, width: b, height }, second);
        } else {
            const room = height - gap, a = room * share, b = room - a;
            divide({ x, y: y - (height - a) / 2, width, height: a }, first);
            divide({ x, y: y + (height - b) / 2, width, height: b }, second);
        }
    };
    divide(area, [...boxes.keys()]);
}

/** Two parts of about the same weight. From the heaviest, the most linked to the first part joins it until it is large enough. */
function cut(ids: number[], weights: number[], links: Map<number, number>[]) {
    const waiting = new Set(ids), first: number[] = [];
    const half = ids.reduce((total, id) => total + weights[id], 0) / 2;
    let weight = 0;
    while (waiting.size > 1) {
        let next = -1, bestScore = -1;
        for (const id of waiting) {
            let linked = 0;
            for (const other of first) linked += links[id].get(other) ?? 0;
            const score = weights[id] * (1 + Math.min(3, linked / 4));
            if (score > bestScore) [next, bestScore] = [id, score];
        }
        // Stops where the two parts are the closest.
        if (first.length && Math.abs(weight + weights[next] - half) > Math.abs(weight - half)) break;
        waiting.delete(next);
        first.push(next);
        weight += weights[next];
    }
    return [first, [...waiting]];
}
