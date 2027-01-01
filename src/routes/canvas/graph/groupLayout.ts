import { buildAdjacency } from './communities';
import { divideArea } from './divideArea';
import { buildGroupTree, type GroupNode, type GroupOptions } from './groupTree';
import { packBoxes } from './packBoxes';

export type Size = { width: number; height: number };
export type Box = { x: number; y: number; width: number; height: number }; // x, y: center
export type Group = Box & {
    /** Node that gives its name to the group, or -1. */
    hub: number;
    members: number[];
    parent: Group | null;
    /** The subgroups, placed under the title, or nothing: the group then shows its nodes. */
    children: Group[];
    /** 0 for the groups that are in no other. */
    depth: number;
    /** Height kept free for the title, above what the group contains. */
    header: number;
};

// Everything follows the size of the cards: these are shares of the height of a usual one.
const CARD_GAP = 0.35;
const GROUP_PADDING = 0.4;
const GROUP_GAP = 0.4;
const MIN_HEADER = 0.7;
/** Share of the height of a group that its title takes when it contains subgroups, whose own titles are smaller. */
const HEADER_SHARE = 0.06;
/** The whole is this many times wider than high, like a screen. */
const ASPECT = 1.6;
/** How many times the size of the groups is corrected, for their nodes to fit exactly. */
const ROUNDS = 30;
/** How much the nodes of a group move away from each other, at most, to fill it. */
const MAX_SPREAD = 1.6;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 1;

/** The cards of a group, placed for a shape of this group. */
type Packing = Size & { places: [x: number, y: number][] };

export class GroupLayout {
    /** Every group, each before its subgroups. */
    readonly groups: Group[] = [];
    /** The smallest group around each node, as an index in `groups`. */
    readonly groupOf: Int32Array;
    private roots: Group[];
    /** Height of a usual card. */
    private unit = 1;
    private total: Size = { width: 0, height: 0 };
    private importance: (index: number) => number;
    private neighbors: number[][];

    constructor(count: number, private ends: ArrayLike<number>, levels: number[], options: GroupOptions) {
        this.neighbors = buildAdjacency(count, ends);
        this.groupOf = new Int32Array(count);
        const add = ({ hub, members, children }: GroupNode, parent: Group | null): Group => {
            const group: Group = { hub, members, parent, children: [], depth: parent ? parent.depth + 1 : 0, header: 0, x: 0, y: 0, width: 0, height: 0 };
            // The subgroups come after, and replace it.
            for (const index of members) this.groupOf[index] = this.groups.length;
            this.groups.push(group);
            group.children = children.map((child) => add(child, group));
            return group;
        };
        this.importance = (index) => levels[index] * 1000 + this.neighbors[index].length;
        this.roots = buildGroupTree(levels, ends, options).map((root) => add(root, null));
    }

    /**
     * Writes the position of every node, group by group, as x, y, z triplets. The groups share the whole area without
     * any hole, and the nodes of each one are arranged for the shape it got. The groups where they did not fit, or
     * had too much room, then get another share.
     */
    overview(sizes: Size[], positions: Float32Array) {
        if (!this.groups.length) return;
        this.unit = median(sizes.map(({ height }) => height));
        const leaves = this.groups.filter(({ children }) => !children.length);
        const packers = new Map(leaves.map((group) => [group, this.packer(group, sizes)]));
        const areas = new Map(leaves.map((group) => [group, this.cardArea(group, sizes)]));
        const links = new Map<Group | null, Map<number, number>[]>([[null, this.linksBetween(this.roots)]]);
        for (const group of this.groups) if (group.children.length) links.set(group, this.linksBetween(group.children));

        /** The layout for the current areas, and how many times too small it is. */
        const arrange = () => {
            this.divide(areas, links);
            let scale = 0;
            const packings = new Map<Group, Packing>(), needs = new Map<Group, number>();
            for (const group of leaves) {
                const inner = this.inside(group);
                const packing = packers.get(group)!(Math.max(0.2, inner.width / Math.max(1, inner.height)));
                const need = Math.max((packing.width + group.width - inner.width) / group.width, (packing.height + group.height - inner.height) / group.height);
                packings.set(group, packing);
                needs.set(group, need);
                scale = Math.max(scale, need);
            }
            return { packings, needs, scale };
        };

        let best = new Map(areas), bestSize = Infinity;
        for (let round = 0; round < ROUNDS; round++) {
            const { needs, scale } = arrange();
            const size = this.total.width * scale;
            if (size < bestSize) [best, bestSize] = [new Map(areas), size];
            for (const group of leaves) areas.set(group, areas.get(group)! * needs.get(group)! ** 0.6);
        }
        for (const [group, area] of best) areas.set(group, area);
        this.divide(areas, links);
        const { packings, scale } = arrange();
        for (const group of this.groups) {
            for (const key of ['x', 'y', 'width', 'height'] as const) group[key] *= scale;
            // That of a leaf was already counted with its nodes, which keep their size.
            if (group.children.length) group.header *= scale;
        }
        for (const group of leaves) {
            const { places, width, height } = packings.get(group)!, inner = this.inside(group);
            const spreadX = Math.max(1, Math.min(MAX_SPREAD, inner.width / width)), spreadY = Math.max(1, Math.min(MAX_SPREAD, inner.height / height));
            group.members.forEach((index, i) => {
                positions[3 * index] = inner.x + places[i][0] * spreadX;
                positions[3 * index + 1] = inner.y + places[i][1] * spreadY;
            });
        }
    }

