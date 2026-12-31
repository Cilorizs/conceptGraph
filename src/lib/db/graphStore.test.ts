import initSqlJs, { type Database } from 'sql.js';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { DEFAULT_STYLE } from './classStyle';
import { savePositions } from './configurationStore';
import { applyModification, createTables, loadGraph, type Modification } from './graphStore';
import { checkDatabase } from './migrate';

const SQL = await initSqlJs();
let db: Database;
const modification = (changes: { [Key in keyof Modification]?: Partial<Modification[Key]> }): Modification => ({
    nodes: { add: [], modify: [], remove: [], ...changes.nodes },
    links: { add: [], modify: [], remove: [], ...changes.links },
    classes: { add: [], modify: [], remove: [], ...changes.classes }
});

beforeEach(() => {
    db = new SQL.Database();
    createTables(db);
});
afterEach(() => db.close());

test('a new database is valid, empty and ready for a first node', () => {
    checkDatabase(db);
    const graph = loadGraph(db);
    expect(graph).toMatchObject({ nodes: [], links: [], sqliteSequence: [{ seq: 0 }] });
    expect(graph.classes.map(({ name }) => name)).toContain('default');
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
    const A = { ...DEFAULT_STYLE, borderWidth: 5, position: 8 }, B = { ...DEFAULT_STYLE, background: '#12345680', position: 9 };
    applyModification(db, modification({ classes: { add: ['a', 'b'] } }));
    applyModification(db, modification({ classes: { modify: [{ formerName: 'a', name: 'b', ...A }, { formerName: 'b', name: 'a', ...B }] } }));
    expect(loadGraph(db).classes.slice(-2)).toEqual([{ name: 'b', ...A }, { name: 'a', ...B }]);
});

test('a created class can take the name of a deleted or renamed one, and be saved twice', () => {
    const style = (borderWidth: number) => ({ ...DEFAULT_STYLE, borderWidth, position: 10 + borderWidth });
    const changes = modification({ classes: {
        remove: ['q'], add: ['new 1', 'new 2'],
        modify: [{ formerName: 'main', name: 'other', ...style(1) }, { formerName: 'new 1', name: 'main', ...style(2) }, { formerName: 'new 2', name: 'q', ...style(3) }]
    } });
    const others = ['default', 'lv5', 'lv6', 'bigMain', 'up', 'lv7'];
    applyModification(db, changes);
    const changed = () => loadGraph(db).classes.filter(({ name }) => !others.includes(name)).map(({ name, borderWidth }) => [name, borderWidth]);
    expect(changed()).toEqual([['other', 1], ['main', 2], ['q', 3]]);
    const recreated = modification({ classes: { remove: ['q'], add: ['new 2'], modify: [{ formerName: 'new 2', name: 'q', ...style(3) }] } });
    applyModification(db, recreated);
    expect(changed()).toEqual([['other', 1], ['main', 2], ['q', 3]]);
});

test('the classes keep the order chosen by the user', () => {
    const [first, second, ...others] = loadGraph(db).classes;
    const modify = [second, first].map((cls, position) => ({ ...cls, position, formerName: cls.name }));
    applyModification(db, modification({ classes: { modify } }));
    expect(loadGraph(db).classes.map(({ name }) => name)).toEqual([second, first, ...others].map(({ name }) => name));
});
