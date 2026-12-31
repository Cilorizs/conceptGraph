import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/sql-js';
import type { Database } from 'sql.js';
import { deleteOrphanPositions, loadConfigurations } from './configurationStore';
import { prepareDatabase, query } from './migrate';
import { classesTable, linksTable, nodesTable, type Class, type Link, type Node } from './schema';

/** What `PendingModifStorer` returns. The added links are written "source,target". */
export type Modification = {
    nodes: { add: number[]; modify: Node[]; remove: number[] };
    links: { add: string[]; modify: Link[]; remove: string[] };
    classes: { add: string[]; modify: (Class & { formerName: string })[]; remove: string[] };
};

// The interface can edit the classes but not create them: a new database starts with these.
const DEFAULT_CLASSES: Class[] = [
    { name: 'default', style: 'border:5px solid black;' },
    { name: 'lv5', style: 'border:5px solid orange;\nbackground-color: #ffaf77;' },
    { name: 'lv6', style: 'border:10px solid red;\nbackground-color: #ffaaaa;' },
    { name: 'main', style: 'border:13px solid teal;\nbackground-color: #AAFFFF;' },
    { name: 'bigMain', style: 'border:16px solid blue;\nbackground-color: #AAAAFF;' },
    { name: 'up', style: 'border:9px solid rgb(64,255,128);\nbackground-color: rgb(128,255,128);\ncolor: #001600;' },
    { name: 'q', style: 'background-color: rgba(128,64,0,1);\ncolor: white;' },
    { name: 'lv7', style: 'border:5px solid magenta;\nbackground-color: #ffcccc;' }
];

/** Fills an empty file with the tables and the default classes. */
export function createTables(db: Database) {
    db.run(`CREATE TABLE Nodes (id integer PRIMARY KEY AUTOINCREMENT NOT NULL, type text NOT NULL, data text, lvl integer, class text)`);
    db.run(`CREATE TABLE Links (source integer NOT NULL, target integer NOT NULL, type text NOT NULL, data text)`);
    db.run(`CREATE TABLE Classes (name text NOT NULL, style text)`);
    prepareDatabase(db);
    drizzle(db).insert(classesTable).values(DEFAULT_CLASSES).run();
}

export function loadGraph(db: Database) {
    const orm = drizzle(db);
    // No row until a first node is added.
    const [sequence] = query(db, `SELECT seq FROM sqlite_sequence WHERE name = 'Nodes'`);
    return {
        nodes: orm.select().from(nodesTable).all(),
        links: orm.select().from(linksTable).all(),
        classes: orm.select().from(classesTable).all(),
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
        orm.insert(nodesTable).values({ id, type: 'text', data: '', lvl: 4, class: 'default' }).onConflictDoNothing().run();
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

    for (const name of classes.add) {
        orm.delete(classesTable).where(eq(classesTable.name, name)).run();
        orm.insert(classesTable).values({ name, style: '' }).run();
    }
    // Through temporary names, so that two classes can swap theirs.
    const temporaryName = (index: number) => `renaming ${index}`;
    classes.modify.forEach(({ formerName }, index) => {
        orm.update(classesTable).set({ name: temporaryName(index) }).where(eq(classesTable.name, formerName)).run();
    });
    classes.modify.forEach(({ name, style }, index) => {
        orm.update(classesTable).set({ name, style }).where(eq(classesTable.name, temporaryName(index))).run();
    });
    for (const name of classes.remove) orm.delete(classesTable).where(eq(classesTable.name, name)).run();
}