    /** Room the cards of a group take, with what is around them. */
    private cardArea({ members }: Group, sizes: Size[]) {
        const gap = this.unit * CARD_GAP;
        return 1.5 * members.reduce((sum, index) => sum + (sizes[index].width + gap) * (sizes[index].height + gap), 0);
    }

    /** Where the content of a group goes, under its title. */
    private inside({ x, y, width, height, header }: Group): Box {
        const padding = this.unit * GROUP_PADDING;
        return { x, y: y + (header - padding) / 2, width: width - 2 * padding, height: height - padding - header };
    }

    /** Gives its box to every group: to each leaf about this area, and to the others what they contain. */
    private divide(areas: Map<Group, number>, links: Map<Group | null, Map<number, number>[]>) {
        const gap = this.unit * GROUP_GAP, padding = this.unit * GROUP_PADDING;
        const total = new Map(areas);
        for (const group of [...this.groups].reverse()) {
            if (!group.children.length) continue;
            const inner = group.children.reduce((sum, child) => sum + total.get(child)!, 0), side = Math.sqrt(inner);
            // Around a square, which is close enough: the next rounds correct it.
            total.set(group, (side + 2 * padding + gap) * (side * (1 + HEADER_SHARE) + padding + gap));
        }
        const height = Math.sqrt(this.roots.reduce((sum, root) => sum + total.get(root)!, 0) / ASPECT);
        this.total = { width: height * ASPECT, height };
        divideArea({ x: 0, y: 0, ...this.total }, this.roots, this.roots.map((root) => total.get(root)!), links.get(null)!, 2 * gap);
        for (const group of this.groups) {
            const { children } = group;
            group.header = Math.max(this.unit * MIN_HEADER, children.length ? group.height * HEADER_SHARE : 0);
            if (children.length) divideArea(this.inside(group), children, children.map((child) => total.get(child)!), links.get(group)!, gap);
        }
    }

    /** Arranges the nodes of a group for a given shape: the most general one first, then those linked to it around. */
    private packer({ members }: Group, sizes: Size[]) {
        const placeOf = new Map(members.map((index, i) => [index, i]));
        const links = members.map((index) => this.neighbors[index].flatMap((other) => placeOf.get(other) ?? []));
        const order = new Set<number>();
        for (const root of [...members].sort((a, b) => this.importance(b) - this.importance(a))) {
            order.add(placeOf.get(root)!);
            // Also visits what is added on the way.
            for (const i of order) for (const other of links[i]) order.add(other);
        }
        const known = new Map<number, Packing>();
        return (aspect: number) => {
            // Close shapes have the same arrangement: otherwise, each correction would call for another.
            const step = Math.round(Math.log2(aspect) * 3);
            let packing = known.get(step);
            if (!packing) {
                const boxes = members.map((index) => ({ x: 0, y: 0, ...sizes[index] }));
                const size = packBoxes(boxes, links, this.unit * CARD_GAP, order, 2 ** (step / 3));
                known.set(step, (packing = { ...size, places: boxes.map(({ x, y }) => [x, y]) }));
            }
            return packing;
        };
    }

    /** Number of links between groups that have the same parent. */
    private linksBetween(groups: Group[]) {
        const placeOf = new Map(groups.flatMap((group, g) => group.members.map((index) => [index, g])));
        const links = groups.map(() => new Map<number, number>());
        for (let i = 0; i < this.ends.length; i += 2) {
            const a = placeOf.get(this.ends[i]), b = placeOf.get(this.ends[i + 1]);
            if (a === undefined || b === undefined || a === b) continue;
            links[a].set(b, (links[a].get(b) ?? 0) + 1);
            links[b].set(a, (links[b].get(a) ?? 0) + 1);
        }
        return links;
    }
}
