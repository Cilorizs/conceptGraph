import { beforeEach, expect, test, vi } from 'vitest';
import { conceptGraph, global } from '../global.svelte';
import { isNodeHidden, restoreFilters, reveal, setHiddenClasses, setLevelRange } from './nodeFilters';

const node = (id: number, lvl: number | null, name = 'a') => ({ id, lvl, class: name }) as any;

beforeEach(() => {
    const stored = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) });
    global.data = {
        nodes: [node(1, null), node(2, 3), node(3, 5, 'b'), node(4, 8)], links: [],
        classes: [{ name: 'a' }, { name: 'b' }], database: { id: 'x' }
    } as any;
    global.selectedNode.sources.clear();
    restoreFilters();
});

const shown = () => global.data.nodes.filter((node) => !isNodeHidden(node)).map(({ id }) => id);

test('the filters of the levels and of the classes add up', () => {
    expect(shown()).toEqual([1, 2, 3, 4]);
    setLevelRange(3, 5);
    expect(shown()).toEqual([2, 3]);
    setHiddenClasses(['b']);
    expect(shown()).toEqual([2]);
});

test('an end that hides nothing has no limit', () => {
    setLevelRange(3, 8);
    expect(global.levelRange).toEqual({ min: 3, max: null });
    expect(isNodeHidden(node(5, 12))).toBe(false);
});

test('the hidden nodes are unselected', () => {
    const [low, , , high] = global.data.nodes;
    global.selectedNode.sources.add(low).add(high);
    setLevelRange(3, 8);
    expect([...global.selectedNode.sources].map(({ id }) => id)).toEqual([4]);
});

test('the filters come back with the same database only', () => {
    setLevelRange(3, 5);
    setHiddenClasses(['b']);
    restoreFilters();
    expect(shown()).toEqual([2]);
    global.data.database.id = 'y';
    restoreFilters();
    expect(shown()).toEqual([1, 2, 3, 4]);
    expect(conceptGraph.isFiltered(node(1, 1))).toBe(false);
});

test('reveal widens the range just enough', () => {
    setLevelRange(5, 5);
    reveal([node(5, 3)]);
    expect(global.levelRange).toEqual({ min: 3, max: 5 });
});

test('the subgraph shown alone adds up with the other filters, and comes back', () => {
    global.subgraphStarts = [2];
    global.subgraphNodes = new Set([2, 3]);
    setHiddenClasses(['b']);
    expect(shown()).toEqual([2]);
    restoreFilters();
    expect([shown(), global.subgraphStarts]).toEqual([[2], [2]]);
    global.data.nodes.splice(1, 1); // the start was deleted
    restoreFilters();
    expect(global.subgraphNodes).toBe(null);
});

test('reveal adds new nodes to the subgraph shown alone', () => {
    global.subgraphStarts = [2];
    global.subgraphAdded = [];
    global.subgraphNodes = new Set([2]);
    reveal([node(5, 3)]);
    expect([[...global.subgraphNodes], global.subgraphAdded]).toEqual([[2, 5], [5]]);
});
