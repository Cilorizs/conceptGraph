/** Undirected adjacency: for each node, the nodes it is linked to. */
export function buildAdjacency(count: number, ends: ArrayLike<number>): number[][] {
    const neighbors: number[][] = Array.from({ length: count }, () => []);
    for (let i = 0; i < ends.length; i += 2) {
        if (ends[i] === ends[i + 1]) continue;
        neighbors[ends[i]].push(ends[i + 1]);
        neighbors[ends[i + 1]].push(ends[i]);
    }
    return neighbors;
}

/**
 * Groups the nodes that are more linked together than with the rest (Louvain method).
 * A higher resolution gives smaller groups. The result only depends on the graph.
 */
export function findCommunities(count: number, ends: ArrayLike<number>, resolution = 1): number[][] {
    let members = Array.from({ length: count }, (_, i) => [i]);
    let weights: Map<number, number>[] = members.map(() => new Map());
    const degrees = new Float64Array(count);
    const connect = (map: Map<number, number>, to: number, weight: number) => map.set(to, (map.get(to) ?? 0) + weight);
    for (let i = 0; i < ends.length; i += 2) {
        const a = ends[i], b = ends[i + 1];
        if (a === b) continue;
        connect(weights[a], b, 1);
        connect(weights[b], a, 1);
        degrees[a]++;
        degrees[b]++;
    }
    const total = degrees.reduce((sum, degree) => sum + degree, 0);
    let degree: ArrayLike<number> = degrees;

    while (total > 0) {
        const size = members.length;
        const community = Array.from({ length: size }, (_, i) => i);
        const communityDegree = Float64Array.from(degree);
        let improved = false;
        for (let pass = 0, moved = true; moved && pass < 20; pass++) {
            moved = false;
            for (let i = 0; i < size; i++) {
                const toCommunity = new Map<number, number>();
                for (const [j, weight] of weights[i]) if (j !== i) connect(toCommunity, community[j], weight);
                const current = community[i];
                communityDegree[current] -= degree[i];
                const gain = (c: number) => (toCommunity.get(c) ?? 0) - (resolution * degree[i] * communityDegree[c]) / total;
                let best = current, bestGain = gain(current);
                for (const c of toCommunity.keys()) if (gain(c) > bestGain + 1e-9) [best, bestGain] = [c, gain(c)];
                communityDegree[best] += degree[i];
                if (best !== current) {
                    community[i] = best;
                    moved = improved = true;
                }
            }
        }
        if (!improved) break;

        // Every community becomes a single node of a smaller graph.
        const ids = new Map<number, number>();
        for (const c of community) if (!ids.has(c)) ids.set(c, ids.size);
        const nextMembers: number[][] = Array.from({ length: ids.size }, () => []);
        const nextWeights: Map<number, number>[] = nextMembers.map(() => new Map());
        const nextDegree = new Float64Array(ids.size);
        for (let i = 0; i < size; i++) {
            const c = ids.get(community[i])!;
            nextMembers[c].push(...members[i]);
            nextDegree[c] += degree[i];
            for (const [j, weight] of weights[i]) connect(nextWeights[c], ids.get(community[j])!, weight);
        }
        members = nextMembers;
        weights = nextWeights;
        degree = nextDegree;
    }
    return members;
}
