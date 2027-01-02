import { is } from 'drizzle-orm';
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core';
import initSqlJs, { type Database } from 'sql.js';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { loadConfigurations, savePositions, saveSettings } from './configurationStore';
import { checkDatabase, prepareDatabase, query } from './migrate';
import * as schema from './schema';

const SQL = await initSqlJs();
let db: Database;
const rows = (sql: string) => query(db, sql);

beforeEach(() => {
    db = new SQL.Database();
    // The schema before the configurations were separated.
    db.run(`CREATE TABLE Nodes (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, type text NOT NULL, data text, lvl integer, class text, x real, y real, z real)`);
    db.run(`CREATE TABLE Settings (name text PRIMARY KEY NOT NULL, value text NOT NULL)`);
    db.run(`INSERT INTO Nodes VALUES (1, 'text', 'a', 3, 'main', 1.5, 2.5, 3.5), (2, 'md', 'b', 1, 'q', 4, 5, NULL), (3, 'text', 'c', 1, 'q', NULL, NULL, NULL)`);
    db.run(`INSERT INTO Settings VALUES ('graph', ?)`, [JSON.stringify({
        scaling: { '2d': { baseSize: 20, levelMultiplier: 1.5 }, '3d': { baseSize: 7, levelMultiplier: 2 } },
        params: { linkStrength: 3, theta: 'wrong' }, simpleDistance: 1000, hiddenDistance: 2000
    })]);
});

afterEach(() => db.close());

test('moves the positions and the settings to the tables of each configuration', () => {
    prepareDatabase(db);

    expect(rows('SELECT * FROM Nodes WHERE id = 1')).toEqual([{ id: 1, type: 'text', data: 'a', lvl: 3, class: 'main' }]);
    expect(loadConfigurations(db)).toEqual({
        '2d': { positions: [[1, 1.5, 2.5], [2, 4, 5]], settings: { nodeSize: 20, levelMultiplier: 1.5, linkStrength: 3 } },
        '3d': { positions: [[1, 1.5, 2.5, 3.5]], settings: { nodeSize: 7, levelMultiplier: 2, textDistance: 1000, visibleDistance: 2000, linkStrength: 3 } },
        levels: { positions: [], settings: {} },
        groups: { positions: [], settings: {} },
        tree: { positions: [], settings: {} },
        paths: { positions: [], settings: {} }
    });
    expect(rows('SELECT name FROM sqlite_sequence')).toEqual([{ name: 'Nodes' }]);

    const prepared = db.export();
    prepareDatabase(db);
    expect(db.export()).toEqual(prepared); // nothing left to do
});

test('replaces the CSS of the classes by one column for each property', () => {
    db.run(`CREATE TABLE Classes (name text NOT NULL, style text)`);
    db.run(`INSERT INTO Classes VALUES ('a', 'border:5px solid orange;\nbackground-color: #ffaf77; border-radius: 45px'), ('b', 'background-color : rgba(97,33,117,0.42); color: white;'), ('c', NULL)`);
    prepareDatabase(db);
    prepareDatabase(db);
    expect(rows('SELECT * FROM Classes')).toEqual([
        { name: 'a', background: '#ffaf77ff', color: '#000000', border_color: '#ffa500', border_width: 5, border_radius: 45, position: 0 },
        { name: 'b', background: '#6121756b', color: '#ffffff', border_color: '#000000', border_width: 0, border_radius: 20, position: 1 },
        { name: 'c', background: '#ffffffff', color: '#000000', border_color: '#000000', border_width: 0, border_radius: 20, position: 2 }
    ]);
});

test('each configuration saves its own positions and settings', () => {
    prepareDatabase(db);
    const before = loadConfigurations(db);

    savePositions(db, '2d', [[1, 10, 20], [3, 30, 40], [99, 0, 0]]);
    saveSettings(db, '2d', { nodeSize: 33, unknown: 1, theta: null });

    const after = loadConfigurations(db);
    expect(after['3d']).toEqual(before['3d']);
    expect(after.groups).toEqual(before.groups);
    expect(after['2d'].positions).toEqual([[1, 10, 20], [2, 4, 5], [3, 30, 40]]); // 99 is not a node
    expect(after['2d'].settings).toEqual({ ...before['2d'].settings, nodeSize: 33 });
    expect(() => savePositions(db, '3d', [[1, 2, 3]])).toThrow();
    expect(() => savePositions(db, 'groups', [[1]])).toThrow();
});

test('the schema used by drizzle-kit describes the tables created for the configurations', () => {
    prepareDatabase(db);
    const created = (rows(`SELECT name FROM sqlite_master WHERE type = 'table' AND (name LIKE '%\\_Positions' ESCAPE '\\' OR name LIKE '%\\_Settings' ESCAPE '\\')`)).map(({ name }) => String(name));
    const described = new Map(Object.values(schema).filter((value) => is(value, SQLiteTable)).map((table) => [getTableConfig(table).name, getTableConfig(table)]));
    for (const name of created) {
        const columns = rows(`PRAGMA table_info("${name}")`);
        expect(described.get(name)?.columns.map((column) => [column.name, column.getSQLType(), column.notNull])).toEqual(columns.map((c) => [c.name, String(c.type).toLowerCase(), Boolean(c.notnull)]));
    }
    expect([...described.keys()].filter((name) => /_(Positions|Settings)$/.test(name)).sort()).toEqual(created.sort());
});

test('refuses the files of other applications', () => {
    expect(() => checkDatabase(db)).toThrow('Links');
    db.run(`CREATE TABLE Links (source integer, target integer, type text, data text)`);
    db.run(`CREATE TABLE Classes (name text, style text)`);
    checkDatabase(db);
    expect(() => checkDatabase(new SQL.Database(new TextEncoder().encode('not a database '.repeat(100))))).toThrow();
});
