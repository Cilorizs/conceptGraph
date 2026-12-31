import { buildAdjacency, findCommunities } from './communities';

export type GroupNode = {
    /** Node that gives its name to the group, or -1 for the nodes linked to almost nothing. */
    hub: number;
    members: number[];
    /** The subgroups, which share all the members, or nothing when the group is small. */
    children: GroupNode[];
};

/** A group with more nodes is divided. */
const MAX_UNDIVIDED = 30;
/** A smaller group is not worth a frame: it joins the one it is the most linked to. */
const MIN_MEMBERS = 5;
const MAX_DEPTH = 4;

/** Divides the graph into groups of closely linked nodes, and these into subgroups. */
export function buildGroupTree(levels: number[], ends: ArrayLike<number>): GroupNode[] {
    const count = levels.length;
    const neighbors = buildAdjacency(count, ends);
    // The most general node stands for the group.
    const importance = (index: number) => levels[index] * 1000 + neighbors[index].length;
    const partOf = new Int32Array(count).fill(-1);

    /** The communities among some nodes, without the smallest. Those linked to nothing else are apart. */
    const divide = (members: number[]) => {
        const local = new Map(members.map((index, i) => [index, i]));
        const localEnds: number[] = [];
        for (const index of members) for (const other of neighbors[index])
            if (index < other && local.has(other)) localEnds.push(local.get(index)!, local.get(other)!);
        const parts = findCommunities(members.length, localEnds).map((part) => part.map((i) => members[i]));
        parts.forEach((part, p) => part.forEach((index) => (partOf[index] = p)));

        const isolated: number[] = [];
        for (const small of parts.filter((part) => part.length < MIN_MEMBERS).sort((a, b) => a.length - b.length)) {
            const p = partOf[small[0]];
            if (parts[p].length >= MIN_MEMBERS) continue; // others joined it
            const links = new Map<number, number>();
            for (const index of parts[p]) for (const other of neighbors[index])
                if (local.has(other) && partOf[other] !== p && partOf[other] >= 0) links.set(partOf[other], (links.get(partOf[other]) ?? 0) + 1);
            const [closest] = [...links].sort((a, b) => b[1] - a[1])[0] ?? [-1];
            for (const index of parts[p]) partOf[index] = closest;
            (closest < 0 ? isolated : parts[closest]).push(...parts[p]);
            parts[p] = [];
        }
        for (const index of members) partOf[index] = -1;
        return { parts: parts.filter((part) => part.length), isolated };
    };

    const build = (members: number[], depth: number, usedNames: Set<number>): GroupNode => {
        // A subgroup does not repeat the name of the group around it.
        const candidates = members.filter((index) => !usedNames.has(index));
        const hub = (candidates.length ? candidates : members).reduce((best, index) => (importance(index) > importance(best) ? index : best));
        return { hub, members, children: depth < MAX_DEPTH && members.length > MAX_UNDIVIDED ? split(members, depth + 1, new Set([...usedNames, hub])) : [] };
    };

    const split = (members: number[], depth: number, usedNames: Set<number>): GroupNode[] => {
        const { parts, isolated } = divide(members);
        if (parts.length + (isolated.length ? 1 : 0) < 2 && depth > 1) return [];
        const groups = parts.map((part) => build(part, depth, usedNames));
        if (isolated.length) groups.push({ hub: -1, members: isolated, children: [] });
        return groups;
    };

    return split([...levels.keys()], 1, new Set());
}
