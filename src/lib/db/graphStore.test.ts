import { readdirSync, readFileSync } from 'node:fs';
import initSqlJs, { type Database } from 'sql.js';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { DEFAULT_STYLE } from './classStyle';
import { savePositions } from './configurationStore';
import { applyModification, createTables, loadGraph, type Modification } from './graphStore';
import { examples } from '../examples';
import { checkDatabase, prepareDatabase } from './migrate';

const SQL = await initSqlJs();
let db: Database;
const modification = (changes: { [Key in keyof Modification]?: Partial<Modification[Key]> }): Modification => ({
    nodes: { add: [], modify: [], remove: [], ...changes.nodes },
    links: { add: [], modify: [], remove: [], ...changes.links },
    classes: { add: [], modify: [], remove: [], ...changes.classes }
});

const addClasses = (...names: string[]) => applyModification(db, modification({ classes: {
    add: names, modify: names.map((name, i) => ({ ...DEFAULT_STYLE, name, formerName: name, position: i + 1 }))
} }));

beforeEach(() => {
    db = new SQL.Database();
    createTables(db);
});
afterEach(() => db.close());

test('a new database is valid, empty and ready for a first node', () => {
    checkDatabase(db);
    const graph = loadGraph(db);
    expect(graph).toMatchObject({ nodes: [], links: [], sqliteSequence: [{ seq: 0 }] });
    expect(graph.classes.map(({ name }) => name)).toEqual(['default']);
});

test('every database of the site is offered as an example', () => {
    expect(examples.map(({ file }) => file).sort()).toEqual(readdirSync('static').filter((name) => name.endsWith('.db')).sort());
});

test.each(examples)('the example $file can be opened', ({ file }) => {
    const example = new SQL.Database(readFileSync(`static/${file}`));
    checkDatabase(example);
    prepareDatabase(example);
    expect(loadGraph(example).nodes.length).toBeGreaterThan(100);
    example.close();
});

test('the changes survive an export, and can be applied twice', () => {
    const node = { id: 2, type: 'md' as const, data: "l'été", lvl: 5, class: 'main' };
    const changes = modification({ nodes: { add: [1, 2, 3], modify: [node] }, links: { add: ['1,2', '2,3'], remove: ['2,3'] } });
    applyModification(db, changes);
    applyModification(db, changes);

    const copy = new SQL.Database(db.export());
    const graph = loadGraph(copy);
    copy.close();
    expect(graph.nodes).toEqual([
        { id: 1, type: 'text', data: '', lvl: 4, class: 'default' }, node, { id: 3, type: 'text', data: '', lvl: 4, class: 'default' }]);
    expect(graph.links).toEqual([{ source: 1, target: 2, type: 'text', data: '' }]);
    expect(graph.sqliteSequence).toEqual([{ seq: 3 }]);
});

test('a deleted node leaves no position, and its id is not used again', () => {
    applyModification(db, modification({ nodes: { add: [1, 2] } }));
    savePositions(db, '2d', [[1, 10, 20], [2, 30, 40]]);
    applyModification(db, modification({ nodes: { remove: [2] } }));
    expect(loadGraph(db).configurations['2d'].positions).toEqual([[1, 10, 20]]);
    expect(loadGraph(db).sqliteSequence).toEqual([{ seq: 2 }]);
});

test('two classes can swap their names', () => {
    const A = { ...DEFAULT_STYLE, borderWidth: 5, position: 8 }, B = { ...DEFAULT_STYLE, background: '#12345680', borderRadius: 60, position: 9 };
    applyModification(db, modification({ classes: { add: ['a', 'b'] } }));
    applyModification(db, modification({ classes: { modify: [{ formerName: 'a', name: 'b', ...A }, { formerName: 'b', name: 'a', ...B }] } }));
    expect(loadGraph(db).classes.slice(-2)).toEqual([{ name: 'b', ...A }, { name: 'a', ...B }]);
});

