import { expect, test } from 'vitest';
import { getSubgraphOfNode } from './subgraph';

const node = (id: number, lvl: number) => ({ id, lvl }) as any;
const link = (source: any, target: any) => ({ source, target, type: '', data: '' });
const ids = (nodes: { id: number }[]) => nodes.map((n) => n.id).sort((a, b) => a - b);

test('goes through lower levels only, but keeps the border nodes', () => {
    const [a, b, c, d, e] = [node(1, 5), node(2, 3), node(3, 7), node(4, 1), node(5, 2)];
    const links = [link(a, b), link(b, c), link(d, b), link(c, e)];

    const subgraph = getSubgraphOfNode(a, links);

    expect(ids(subgraph.nodes)).toEqual([1, 2, 3, 4]);
    expect(new Set(subgraph.links)).toEqual(new Set(links.slice(0, 3)));
});

test('ends on cycles and self links', () => {
    const [a, b, c] = [node(1, 5), node(2, 3), node(3, 3)];
    const links = [link(a, b), link(b, c), link(c, a), link(b, b)];

    const subgraph = getSubgraphOfNode(a, links);

    expect(ids(subgraph.nodes)).toEqual([1, 2, 3]);
    expect(subgraph.links).toHaveLength(4);
});
