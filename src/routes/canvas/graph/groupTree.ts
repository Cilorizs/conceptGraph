import { buildAdjacency, findCommunities } from './communities';

export type GroupNode = {
    /** Node that gives its name to the group, or -1 for the nodes linked to almost nothing. */
    hub: number;
    members: number[];
    /** The subgroups, which share all the members, or nothing when the group is small. */
    children: GroupNode[];
};

export type GroupOptions = {
    /** A group with more nodes is divided. */
    maxMembers: number;
    /** How many groups can be inside each other. */
    maxDepth: number;
    /** Whether a node has a text that can name its group. By default, all do. */
    canName?: (index: number) => boolean;
};

/** More groups side by side are gathered into larger ones. */
const MAX_SIBLINGS = 7;
/** A smaller group is not worth a frame: it joins the one it is the most linked to. */
const minMembersFor = (maxMembers: number) => Math.min(5, Math.max(2, Math.ceil(maxMembers / 4)));

/** A group before it has a name. */
type Part = { members: number[]; children: Part[]; isIsolated?: boolean };

/** Divides the graph into groups of closely linked nodes, and these into subgroups. */
export function buildGroupTree(levels: number[], ends: ArrayLike<number>, { maxMembers, maxDepth, canName = () => true }: GroupOptions): GroupNode[] {
    const count = levels.length, minMembers = minMembersFor(maxMembers);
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
        for (const small of parts.filter((part) => part.length < minMembers).sort((a, b) => a.length - b.length)) {
            const p = partOf[small[0]];
            if (parts[p].length >= minMembers) continue; // others joined it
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

    /** Gathers the parts that are closely linked, until there are few enough to be seen at once. */
    const gather = (parts: Part[]): Part[] => {
        while (parts.length > MAX_SIBLINGS) {
            parts.forEach((part, p) => part.members.forEach((index) => (partOf[index] = p)));
            const partEnds: number[] = [];
            for (const { members } of parts) for (const index of members) for (const other of neighbors[index])
                if (index < other && partOf[other] >= 0 && partOf[index] !== partOf[other]) partEnds.push(partOf[index], partOf[other]);
            for (const { members } of parts) for (const index of members) partOf[index] = -1;
            const themes = findCommunities(parts.length, partEnds);
            if (themes.length < 2 || themes.length === parts.length) break;
            parts = themes.map((theme) => theme.length === 1 ? parts[theme[0]]
                : { members: theme.flatMap((p) => parts[p].members), children: theme.map((p) => parts[p]) });
        }
        return parts;
    };

    const split = (members: number[], isWhole = false): Part[] => {
        const { parts, isolated } = divide(members);
        if (parts.length + (isolated.length ? 1 : 0) < 2 && !isWhole) return [];
        const groups = gather(parts.map((part) => ({ members: part, children: part.length > maxMembers ? split(part) : [] })));
        if (isolated.length) groups.push({ members: isolated, children: [], isIsolated: true });
        return groups;
    };

    /** Gives a name to the groups, down to the deepest allowed. */
    const name = ({ members, children, isIsolated }: Part, depth: number, usedNames: Set<number>): GroupNode => {
        if (isIsolated) return { hub: -1, members, children: [] };
        // A subgroup does not repeat the name of the group around it.
        const named = members.filter(canName), unused = named.filter((index) => !usedNames.has(index));
        const hub = [unused, named, members].find(({ length }) => length)!.reduce((best, index) => (importance(index) > importance(best) ? index : best));
        const names = new Set([...usedNames, hub]);
        return { hub, members, children: depth < maxDepth ? children.map((child) => name(child, depth + 1, names)) : [] };
    };

    return split([...levels.keys()], true).map((part) => name(part, 1, new Set()));
}
