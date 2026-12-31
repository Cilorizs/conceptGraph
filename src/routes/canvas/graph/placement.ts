import type { Vec3 } from './cameras';

/**
 * Gives a place to the nodes that have none in this configuration: next to a node they are
 * linked to, or else at `spawn`. `known` tells which nodes already have a position.
 */
export function placeNewNodes(positions: Float32Array, known: boolean[], ends: ArrayLike<number>, spawn: Vec3) {
    const placed = [...known];
    for (let progress = placed.includes(true) && placed.includes(false); progress; ) {
        progress = false;
        for (let i = 0; i < ends.length; i++) {
            const node = ends[i], other = ends[i ^ 1];
            if (placed[node] || !placed[other]) continue;
            for (let axis = 0; axis < 3; axis++) positions[3 * node + axis] = positions[3 * other + axis] + 10;
            placed[node] = progress = true;
        }
    }
    placed.forEach((isPlaced, node) => { if (!isPlaced) positions.set(spawn, 3 * node); });
}
