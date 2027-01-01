import { findCommunities } from './communities';
import { linkDistance } from './forces';

type ForceNode = { lvl: number; x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number };
type ForceLink = { source: ForceNode; target: ForceNode };

/** Pull of a theme on its nodes when they are grouped the most. */
const MAX_PULL = 0.1;
/** Share of a link between two themes that moves the whole themes, at most. What is left pulls its two nodes: without it, nothing tells a theme which way to face, and it never stops moving. */
const MAX_SHARE = 0.9;
/** The grouping from which the share is the largest. A smaller one tears the nodes from their theme. */
const FULL_SHARE = 1 / 3;

/**
 * Keeps together the nodes of a theme: those more linked together than with the rest. Without it, a node linked
 * to two distant themes ends alone between them. The links from one theme to another then move the whole themes,
 * as much as they would have moved their two nodes, and each node is drawn to the middle of its theme.
 *
 * `strength` replaces the one of the links in `forceLink`, which must not pull twice. A `grouping` of 0 changes nothing.
 */
export function createGroupForce(nodes: ForceNode[], links: ForceLink[], ends: ArrayLike<number>, getParams: () => { grouping: number; linkStrength: number }) {
    const degrees = new Uint32Array(nodes.length);
    for (let i = 0; i < ends.length; i++) degrees[ends[i]]++;
    /** The default of `forceLink`: a node with many links must not be shaken by them. */
    const baseStrength = (i: number) => 1 / Math.min(degrees[ends[2 * i]], degrees[ends[2 * i + 1]]);

    let themes: { of: Uint32Array; sizes: number[]; between: number[] } | undefined;
    /** Only computed once the user groups the nodes. */
    function getThemes() {
        if (themes) return themes;
        const communities = findCommunities(nodes.length, ends);
        const of = new Uint32Array(nodes.length);
        communities.forEach((members, theme) => { for (const i of members) of[i] = theme; });
        const between = links.map((_, i) => i).filter((i) => of[ends[2 * i]] !== of[ends[2 * i + 1]]);
        return themes = { of, sizes: communities.map((members) => members.length), between };
    }

    const getShare = () => MAX_SHARE * Math.min(1, getParams().grouping / FULL_SHARE);

    function strength(_: ForceLink, i: number) {
        const share = getShare();
        if (!share) return baseStrength(i);
        const { of } = getThemes();
        return of[ends[2 * i]] === of[ends[2 * i + 1]] ? baseStrength(i) : baseStrength(i) * (1 - share);
    }

    function force(alpha: number) {
        const { grouping, linkStrength } = getParams();
        if (!grouping) return;
        const { of, sizes, between } = getThemes();
        const share = getShare(), pull = MAX_PULL * grouping * alpha;
        const middles = new Float64Array(3 * sizes.length), pushes = new Float64Array(3 * sizes.length);
        nodes.forEach(({ x, y, z = 0 }, i) => {
            const theme = 3 * of[i], size = sizes[of[i]];
            middles[theme] += x / size;
            middles[theme + 1] += y / size;
            middles[theme + 2] += z / size;
        });

        // The same spring as in `forceLink`, shared between all the nodes of the two themes.
        for (const i of between) {
            const { source, target } = links[i];
            const delta = [
                target.x + (target.vx ?? 0) - source.x - (source.vx ?? 0),
                target.y + (target.vy ?? 0) - source.y - (source.vy ?? 0),
                (target.z ?? 0) + (target.vz ?? 0) - (source.z ?? 0) - (source.vz ?? 0)
            ];
            const length = Math.hypot(...delta) || 1e-6;
            const impulse = ((length - linkDistance(linkStrength, source.lvl, target.lvl)) / length) * alpha * baseStrength(i) * share;
            const from = ends[2 * i], to = ends[2 * i + 1];
            const bias = degrees[from] / (degrees[from] + degrees[to]);
            for (let axis = 0; axis < 3; axis++) {
                pushes[3 * of[to] + axis] -= (delta[axis] * impulse * bias) / sizes[of[to]];
                pushes[3 * of[from] + axis] += (delta[axis] * impulse * (1 - bias)) / sizes[of[from]];
            }
        }

        nodes.forEach((node, i) => {
            const theme = 3 * of[i];
            node.vx = (node.vx ?? 0) + (middles[theme] - node.x) * pull + pushes[theme];
            node.vy = (node.vy ?? 0) + (middles[theme + 1] - node.y) * pull + pushes[theme + 1];
            if (node.z !== undefined) node.vz = (node.vz ?? 0) + (middles[theme + 2] - node.z) * pull + pushes[theme + 2];
        });
    }

    return { strength, force };
}
