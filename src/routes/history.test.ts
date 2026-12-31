import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_STYLE } from '$lib/db/classStyle';
import { GraphHistory, type Setting } from './history.svelte';

const node = (id: number, changes = {}) => ({ id, type: 'text' as const, data: `node ${id}`, lvl: 1, class: 'a', ...changes });
const link = (source: number, target: number) => ({ source, target, type: 'text', data: '' });
const cls = (name: string, changes = {}) => ({ ...DEFAULT_STYLE, name, position: 0, ...changes });

let data: { nodes: ReturnType<typeof node>[]; links: any[]; classes: ReturnType<typeof cls>[]; settings: Setting[] };
let history: GraphHistory;
const labels = () => history.done.map(({ label }) => label);

beforeEach(() => {
    data = { nodes: [node(1), node(2), node(3)], links: [link(1, 2), link(2, 3)], classes: [cls('a'), cls('b')], settings: [{ id: '2d', key: 'theta', value: 0.9 }, { id: '3d', key: 'theta', value: 0.9 }] };
    history = new GraphHistory();
    history.start(data);
});

test('everything changed by an action is one entry', () => {
    data.nodes = data.nodes.filter(({ id }) => id !== 2);
    data.links = [];
    history.touch('nodes', 2);
    for (const key of ['1,2', '2,3']) history.touch('links', key);
    history.touch('nodes', 1); // touched but identical
    history.commit(data);
    expect(labels()).toEqual(["suppression d'un nœud"]);

    const entry = history.undo()!;
    expect([...entry.nodes]).toEqual([[2, { before: node(2), after: undefined }]]);
    expect([...entry.links.values()].map(({ before }) => before)).toEqual([link(1, 2), link(2, 3)]);
    expect(history.undo()).toBeUndefined();
    expect(history.redo()).toBe(entry);
    expect([history.done.length, history.undone.length]).toEqual([1, 0]);
});

test('the links may hold their nodes', () => {
    data.links = [{ ...link(1, 2), source: data.nodes[0], target: data.nodes[1] }, { ...link(1, 3), source: data.nodes[0], target: data.nodes[2] }];
    for (const key of ['1,2', '2,3', '1,3']) history.touch('links', key);
    history.commit(data);
    expect(labels()).toEqual(['changement de 2 liens']);
    expect(history.undo()!.links.has('1,2')).toBe(false);
});

const setLevel = (lvl: number, time: number) => {
    data.nodes[0].lvl = lvl;
    history.touch('nodes', 1);
    history.commit(data, time);
};

test('the moves of a slider are undone together, but not two gestures', () => {
    setLevel(2, 5000);
    setLevel(3, 5900);
    setLevel(4, 6800);
    setLevel(5, 9000);
    expect(labels()).toEqual(["niveau d'un nœud", "niveau d'un nœud"]);
    expect(history.undo()!.nodes.get(1)!.before!.lvl).toBe(4);
    expect(history.undo()!.nodes.get(1)!.before!.lvl).toBe(1);
    history.redo();
    setLevel(1, 9100); // not merged with what was just redone
    expect([labels().length, history.undone.length]).toEqual([2, 0]);
});

test('a gesture that ends where it began leaves nothing', () => {
    setLevel(2, 5000);
    setLevel(1, 5100);
    expect(history.done).toEqual([]);
});

test('a discarded entry can be neither undone nor redone', () => {
    setLevel(2, 5000);
    data.nodes.push(node(4, { data: '' }));
    history.touch('nodes', 4);
    history.commit(data, 9000);
    expect(history.discard()!.nodes.has(4)).toBe(true);
    data.nodes.pop();
    history.touch('nodes', 4);
    history.commit(data, 9100); // back to the known state
    expect(labels()).toEqual(["niveau d'un nœud"]);
    expect(history.undone).toEqual([]);
});

test('the first text of a node belongs to its creation', () => {
    data.nodes.push(node(4, { data: '' }));
    history.touch('nodes', 4);
    history.commit(data);
    for (const text of ['first', 'second']) {
        data.nodes[3].data = text;
        history.touch('nodes', 4);
        history.commit(data);
    }
    expect(labels()).toEqual(["ajout d'un nœud", "contenu d'un nœud"]);
    history.undo();
    expect(history.undo()!.nodes.get(4)).toEqual({ before: undefined, after: node(4, { data: 'first' }) });
});

test('names what happens to the classes, and compares with the state after an undo', () => {
    const commit = (...names: string[]) => { for (const name of names) history.touch('classes', name); history.commit(data); };
    data.classes[0].borderWidth = 9;
    commit('a');
    data.classes[1].name = 'c';
    commit('b', 'c');
    data.classes.forEach((c, i) => (c.position = 5 - i));
    commit('a', 'c');
    data.classes.pop();
    commit('c');
    expect(labels()).toEqual(['style de la classe « a »', 'nom de la classe « c »', 'ordre des classes', 'suppression de la classe « c »']);
    history.undo();
    data.classes.push(cls('c', { position: 4 }));
    commit('c'); // what the undo itself restored is not a change
    expect([labels().length, history.undone.length]).toEqual([3, 1]);
});

test('each setting is undone on its own, and by gesture', () => {
    const set = (index: number, value: number, time: number) => {
        data.settings = data.settings.map((setting, i) => (i === index ? { ...setting, value } : setting));
        history.touch('settings', `${data.settings[index].id} theta`);
        history.commit(data, time);
    };
    set(0, 1, 5000);
    set(0, 2, 5100);
    set(1, 3, 5200);
    setLevel(4, 5300);
    expect(labels()).toEqual(['réglage « Approximation » de la vue 2D', 'réglage « Approximation » de la vue 3D', "niveau d'un nœud"]);
    history.undo();
    history.undo();
    expect([...history.undo()!.settings.values()]).toEqual([{ before: { id: '2d', key: 'theta', value: 0.9 }, after: { id: '2d', key: 'theta', value: 2 } }]);
});

test('a setting shared by the views is one change, of no view', () => {
    data.settings = data.settings.map((setting) => ({ ...setting, key: 'theta', value: 2 }));
    for (const id of ['2d', '3d']) history.touch('settings', `${id} theta`);
    history.commit(data);
    expect(labels()).toEqual(['réglage « Approximation »']);
});
