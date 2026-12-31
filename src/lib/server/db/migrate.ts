import type { Client, Transaction } from '@libsql/client';
import { configurationIds, getDefinition, pickSettings } from '../../configurations';

export const positionsTable = (table: string) => `"${table}_Positions"`;
export const settingsTable = (table: string) => `"${table}_Settings"`;

type Reader = Pick<Client, 'execute'>;

async function readSchema(db: Reader) {
    const tables = (await db.execute(`SELECT name FROM sqlite_master WHERE type = 'table'`)).rows.map((row) => String(row.name));
    const nodeColumns = (await db.execute(`PRAGMA table_info("Nodes")`)).rows.map((row) => String(row.name));
    return { tables, oldAxes: ['x', 'y', 'z'].filter((axis) => nodeColumns.includes(axis)) };
}

function expectedTables() {
    return configurationIds.flatMap((id) => {
        const { table, axes } = getDefinition(id);
        return [...(axes.length ? [`${table}_Positions`] : []), `${table}_Settings`];
    });
}

/**
 * Creates the missing tables of the configurations. In the databases where the positions were
 * columns of Nodes, and the settings of every view a single row, moves them to these tables.
 * Does everything or nothing, and does not write when there is nothing to do.
 */
export async function prepareDatabase(client: Client): Promise<boolean> {
    const isReady = ({ tables, oldAxes }: Awaited<ReturnType<typeof readSchema>>) =>
        !oldAxes.length && !tables.includes('Settings') && expectedTables().every((name) => tables.includes(name));
    if (isReady(await readSchema(client))) return false;

    const tx = await client.transaction('write');
    try {
        const { tables, oldAxes } = await readSchema(tx);
        for (const id of configurationIds) {
            const { table, axes } = getDefinition(id);
            if (axes.length) await tx.execute(
                `CREATE TABLE IF NOT EXISTS ${positionsTable(table)} (node integer PRIMARY KEY NOT NULL, ${axes.map((axis) => `${axis} real NOT NULL`).join(', ')})`);
            await tx.execute(`CREATE TABLE IF NOT EXISTS ${settingsTable(table)} (name text PRIMARY KEY NOT NULL, value real NOT NULL)`);
        }
        if (oldAxes.length) await movePositions(tx, oldAxes);
        if (tables.includes('Settings')) await moveSettings(tx);
        await tx.commit();
        return true;
    } finally {
        tx.close(); // rolls back what was not committed
    }
}

async function movePositions(tx: Transaction, oldAxes: string[]) {
    const count = async (query: string) => Number((await tx.execute(`SELECT count(*) AS n FROM ${query}`)).rows[0].n);
    for (const id of configurationIds) {
        const { table, axes } = getDefinition(id);
        if (!axes.length || !axes.every((axis) => oldAxes.includes(axis))) continue;
        const known = axes.map((axis) => `${axis} IS NOT NULL`).join(' AND ');
        await tx.execute(`INSERT OR IGNORE INTO ${positionsTable(table)} (node, ${axes.join(', ')}) SELECT id, ${axes.join(', ')} FROM Nodes WHERE ${known}`);
        const missing = await count(`Nodes WHERE ${known} AND id NOT IN (SELECT node FROM ${positionsTable(table)})`);
        if (missing) throw new Error(`${missing} positions were not copied to ${table}`);
    }
    for (const axis of oldAxes) await tx.execute(`ALTER TABLE Nodes DROP COLUMN ${axis}`);
}

async function moveSettings(tx: Transaction) {
    const [row] = (await tx.execute(`SELECT value FROM Settings WHERE name = 'graph'`)).rows;
    const old = row ? JSON.parse(String(row.value)) : {};
    for (const id of configurationIds) {
        const definition = getDefinition(id);
        const values = pickSettings(definition, {
            ...old.params,
            nodeSize: old.scaling?.[id]?.baseSize,
            levelMultiplier: old.scaling?.[id]?.levelMultiplier,
            textDistance: old.simpleDistance,
            visibleDistance: old.hiddenDistance
        });
        for (const [name, value] of Object.entries(values))
            await tx.execute({ sql: `INSERT OR IGNORE INTO ${settingsTable(definition.table)} (name, value) VALUES (?, ?)`, args: [name, value] });
    }
    await tx.execute(`DROP TABLE Settings`);
}
