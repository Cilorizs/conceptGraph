import type { Client, InStatement } from '@libsql/client';
import { configurationIds, getDefinition, pickSettings, type ConfigurationId, type SavedConfiguration, type SavedPosition } from '../../configurations';
import { positionsTable, settingsTable } from './migrate';

const ROWS_PER_INSERT = 200;

export async function loadConfigurations(client: Client) {
    const entries = await Promise.all(configurationIds.map(async (id) => {
        const definition = getDefinition(id);
        const settings = await client.execute(`SELECT name, value FROM ${settingsTable(definition.table)}`);
        const positions = definition.axes.length
            ? (await client.execute(`SELECT node, ${definition.axes.join(', ')} FROM ${positionsTable(definition.table)}`)).rows : [];
        const saved: SavedConfiguration = {
            settings: pickSettings(definition, Object.fromEntries(settings.rows.map((row) => [row.name, row.value]))),
            positions: positions.map((row) => ['node', ...definition.axes].map((column) => Number(row[column])))
        };
        return [id, saved] as const;
    }));
    return Object.fromEntries(entries) as Record<ConfigurationId, SavedConfiguration>;
}

export async function savePositions(client: Client, id: ConfigurationId, positions: SavedPosition[]) {
    const { table, axes } = getDefinition(id);
    if (!axes.length) throw new Error(`The configuration ${id} has no positions`);
    if (!positions.every((row) => row.length === axes.length + 1 && row.every(Number.isFinite))) throw new Error('Invalid positions');

    const statements: InStatement[] = [];
    const values = `(${['node', ...axes].map(() => '?').join(', ')})`;
    for (let i = 0; i < positions.length; i += ROWS_PER_INSERT) {
        const rows = positions.slice(i, i + ROWS_PER_INSERT);
        statements.push({ sql: `INSERT OR REPLACE INTO ${positionsTable(table)} (node, ${axes.join(', ')}) VALUES ${rows.map(() => values).join(', ')}`, args: rows.flat() });
    }
    // The page may hold nodes that are not saved yet: another node could take their id.
    statements.push(`DELETE FROM ${positionsTable(table)} WHERE node NOT IN (SELECT id FROM Nodes)`);
    await client.batch(statements, 'write');
}

export async function saveSettings(client: Client, id: ConfigurationId, settings: unknown) {
    const definition = getDefinition(id);
    await client.batch(Object.entries(pickSettings(definition, settings)).map(([name, value]) => (
        { sql: `INSERT OR REPLACE INTO ${settingsTable(definition.table)} (name, value) VALUES (?, ?)`, args: [name, value] })), 'write');
}

/** The deleted nodes leave no position behind. */
export function deletePositionsStatements() {
    return configurationIds.map(getDefinition).filter(({ axes }) => axes.length)
        .map(({ table }) => `DELETE FROM ${positionsTable(table)} WHERE node NOT IN (SELECT id FROM Nodes)`);
}
