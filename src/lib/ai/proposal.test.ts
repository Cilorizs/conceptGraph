import { expect, test } from 'vitest';
import { NEW_CLASS_STYLE } from '$lib/db/classStyle';
import type { Node } from '$lib/db/schema';
import { buildMessage, buildSystem } from './prompt';
import { readProposal } from './proposal';

const known = { nodes: [{ id: 1, type: 'md' }, { id: 2, type: 'text' }, { id: 3, type: 'img' }] as Node[], classNames: ['default'] };
const empty = { classes: [], add: [], update: [], remove: [], link: [], unlink: [], message: '' };
const read = (answer: object) => readProposal(JSON.stringify({ ...empty, ...answer }), known);
const added = (id: string, other = {}) => ({ id, type: 'md', level: 2, class: 'default', text: 'a', ...other });
const updated = (id: string, other = {}) => ({ id, type: null, level: null, class: null, text: null, ...other });

test('reads new nodes and their links', () => {
    const { add, link } = read({ add: [added('n1')], link: [{ from: '1', to: 'n1' }, { from: 'n1', to: 'n1' }] });
    expect(add).toEqual([{ name: 'n1', type: 'md', lvl: 2, class: 'default', data: 'a' }]);
    expect(link).toEqual([[1, 'n1']]); // not to itself
});

test('only keeps what changes in a node', () => {
    expect(read({ update: [updated('1', { level: 0 }), updated('2', { text: '' })] }).update).toEqual([{ id: 1, changes: { lvl: 0 } }, { id: 2, changes: { data: '' } }]);
});

test('never changes the file of an image', () => {
    expect(read({ update: [updated('3', { type: 'md', text: 'a', level: 5 })] }).update).toEqual([{ id: 3, changes: { lvl: 5 } }]);
});

test('creates the classes that do not exist, with safe colors', () => {
    const { classes } = read({
        classes: [{ name: 'default', background: '#000000', color: '#000000', borderColor: '#000000' }, { name: 'titre', background: 'red;}', color: '#112233', borderColor: '#445566' }],
        add: [added('n1', { class: 'titre' }), added('n2', { class: 'autre' })]
    });
    expect(classes.map(({ name }) => name)).toEqual(['titre', 'autre']);
    expect(classes[0].style).toMatchObject({ background: '#ffffffff', color: '#112233', borderColor: '#445566' });
    expect(classes[1].style).toEqual(NEW_CLASS_STYLE);
});

test('ignores the links removed with their node', () => {
    expect(read({ remove: ['1'], unlink: [{ from: '1', to: '2' }, { from: '2', to: '3' }] })).toMatchObject({ remove: [1], unlink: [[2, 3]] });
});

test.each([
    ['an unknown node', { update: [updated('9')] }],
    ['a link to an unknown node', { link: [{ from: '1', to: 'n9' }] }],
    ['a link to a removed node', { remove: ['1'], link: [{ from: '1', to: '2' }] }],
    ['a node both changed and removed', { remove: ['1'], update: [updated('1')] }],
    ['a new node with the id of another', { add: [added('n1'), added('n1')] }],
    ['a new node with the id of a former one', { add: [added('1')] }],
    ['a negative level', { add: [added('n1', { level: -1 })] }],
    ['a type that holds a file', { add: [added('n1', { type: 'img' })] }],
    ['a missing list', { remove: undefined }]
])('refuses the whole answer because of %s', (_, answer) => {
    expect(() => read(answer)).toThrow(/Le graphe n'a pas changé/);
});

test('refuses an answer that was cut', () => {
    expect(() => readProposal('{"classes":[', known)).toThrow(/incomplète/);
    expect(() => readProposal('', known)).toThrow(/incomplète/);
});

test('describes the graph, without the files it holds', () => {
    const node = (id: number, data: string): Node => ({ id, type: 'md', data, lvl: null, class: 'default' });
    const nodes = [node(1, 'un\ndeux'), node(2, 'FILE')];
    const message = buildMessage({ nodes, links: [{ source: nodes[0], target: nodes[1], type: '', data: '' }], classes: [], selected: [nodes[1]] }, ' Développe ', (text) => text.replace('FILE', 'nom'));
    expect(message).toContain('{"id":"1","type":"md","level":1,"class":"default","text":"un\\ndeux"}');
    expect(message).toContain('"text":"nom"');
    expect(message).toContain('1>2');
    expect(message).toContain('<selection>2</selection>');
    expect(message).toContain('<demande>\nDéveloppe\n</demande>');
});

test('puts the instructions of the user after the rules', () => {
    expect(buildSystem('Sois bref.')).toMatch(/Sois bref\.\n<\/consignes_de_l_utilisateur>$/);
    expect(buildSystem(' ')).not.toContain('<consignes');
});
