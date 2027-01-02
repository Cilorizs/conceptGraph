/** More pairs than this would be slow to walk, and unreadable. */
export const MAX_PAIRS = 400;

/** Distances from the source and to the target, and length of the shortest and longest paths to show. */
type Pair = { fromSource: Int32Array; toTarget: Int32Array; shortest: number; longest: number };

/** Distance in links from a node to the others, -1 for those that cannot be reached. */
function walk(start: number, neighbors: number[][], isAvoided: (index: number) => boolean): Int32Array {
    const distances = new Int32Array(neighbors.length).fill(-1);
    distances[start] = 0;
    const reached = [start];
    for (const index of reached)
        for (const other of neighbors[index]) {
            if (distances[other] >= 0 || isAvoided(other)) continue;
            distances[other] = distances[index] + 1;
            reached.push(other);
        }
    return distances;
}

/**
 * The shortest paths between each source and each target, and those at most `detour` steps longer.
 * No path goes twice through a node, which is only right up to a detour of 2.
 */
export class PathFinder {
    /** Nodes and links that are on a path, the links as `linkKey` writes them. */
    readonly nodes = new Set<number>();
    readonly links = new Set<number>();
    /** Length in links of the shortest path of each pair, for those that have one. */
    readonly lengths: number[] = [];
    private pairs: Pair[] = [];

    constructor(private neighbors: number[][], private sources: number[], private targets: number[], detour: number, avoided: ReadonlySet<number> = new Set()) {
        const ends = new Set([...sources, ...targets]);
        const isAvoided = (index: number) => avoided.has(index) && !ends.has(index);
        const fromSources = sources.map((source) => walk(source, neighbors, isAvoided));
        const toTargets = targets.map((target) => walk(target, neighbors, isAvoided));
        sources.forEach((_, i) => targets.forEach((target, j) => {
            const length = fromSources[i][target];
            if (length < 0) return;
            this.lengths.push(length);
            this.pairs.push({ fromSource: fromSources[i], toTarget: toTargets[j], shortest: length, longest: length + detour });
        }));
        for (const pair of this.pairs) this.eachLink(pair, (from, to) => {
            this.links.add(this.linkKey(from, to));
            this.nodes.add(from).add(to);
        });
    }

    /** The same in both directions. */
    linkKey(a: number, b: number) { return Math.min(a, b) * this.neighbors.length + Math.max(a, b); }

    /** The links of the paths that go through a node. */
    linksThrough(index: number): Set<number> {
        const links = new Set<number>();
        if (!this.nodes.has(index)) return links;
        const away = walk(index, this.neighbors, (other) => !this.nodes.has(other));
        for (const pair of this.pairs) {
            const { fromSource, toTarget, longest } = pair;
            this.eachLink(pair, (from, to) => {
                if (away[from] < 0 || away[to] < 0) return;
                const before = fromSource[from] + 1 + away[to] + toTarget[index], after = fromSource[index] + away[from] + 1 + toTarget[to];
                if (Math.min(before, after) <= longest) links.add(this.linkKey(from, to));
            });
        }
        return links;
    }

    /** Distance of each node of the paths to the closest source. The targets are all in the last column. */
    columns(): Map<number, number> {
        const columns = new Map(this.sources.filter((index) => this.nodes.has(index)).map((index) => [index, 0]));
        const targets = new Set(this.targets);
        const reached = [...columns.keys()];
        let last = 0;
        for (const index of reached)
            for (const other of this.neighbors[index]) {
                if (columns.has(other) || !this.links.has(this.linkKey(index, other))) continue;
                columns.set(other, columns.get(index)! + 1);
                reached.push(other);
                if (!targets.has(other)) last = Math.max(last, columns.get(other)!);
            }
        for (const target of targets) if (columns.has(target)) columns.set(target, last + 1);
        return columns;
    }

    /** Calls `found` for each link of the paths of a pair, in the direction of the path. */
    private eachLink({ fromSource, toTarget, shortest, longest }: Pair, found: (from: number, to: number) => void) {
        const { neighbors } = this;
        for (let from = 0; from < neighbors.length; from++) {
            if (fromSource[from] < 0 || toTarget[from] < 0 || toTarget[from] === 0 || fromSource[from] + toTarget[from] > longest) continue;
            for (const to of neighbors[from]) {
                if (fromSource[to] <= 0 || toTarget[to] < 0) continue;
                const length = fromSource[from] + 1 + toTarget[to];
                if (length > longest) continue;
                // Two steps too many may be a step to a node and back, which is not a path.
                if (length === shortest + 2 && !(
                    (fromSource[from] === 0 || neighbors[from].some((before) => before !== to && fromSource[before] === fromSource[from] - 1)) &&
                    (toTarget[to] === 0 || neighbors[to].some((after) => after !== from && toTarget[after] === toTarget[to] - 1)))) continue;
                found(from, to);
            }
        }
    }
}
