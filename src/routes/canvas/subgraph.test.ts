import { beforeEach, expect, test, vi } from 'vitest';
import { global } from '../global.svelte';
import { reveal } from './nodeFilters';
import { getSubgraphOfNode, getSubgraphOfNodes, hideSubgraph, refreshSubgraph, setSubgraphAlone, setSubgraphDepth, showSubgraph } from './subgraph';

const node = (id: number, lvl: number) => ({ id, lvl }) as any;
const link = (source: any, target: any) => ({ source, target, type: '', data: '' });
const ids = (nodes: { id: number }[]) => nodes.map((n) => n.id).sort((a, b) => a - b);

test('wide: goes through lower levels only, but keeps the border nodes', () => {
    const [a, b, c, d, e] = [node(1, 5), node(2, 3), node(3, 7), node(4, 1), node(5, 2)];
    const links = [link(a, b), link(b, c), link(d, b), link(c, e)];

    const subgraph = getSubgraphOfNode(a, 'wide', links);

    expect(ids(subgraph.nodes)).toEqual([1, 2, 3, 4]);
    expect(new Set(subgraph.links)).toEqual(new Set(links.slice(0, 3)));
});

test('wide: ends on cycles and self links', () => {
    const [a, b, c] = [node(1, 5), node(2, 3), node(3, 3)];
    const links = [link(a, b), link(b, c), link(c, a), link(b, b)];

    const subgraph = getSubgraphOfNode(a, 'wide', links);

    expect(ids(subgraph.nodes)).toEqual([1, 2, 3]);
    expect(subgraph.links).toHaveLength(4);
});

// 1 and 2 are two concepts of the same level, linked by the small node 5. 3 is above both.
const [top, first, second, middle, shared, low, side, far] =
    [node(3, 9), node(1, 7), node(2, 7), node(4, 5), node(5, 2), node(6, 3), node(7, 3), node(8, 1)];
const graph = [link(top, first), link(top, second), link(first, middle), link(shared, middle), link(second, shared), link(middle, low), link(low, side), link(side, far)];

test('below: only keeps what is lower, even next to the start', () => {
    const peer = node(9, 7), subgraph = getSubgraphOfNode(first, 'below', [...graph, link(first, peer)]);
    expect(ids(subgraph.nodes)).toEqual([1, 4, 5, 6]);
    expect(subgraph.links).toEqual([graph[2], graph[3], graph[5]]);
});

test('neighbors: never goes up, but keeps the direct neighbors', () => {
    const subgraph = getSubgraphOfNode(first, 'neighbors', graph);
    expect(ids(subgraph.nodes)).toEqual([1, 3, 4, 5, 6]);
    expect(subgraph.links).toEqual([graph[0], graph[2], graph[3], graph[5]]);
});

test('level: also goes through nodes of the same level', () => {
    expect(ids(getSubgraphOfNode(first, 'level', graph).nodes)).toEqual([1, 3, 4, 5, 6, 7, 8]);
});

test('level: goes below the neighbors of the same level as the start, but not to their own', () => {
    const [start, peer, child, next, parent] = [node(1, 6), node(2, 6), node(3, 4), node(4, 6), node(5, 8)];
    const links = [link(start, peer), link(peer, child), link(peer, next), link(peer, parent)];
    expect(ids(getSubgraphOfNode(start, 'level', links).nodes)).toEqual([1, 2, 3]);
});

test('wide: finds the concept of the same level linked by smaller nodes', () => {
    expect(ids(getSubgraphOfNode(first, 'wide', graph).nodes)).toContain(2);
});

test('below: shows the links between two nodes reached separately', () => {
    const [a, b, c] = [node(1, 5), node(2, 3), node(3, 3)];
    const links = [link(a, b), link(a, c), link(b, c)];
    expect(getSubgraphOfNode(a, 'below', links).links).toEqual(links);
});

test('depth: stops after this number of links, by the shortest way', () => {
    const [a, b, c, d, e] = [node(1, 9), node(2, 7), node(3, 5), node(4, 3), node(5, 1)];
    // From a to d, in one link or in three.
    const links = [link(a, b), link(b, c), link(c, d), link(a, d), link(d, e)];
    expect(ids(getSubgraphOfNode(a, 'below', links, 1).nodes)).toEqual([1, 2, 4]);
    expect(ids(getSubgraphOfNode(a, 'below', links, 2).nodes)).toEqual([1, 2, 3, 4, 5]);
    expect(getSubgraphOfNode(a, 'below', links, 1).links).toEqual([links[0], links[3]]);
});

test('depth: applies to the other modes, and leaves no link to a node that is not shown', () => {
    expect(ids(getSubgraphOfNode(first, 'neighbors', graph, 1).nodes)).toEqual([1, 3, 4]);
    for(const mode of ['below', 'neighbors', 'level', 'wide'] as const)
        for(const depth of [1, 2, 3, Infinity]){
            const { nodes, links } = getSubgraphOfNode(first, mode, graph, depth);
            expect(links.every(({ source, target }) => nodes.includes(source) && nodes.includes(target))).toBe(true);
        }
});

test('puts several subgraphs together, without repeating what they share', () => {
    const subgraph = getSubgraphOfNodes([first, second], 'below', graph);
    expect(ids(subgraph.nodes)).toEqual([1, 2, 4, 5, 6]);
    expect(subgraph.links).toHaveLength(new Set(subgraph.links).size);
});

beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    global.data = { nodes: [top, first, second, middle, shared, low, side, far], links: graph, classes: [], database: { id: 'x' } } as any;
    global.subgraphStarts = [];
    global.subgraphNodes = null;
    global.subgraphDepth = Infinity;
    global.isSubgraphAlone = false;
    global.selectedNode.sources.clear();
});
const alone = () => global.subgraphNodes && [...global.subgraphNodes].sort((a, b) => a - b);
const select = (...nodes: any[]) => {
    global.selectedNode.sources.clear();
    for (const { id } of nodes) global.selectedNode.sources.add(global.data.nodes.find((node) => node.id === id)!);
};

test('hides or fades the rest, also once shown', () => {
    select(first);
    showSubgraph();
    expect([alone(), global.subgraphStarts]).toEqual([null, [1]]);
    setSubgraphAlone(true);
    expect(alone()).toEqual([1, 4, 5, 6]);
    setSubgraphDepth(1);
    expect(alone()).toEqual([1, 4]);
    setSubgraphAlone(false);
    expect([alone(), global.subgraphStarts]).toEqual([null, [1]]);
    expect([hideSubgraph(), hideSubgraph()]).toEqual([true, false]);
});

test('keeps the nodes that were unlinked or added, until asked again', () => {
    global.isSubgraphAlone = true;
    select(first);
    showSubgraph();
    global.data.links = global.data.links.filter(({ target }) => target.id !== 6);
    global.data.nodes.push(node(9, 1));
    reveal([global.data.nodes.at(-1)!]);
    refreshSubgraph();
    expect(alone()).toEqual([1, 4, 5, 6, 9]);
    setSubgraphDepth(2);
    expect(alone()).toEqual([1, 4, 5, 9]); // the added one only
    showSubgraph();
    expect(alone()).toEqual([1, 4, 5]);
});

test('shows everything once all the starts are deleted', () => {
    global.isSubgraphAlone = true;
    select(first, second);
    showSubgraph();
    global.data.nodes = global.data.nodes.filter(({ id }) => id !== 1);
    refreshSubgraph();
    expect(alone()).toEqual([1, 2, 4, 5, 6]);
    global.data.nodes = global.data.nodes.filter(({ id }) => id !== 2);
    refreshSubgraph();
    expect(alone()).toBe(null);
});
