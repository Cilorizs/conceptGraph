import type { Database } from 'sql.js';
import { configurationIds, getDefinition, pickSettings, type ConfigurationId, type SavedConfiguration, type SavedPosition } from '../configurations';
import { positionsTable, query, settingsTable } from './migrate';

export function loadConfigurations(db: Database) {
    return Object.fromEntries(configurationIds.map((id) => {
        const definition = getDefinition(id);
        const settings = query(db, `SELECT name, value FROM ${settingsTable(definition.table)}`);
        const columns = ['node', ...definition.axes];
        const positions = definition.axes.length ? query(db, `SELECT ${columns.join(', ')} FROM ${positionsTable(definition.table)}`) : [];
        const saved: SavedConfiguration = {
            settings: pickSettings(definition, Object.fromEntries(settings.map((row) => [row.name, row.value]))),
            positions: positions.map((row) => columns.map((column) => Number(row[column]))).filter((row) => row.every(Number.isFinite))
        };
        return [id, saved];
    })) as Record<ConfigurationId, SavedConfiguration>;
}

export function savePositions(db: Database, id: ConfigurationId, positions: SavedPosition[]) {
    const { table, axes } = getDefinition(id);
    if (!axes.length) throw new Error(`The configuration ${id} has no positions`);
    if (!positions.every((row) => row.length === axes.length + 1 && row.every(Number.isFinite))) throw new Error('Invalid positions');

    const columns = ['node', ...axes];
    const insert = db.prepare(`INSERT OR REPLACE INTO ${positionsTable(table)} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`);
    for (const row of positions) insert.run(row);
    insert.free();
    // The page may hold nodes that are not saved yet: another node could take their id.
    deleteOrphanPositions(db);
}

export function saveSettings(db: Database, id: ConfigurationId, settings: unknown) {
    const definition = getDefinition(id);
    for (const [name, value] of Object.entries(pickSettings(definition, settings)))
        db.run(`INSERT OR REPLACE INTO ${settingsTable(definition.table)} (name, value) VALUES (?, ?)`, [name, value]);
}

/** The deleted nodes leave no position behind. */
export function deleteOrphanPositions(db: Database) {
    for (const { table, axes } of configurationIds.map(getDefinition))
        if (axes.length) db.run(`DELETE FROM ${positionsTable(table)} WHERE node NOT IN (SELECT id FROM Nodes)`);
}