test('a created class can take the name of a deleted or renamed one, and be saved twice', () => {
    addClasses('main', 'q');
    const style = (borderWidth: number) => ({ ...DEFAULT_STYLE, borderWidth, position: 10 + borderWidth });
    const changes = modification({ classes: {
        remove: ['q'], add: ['new 1', 'new 2'],
        modify: [{ formerName: 'main', name: 'other', ...style(1) }, { formerName: 'new 1', name: 'main', ...style(2) }, { formerName: 'new 2', name: 'q', ...style(3) }]
    } });
    applyModification(db, changes);
    const changed = () => loadGraph(db).classes.filter(({ name }) => name !== 'default').map(({ name, borderWidth }) => [name, borderWidth]);
    expect(changed()).toEqual([['other', 1], ['main', 2], ['q', 3]]);
    const recreated = modification({ classes: { remove: ['q'], add: ['new 2'], modify: [{ formerName: 'new 2', name: 'q', ...style(3) }] } });
    applyModification(db, recreated);
    expect(changed()).toEqual([['other', 1], ['main', 2], ['q', 3]]);
});

test('the classes keep the order chosen by the user', () => {
    addClasses('a', 'b');
    const [first, second] = loadGraph(db).classes;
    const modify = [second, first].map((cls, position) => ({ ...cls, position, formerName: cls.name }));
    applyModification(db, modification({ classes: { modify } }));
    expect(loadGraph(db).classes.map(({ name }) => name)).toEqual(['a', 'default', 'b']);
});

test.each([
    ['a trigger', `CREATE TRIGGER t AFTER UPDATE ON Nodes BEGIN DELETE FROM Links; END`, 'autre chose que des données'],
    ['a view', `CREATE VIEW v AS SELECT 1`, 'autre chose que des données'],
    ['a view in place of a table', `DROP TABLE Links; CREATE VIEW Links AS SELECT 1 source, 2 target, '' type, '' data`, 'autre chose que des données'],
    ['a missing table', `DROP TABLE Links`, 'table Links'],
    ['links to nowhere', `INSERT INTO Links VALUES ('x', 1, 'text', '')`, 'extrémité'],
    ['two nodes with the same id', `DROP TABLE Nodes; CREATE TABLE Nodes (id, type, data, lvl, class); INSERT INTO Nodes (id) VALUES (1), (1)`, 'double']
])('refuses a file with %s', (_, sql, reason) => {
    db.run(sql);
    expect(() => checkDatabase(db)).toThrow(reason);
});

test('what a file holds in place of the expected values is replaced', () => {
    db.run(`INSERT INTO Nodes (type, data, lvl, class) VALUES ('script', x'41', 'high', 3), ('md', 'a', 1e300, NULL)`);
    db.run(`UPDATE Classes SET background = 'url(https://example.com)', color = 'red} body{display:none', border_color = '#00F', border_width = '9px;x', border_radius = '9px;x' WHERE name = 'default'`);
    db.run(`INSERT OR REPLACE INTO View2D_Settings VALUES ('nodeSize', 1e12), ('background', 12.4)`);
    db.run(`INSERT INTO View2D_Positions VALUES (1, 'a', 2), (2, 3, 4)`);
    const { nodes, classes, configurations } = loadGraph(db);
    expect(nodes.map(({ type, lvl, class: name }) => [type, lvl, name])).toEqual([['text', null, '3'], ['md', Number.MAX_SAFE_INTEGER, null]]);
    expect(typeof nodes[0].data).toBe('string');
    expect(classes.find(({ name }) => name === 'default')).toMatchObject({ background: '#ffffffff', color: '#000000', borderColor: '#0000ff', borderWidth: 0, borderRadius: 20 });
    expect(configurations['2d'].settings.nodeSize).toBeLessThan(1e6);
    expect(configurations['2d'].settings.background).toBe(12);
    expect(configurations['2d'].positions).toEqual([[2, 3, 4]]);
});
