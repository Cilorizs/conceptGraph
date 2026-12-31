import { createClient, type Client } from '@libsql/client';
import { is } from 'drizzle-orm';
import { getTableConfig, SQLiteTable } from 'drizzle-orm/sqlite-core';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { loadConfigurations, savePositions, saveSettings } from './configurationStore';
import { prepareDatabase } from './migrate';
import * as schema from './schema';

let folder: string, client: Client;
const rows = async (sql: string) => (await client.execute(sql)).rows.map((row) => ({ ...row }));

beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), 'concept-'));
    client = createClient({ url: `file:${join(folder, 'test.db')}` });
    // The schema before the configurations were separated.
    await client.batch([
        `CREATE TABLE Nodes (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, type text NOT NULL, data text, lvl integer, class text, x real, y real, z real)`,
        `CREATE TABLE Settings (name text PRIMARY KEY NOT NULL, value text NOT NULL)`,
        `INSERT INTO Nodes VALUES (1, 'text', 'a', 3, 'main', 1.5, 2.5, 3.5), (2, 'md', 'b', 1, 'q', 4, 5, NULL), (3, 'text', 'c', 1, 'q', NULL, NULL, NULL)`,
        { sql: `INSERT INTO Settings VALUES ('graph', ?)`, args: [JSON.stringify({
            scaling: { '2d': { baseSize: 20, levelMultiplier: 1.5 }, '3d': { baseSize: 7, levelMultiplier: 2 } },
            params: { linkStrength: 3, theta: 'wrong' }, simpleDistance: 1000, hiddenDistance: 2000
        })] }
    ], 'write');
});

afterEach(() => {
    client.close();
    rmSync(folder, { recursive: true });
});

test('moves the positions and the settings to the tables of each configuration', async () => {
    expect(await prepareDatabase(client)).toBe(true);

    expect(await rows('SELECT * FROM Nodes WHERE id = 1')).toEqual([{ id: 1, type: 'text', data: 'a', lvl: 3, class: 'main' }]);
    expect(await loadConfigurations(client)).toEqual({
        '2d': { positions: [[1, 1.5, 2.5], [2, 4, 5]], settings: { nodeSize: 20, levelMultiplier: 1.5, linkStrength: 3 } },
        '3d': { positions: [[1, 1.5, 2.5, 3.5]], settings: { nodeSize: 7, levelMultiplier: 2, textDistance: 1000, visibleDistance: 2000, linkStrength: 3 } },
        groups: { positions: [], settings: {} },
        tree: { positions: [], settings: {} }
    });
    expect(await rows('SELECT name FROM sqlite_sequence')).toEqual([{ name: 'Nodes' }]);
    expect(await prepareDatabase(client)).toBe(false);
});

test('each configuration saves its own positions and settings', async () => {
    await prepareDatabase(client);
    const before = await loadConfigurations(client);

    await savePositions(client, '2d', [[1, 10, 20], [3, 30, 40], [99, 0, 0]]);
    await saveSettings(client, '2d', { nodeSize: 33, unknown: 1, theta: null });

    const after = await loadConfigurations(client);
    expect(after['3d']).toEqual(before['3d']);
    expect(after.groups).toEqual(before.groups);
    expect(after['2d'].positions).toEqual([[1, 10, 20], [2, 4, 5], [3, 30, 40]]); // 99 is not a node
    expect(after['2d'].settings).toEqual({ ...before['2d'].settings, nodeSize: 33 });
    await expect(savePositions(client, '3d', [[1, 2, 3]])).rejects.toThrow();
    await expect(savePositions(client, 'groups', [[1]])).rejects.toThrow();
});

test('the schema used by drizzle-kit describes the tables created for the configurations', async () => {
    await prepareDatabase(client);
    const created = (await rows(`SELECT name FROM sqlite_master WHERE type = 'table' AND (name LIKE '%\\_Positions' ESCAPE '\\' OR name LIKE '%\\_Settings' ESCAPE '\\')`)).map(({ name }) => String(name));
    const described = new Map(Object.values(schema).filter((value) => is(value, SQLiteTable)).map((table) => [getTableConfig(table).name, getTableConfig(table)]));
    for (const name of created) {
        const columns = await rows(`PRAGMA table_info("${name}")`);
        expect(described.get(name)?.columns.map((column) => [column.name, column.getSQLType(), column.notNull])).toEqual(columns.map((c) => [c.name, String(c.type).toLowerCase(), Boolean(c.notnull)]));
    }
    expect([...described.keys()].filter((name) => /_(Positions|Settings)$/.test(name)).sort()).toEqual(created.sort());
});
