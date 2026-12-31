import { client, databaseReady, db } from '$lib/server/db';
import { deletePositionsStatements, loadConfigurations, savePositions, saveSettings } from '$lib/server/db/configurationStore';
import { nodesTable, linksTable, classesTable } from '$lib/server/db/schema';
import { isConfigurationId } from '$lib/configurations';
import { fail } from '@sveltejs/kit';
import { and, eq, sql} from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load : PageServerLoad = async () => {
    await databaseReady();
    const nodes = await db.select().from(nodesTable);
    const links = await db.select().from(linksTable);
    const classes = await db.select().from(classesTable);
    const sqliteSequence = await db.all(
        sql`SELECT seq FROM sqlite_sequence`
    );

    return {nodes, links, classes, sqliteSequence, configurations : await loadConfigurations(client)};
};

export const actions = {
    default: async function({ request}) {
        await databaseReady();
        const data = await request.formData();
        const modification = data.get("modification");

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
            if(parsedModification.nodes.remove.length)
                for(const statement of deletePositionsStatements()) await tx.run(sql.raw(statement));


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

        const configuration = data.get("configuration");
        const positions = data.get("positions");
        const settings = data.get("settings");
        if(positions !== null || settings !== null){
            if(!isConfigurationId(configuration)) return fail(400, {message : "Unknown configuration"});
            if(positions !== null) await savePositions(client, configuration, JSON.parse(String(positions)));
            if(settings !== null) await saveSettings(client, configuration, JSON.parse(String(settings)));
        }

        return {success: true};
    }
}
