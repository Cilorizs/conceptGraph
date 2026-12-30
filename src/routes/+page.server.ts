import {db} from '$lib/server/db';
import { nodesTable, linksTable, classesTable, settingsTable } from '$lib/server/db/schema';
import { and, eq, sql} from 'drizzle-orm';
import type { PageServerLoad } from './$types';

const GRAPH_SETTINGS = "graph";

// Databases created before the settings existed do not have the table.
const createSettingsTable = () =>
    db.run(sql`CREATE TABLE IF NOT EXISTS Settings (name text PRIMARY KEY NOT NULL, value text NOT NULL)`);

export const load : PageServerLoad = async ({params}) => {
    const nodes = await db.select().from(nodesTable);
    const links = await db.select().from(linksTable);
    const classes = await db.select().from(classesTable);
    const sqliteSequence = await db.all(
        sql`SELECT seq FROM sqlite_sequence`
    );

    await createSettingsTable();
    const [savedSettings] = await db.select().from(settingsTable).where(eq(settingsTable.name, GRAPH_SETTINGS));
    const settings : unknown = savedSettings ? JSON.parse(savedSettings.value) : null;

    return {nodes, links, classes, sqliteSequence, settings};
};

export const actions = {
    default: async function({ request}) {
        const data = await request.formData();
        const modification = data.get("modification");
        const modificationPos = data.get("modificationPos");

        console.log(modification);

        if(modification){
        let parsedModification = JSON.parse(modification);

        // All or nothing, and harmless if sent twice: the page sends its changes again after a failure.
        await db.transaction(async (tx) => {
            for(const el of parsedModification.nodes.add) 
                await tx.insert(nodesTable).values({id : el, type : "text", data : "", lvl : 4, class : "default"}).onConflictDoNothing();

            for(const el of parsedModification.nodes.modify)
                await tx.update(nodesTable).set(el).where(eq(nodesTable.id, el.id));

            for(const el of parsedModification.nodes.remove)
                await tx.delete(nodesTable).where(eq(nodesTable.id, el));


            for(const el of parsedModification.links.add){
                const [ source, target ] = el.split(",").map(x => parseInt(x));
                await tx.delete(linksTable).where(and(eq(linksTable.source, source), eq(linksTable.target, target)));
                await tx.insert(linksTable).values({source : source, target : target, type : "text", data : ""});
            }

            for(const el of parsedModification.links.modify){
                await tx.update(linksTable).set(el).where(
                    and(
                        eq(linksTable.source, el.source),
                        eq(linksTable.target, el.target),
                    )
                );
            }

            for(const el of parsedModification.links.remove){
                const [ source, target ] = el.split(",").map(x => parseInt(x));
                await tx.delete(linksTable).where(
                    and(
                        eq(linksTable.source, source),
                        eq(linksTable.target, target),
                    )
                );
            }

            for(const el of parsedModification.classes.add)
                await tx.insert(classesTable).values({name : el.name, style : el.style});

            // Through temporary names, so that two classes can swap theirs.
            const temporaryName = (index : number) => `renaming ${index}`;
            for(const [index, el] of parsedModification.classes.modify.entries())
                await tx.update(classesTable).set({name : temporaryName(index)}).where(eq(classesTable.name, el.formerName));
            for(const [index, el] of parsedModification.classes.modify.entries())
                await tx.update(classesTable).set({name : el.name, style : el.style}).where(eq(classesTable.name, temporaryName(index)));

            for(const el of parsedModification.classes.remove)
                await tx.delete(classesTable) .where(eq(classesTable.name, el.name));
        });
        }

        if(modificationPos){
            let parsedModificationPos = JSON.parse(modificationPos);
            // One transaction: thousands of separate writes would each wait for the disk.
            const updates = parsedModificationPos.map(({id, x, y, z}) =>
                db.update(nodesTable).set({x, y, z}).where(eq(nodesTable.id, id)));
            if(updates.length) await db.batch(updates);
        }

        const settings = data.get("settings");
        if(typeof settings === "string"){
            const value = JSON.stringify(JSON.parse(settings)); // refuses invalid JSON
            await createSettingsTable();
            await db.insert(settingsTable).values({name : GRAPH_SETTINGS, value})
                .onConflictDoUpdate({target : settingsTable.name, set : {value}});
        }

        return {success: true};
    }
}
