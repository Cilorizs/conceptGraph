import { linkDistance, nodeCharge } from './forces';

type ForceNode = { lvl: number; x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number };

/** Size of the world, relative to the one the parts would fill if they touched each other: there must be some room between them. */
const ROOM = Math.sqrt(5);
/** How much more the largest part is pulled, if it is far larger than the others. Otherwise they would push it aside instead of going around it. */
const HOLD = 3;
/** A stronger pull would throw the nodes from one side of the world to the other. */
const MAX_PULL = 0.1;

/** The nodes linked together, directly or not. */
export function findParts(count: number, ends: ArrayLike<number>): { of: Uint32Array; count: number } {
    const parents = Uint32Array.from({ length: count }, (_, i) => i);
    const rootOf = (i: number) => {
        while (parents[i] !== i) i = parents[i] = parents[parents[i]];
        return i;
    };
    for (let i = 0; i < ends.length; i += 2) parents[rootOf(ends[i])] = rootOf(ends[i + 1]);
    const numbers = new Map<number, number>();
    const of = parents.map((_, i) => {
        const root = rootOf(i);
        if (!numbers.has(root)) numbers.set(root, numbers.size);
        return numbers.get(root)!;
    });
    return { of, count: numbers.size };
}

/**
 * Pulls each part of the graph to the center of the world. Nothing else holds the parts that have no link between them:
 * their nodes push each other away forever. All the nodes of a part are pulled alike, which keeps its shape.
 *
 * The pull grows with the distance. It balances the charge of the whole graph at the edge of a world just large enough for
 * the parts, whatever their number, their size and the charge.
 */
export function createCenterForce(nodes: ForceNode[], ends: ArrayLike<number>, dims: 2 | 3, getParams: () => { chargeStrength: number; linkStrength: number }) {
    const { of, count } = findParts(nodes.length, ends);
    const sizes = new Uint32Array(count);
    for (const part of of) sizes[part]++;

    return function force(alpha: number) {
        if (count < 2) return;
        const { chargeStrength, linkStrength } = getParams();
        const middles = new Float64Array(3 * count), squares = new Float64Array(count);
        let charge = 0;
        nodes.forEach(({ x, y, z = 0 }, i) => {
            const part = of[i], size = sizes[part];
            middles[3 * part] += x / size;
            middles[3 * part + 1] += y / size;
            middles[3 * part + 2] += z / size;
        });
        nodes.forEach(({ x, y, z = 0, lvl }, i) => {
            const part = of[i];
            const away = (x - middles[3 * part]) ** 2 + (y - middles[3 * part + 1]) ** 2 + (z - middles[3 * part + 2]) ** 2;
            // Around a node, the room of half a link.
            squares[part] += (away + (linkDistance(linkStrength, lvl, lvl) / 2) ** 2) / sizes[part];
            charge -= nodeCharge(chargeStrength, lvl);
        });
        const radius = ROOM * squares.reduce((sum, square) => sum + square ** (dims / 2), 0) ** (1 / dims);
        const [second, first] = squares.slice().sort().slice(-2);
        const weakest = Math.min(MAX_PULL, charge / radius ** 2) * alpha;
        const pulls = squares.map((square) => (square === first ? weakest * (1 + HOLD * (1 - second / first)) : weakest));
        nodes.forEach((node, i) => {
            const part = 3 * of[i], pull = pulls[of[i]];
            node.vx = (node.vx ?? 0) - middles[part] * pull;
            node.vy = (node.vy ?? 0) - middles[part + 1] * pull;
            if (node.z !== undefined) node.vz = (node.vz ?? 0) - middles[part + 2] * pull;
        });
    };
}
