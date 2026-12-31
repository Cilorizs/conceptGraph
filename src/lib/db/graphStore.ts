import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/sql-js';
import type { Database } from 'sql.js';
import { cleanStyle, DEFAULT_CLASS, DEFAULT_STYLE } from './classStyle';
import { deleteOrphanPositions, loadConfigurations } from './configurationStore';
import { prepareDatabase, query, CLASS_COLUMNS } from './migrate';
import { classesTable, linksTable, nodesTable, type Class, type Link, type Node } from './schema';

/** What `PendingModifStorer` returns. The added links are written "source,target". */
export type Modification = {
    nodes: { add: number[]; modify: Node[]; remove: number[] };
    links: { add: string[]; modify: Link[]; remove: string[] };
    classes: { add: string[]; modify: (Class & { formerName: string })[]; remove: string[] };
};

/** The classes of a new database. */
const DEFAULT_CLASSES: Class[] = ([
    { ...DEFAULT_STYLE, name: DEFAULT_CLASS, borderWidth: 5 },
    { ...DEFAULT_STYLE, name: 'lv5', background: '#ffaf77ff', borderColor: '#ffa500', borderWidth: 5 },
    { ...DEFAULT_STYLE, name: 'lv6', background: '#ffaaaaff', borderColor: '#ff0000', borderWidth: 10 },
    { ...DEFAULT_STYLE, name: 'main', background: '#aaffffff', borderColor: '#008080', borderWidth: 13 },
    { ...DEFAULT_STYLE, name: 'bigMain', background: '#aaaaffff', borderColor: '#0000ff', borderWidth: 16 },
    { name: 'up', background: '#80ff80ff', color: '#001600', borderColor: '#40ff80', borderWidth: 9 },
    { ...DEFAULT_STYLE, name: 'q', background: '#804000ff', color: '#ffffff' },
    { ...DEFAULT_STYLE, name: 'lv7', background: '#ffccccff', borderColor: '#ff00ff', borderWidth: 5 }
] satisfies Omit<Class, 'position'>[]).map((cls, position) => ({ ...cls, position }));

/** Fills an empty file with the tables and the default classes. */
export function createTables(db: Database) {
    db.run(`CREATE TABLE Nodes (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, type text NOT NULL, data text, lvl integer, class text)`);
    db.run(`CREATE TABLE Links (source integer NOT NULL, target integer NOT NULL, type text NOT NULL, data text)`);
    db.run(`CREATE TABLE Classes (name text NOT NULL, ${CLASS_COLUMNS})`);
    prepareDatabase(db);
    drizzle(db).insert(classesTable).values(DEFAULT_CLASSES).run();
}

const NODE_TYPES: readonly string[] = nodesTable.type.enumValues;
const MAX_LEVEL = 100;

// SQLite does not enforce the types of the columns: a file may hold anything in them.
const cleanNode = ({ id, type, data, lvl, class: name }: Node): Node => ({
    id,
    type: NODE_TYPES.includes(type) ? type : 'text',
    data: data === null ? null : String(data),
    lvl: Number.isFinite(lvl) ? Math.min(MAX_LEVEL, Math.max(0, Math.round(lvl!))) : null,
    class: name === null ? null : String(name)
});
const cleanClass = (cls: Class): Class => ({ ...cleanStyle(cls), name: String(cls.name), position: Number(cls.position) || 0 });

export function loadGraph(db: Database) {
    const orm = drizzle(db);
    // No row until a first node is added.
    const [sequence] = query(db, `SELECT seq FROM sqlite_sequence WHERE name = 'Nodes'`);
    return {
        nodes: orm.select().from(nodesTable).all().map(cleanNode),
        links: orm.select().from(linksTable).all(),
        classes: orm.select().from(classesTable).orderBy(classesTable.position, sql`rowid`).all().map(cleanClass),
        sqliteSequence: [{ seq: Number(sequence?.seq ?? 0) }],
        configurations: loadConfigurations(db)
    };
}

/** Harmless if applied twice. */
export function applyModification(db: Database, { nodes, links, classes }: Modification) {
    const orm = drizzle(db);
    const isLink = (source: number, target: number) => and(eq(linksTable.source, source), eq(linksTable.target, target));
    const ends = (link: string) => link.split(',').map(Number) as [number, number];

    for (const id of nodes.add)
        orm.insert(nodesTable).values({ id, type: 'text', data: '', lvl: 4, class: DEFAULT_CLASS }).onConflictDoNothing().run();
    for (const node of nodes.modify) orm.update(nodesTable).set(node).where(eq(nodesTable.id, node.id)).run();
    for (const id of nodes.remove) orm.delete(nodesTable).where(eq(nodesTable.id, id)).run();
    if (nodes.remove.length) deleteOrphanPositions(db);

    for (const link of links.add) {
        const [source, target] = ends(link);
        orm.delete(linksTable).where(isLink(source, target)).run();
        orm.insert(linksTable).values({ source, target, type: 'text', data: '' }).run();
    }
    for (const link of links.modify) orm.update(linksTable).set(link).where(isLink(link.source, link.target)).run();
    for (const link of links.remove) orm.delete(linksTable).where(isLink(...ends(link))).run();

    // First: another class may take the name of a deleted one.
    for (const name of classes.remove) orm.delete(classesTable).where(eq(classesTable.name, name)).run();
    for (const name of classes.add) {
        orm.delete(classesTable).where(eq(classesTable.name, name)).run();
        orm.insert(classesTable).values({ name, ...DEFAULT_STYLE }).run();
    }
    // Through temporary names, so that two classes can swap theirs.
    const temporaryName = (index: number) => `renaming ${index}`;
    const found = classes.modify.map(({ formerName }, index) => {
        orm.update(classesTable).set({ name: temporaryName(index) }).where(eq(classesTable.name, formerName)).run();
        return db.getRowsModified() > 0;
    });
    classes.modify.forEach(({ formerName, ...cls }, index) => {
        if (!found[index]) return;
        // Already there if these changes were applied before, or if another tab created the same class.
        orm.delete(classesTable).where(eq(classesTable.name, cls.name)).run();
        orm.update(classesTable).set(cls).where(eq(classesTable.name, temporaryName(index))).run();
    });
}
