import type { Database, SqlValue } from 'sql.js';
import { configurationIds, getDefinition, pickSettings } from '../configurations';
import { DEFAULT_STYLE, parseCss } from './classStyle';

export const positionsTable = (table: string) => `"${table}_Positions"`;
export const settingsTable = (table: string) => `"${table}_Settings"`;

/** The rows of a query, as objects. */
export function query(db: Database, sql: string): Record<string, SqlValue>[] {
    const [result] = db.exec(sql);
    return result ? result.values.map((row) => Object.fromEntries(result.columns.map((column, i) => [column, row[i]]))) : [];
}

const tableNames = (db: Database) => query(db, `SELECT name FROM sqlite_master WHERE type = 'table'`).map((row) => String(row.name));

/** Says to the user why a file is refused. */
export class InvalidDatabaseError extends Error {}

/** Far above what a node can show. A longer text would freeze the page each time it is opened. */
const MAX_TEXT_LENGTH = 100_000;

/** Throws when the file is not a database of this application, or holds more than data. */
export function checkDatabase(db: Database) {
    // A trigger would change what is saved, and a view or a virtual table can compute without end.
    const [active] = query(db, `SELECT name FROM sqlite_master WHERE type NOT IN ('table', 'index') OR sql LIKE 'CREATE VIRTUAL%'`);
    if (active) throw new InvalidDatabaseError(`elle contient autre chose que des données (« ${String(active.name).slice(0, 40)} »)`);

    const expected = { Nodes: ['id', 'type', 'data', 'lvl', 'class'], Links: ['source', 'target', 'type', 'data'], Classes: ['name'] };
    for (const [table, columns] of Object.entries(expected)) {
        const found = query(db, `PRAGMA table_info("${table}")`).map((row) => row.name);
        if (!found.length) throw new InvalidDatabaseError(`il manque la table ${table}`);
        const missing = columns.filter((column) => !found.includes(column));
        if (missing.length) throw new InvalidDatabaseError(`il manque ${missing.join(', ')} dans la table ${table}`);
    }

    const isTrue = (condition: string) => query(db, `SELECT ${condition} AS result`)[0].result === 1;
    if (isTrue(`EXISTS (SELECT 1 FROM Nodes WHERE typeof(id) <> 'integer') OR (SELECT count(*) <> count(DISTINCT id) FROM Nodes)`))
        throw new InvalidDatabaseError('des nœuds ont un identifiant invalide ou en double');
    if (isTrue(`EXISTS (SELECT 1 FROM Links WHERE typeof(source) <> 'integer' OR typeof(target) <> 'integer')`))
        throw new InvalidDatabaseError('des liens ont une extrémité invalide');
    if (isTrue(`EXISTS (SELECT 1 FROM Nodes WHERE type NOT IN ('img', 'audio') AND length(data) > ${MAX_TEXT_LENGTH})`))
        throw new InvalidDatabaseError('un nœud contient un texte trop long');
}

/**
 * Creates the missing tables of the configurations. In the databases where the positions were
 * columns of Nodes, and the settings of every view a single row, moves them to these tables.
 * Replaces the CSS of the classes by a column for each property.
 * After an error the database must be thrown away: the stored one is only replaced on success.
 */
export function prepareDatabase(db: Database) {
    for (const id of configurationIds) {
        const { table, axes } = getDefinition(id);
        if (axes.length) db.run(
            `CREATE TABLE IF NOT EXISTS ${positionsTable(table)} (node integer PRIMARY KEY NOT NULL, ${axes.map((axis) => `${axis} real NOT NULL`).join(', ')})`);
        db.run(`CREATE TABLE IF NOT EXISTS ${settingsTable(table)} (name text PRIMARY KEY NOT NULL, value real NOT NULL)`);
    }
    const nodeColumns = query(db, `PRAGMA table_info("Nodes")`).map((row) => row.name);
    const oldAxes = ['x', 'y', 'z'].filter((axis) => nodeColumns.includes(axis));
    if (oldAxes.length) movePositions(db, oldAxes);
    if (tableNames(db).includes('Settings')) moveSettings(db);
    convertClasses(db);
}

function movePositions(db: Database, oldAxes: string[]) {
    for (const id of configurationIds) {
        const { table, axes } = getDefinition(id);
        if (!axes.length || !axes.every((axis) => oldAxes.includes(axis))) continue;
        const known = axes.map((axis) => `${axis} IS NOT NULL`).join(' AND ');
        db.run(`INSERT OR IGNORE INTO ${positionsTable(table)} (node, ${axes.join(', ')}) SELECT id, ${axes.join(', ')} FROM Nodes WHERE ${known}`);
    }
    for (const axis of oldAxes) db.run(`ALTER TABLE Nodes DROP COLUMN ${axis}`);
}

function moveSettings(db: Database) {
    const [row] = query(db, `SELECT value FROM Settings WHERE name = 'graph'`);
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
            db.run(`INSERT OR IGNORE INTO ${settingsTable(definition.table)} (name, value) VALUES (?, ?)`, [name, value]);
    }
    db.run(`DROP TABLE Settings`);
}

/** The columns of Classes after its name. */
export const CLASS_COLUMNS = `background text NOT NULL DEFAULT '${DEFAULT_STYLE.background}', color text NOT NULL DEFAULT '${DEFAULT_STYLE.color}', border_color text NOT NULL DEFAULT '${DEFAULT_STYLE.borderColor}', border_width real NOT NULL DEFAULT ${DEFAULT_STYLE.borderWidth}, position integer NOT NULL DEFAULT 0`;

function convertClasses(db: Database) {
    const columns = query(db, `PRAGMA table_info("Classes")`).map((row) => row.name);
    if (!columns.length) return;
    for (const definition of CLASS_COLUMNS.split(', '))
        if (!columns.includes(definition.split(' ')[0])) db.run(`ALTER TABLE Classes ADD COLUMN ${definition}`);
    // Never ordered: a class added later, or one that comes back, must find its place among the others.
    db.run(`UPDATE Classes SET position = (SELECT count(*) FROM Classes other WHERE other.rowid < Classes.rowid) WHERE (SELECT max(position) FROM Classes) = 0`);
    if (!columns.includes('style')) return;
    for (const { rowid, style } of query(db, `SELECT rowid, style FROM Classes`)) {
        const { background, color, borderColor, borderWidth } = parseCss(String(style ?? ''));
        db.run(`UPDATE Classes SET background = ?, color = ?, border_color = ?, border_width = ? WHERE rowid = ?`, [background, color, borderColor, borderWidth, rowid]);
    }
    db.run(`ALTER TABLE Classes DROP COLUMN style`);
}
