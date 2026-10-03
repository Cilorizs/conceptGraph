import {db} from '$lib/server/db';
import { nodesTable, linksTable, classesTable, sqliteSequenceTable } from '$lib/server/db/schema';
import { and, eq, getTableColumns, sql} from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load : PageServerLoad = async ({params}) => {
    const nodes = await db.select().from(nodesTable);
    const links = await db.select().from(linksTable);
    const classes = await db.select().from(classesTable);
    const sqliteSequence = await db.all(
        sql`SELECT seq FROM sqlite_sequence`
    );

    return {nodes, links, classes, sqliteSequence};
};

export const actions = {
    default: async function({ request}) {
        const data = await request.formData();
        const s = data.get("modification");
        console.log(s);
        let v = JSON.parse(s);
        console.log(v);

        for(const el of v.nodes.add) 
            await db.insert(nodesTable).values({id : el, type : "text", data : "", tags : "", class : "default"});

        for(const el of v.nodes.modify)
            await db.update(nodesTable).set(el).where(eq(nodesTable.id, el.id));

        for(const el of v.nodes.remove)
            await db.delete(nodesTable).where(eq(nodesTable.id, el));

        for(const el of v.links.add){
            const [ source, target ] = el.split(",").map(x => parseInt(x));
            await db.insert(linksTable).values({source : source, target : target, type : "text", data : ""});
        }

        for(const el of v.links.modify){
            await db.update(linksTable).set(el).where(
                and(
                    eq(linksTable.source, el.source),
                    eq(linksTable.target, el.target),
                )
            );
        }

        for(const el of v.links.remove){
            const [ source, target ] = el.split(",").map(x => parseInt(x));
            await db.delete(linksTable).where(
                and(
                    eq(linksTable.source, source),
                    eq(linksTable.target, target),
                )
            );
        }

        for(const el of v.classes.add)
            await db.insert(classesTable).values({name : el.name, lvl : el.lvl, style : el.style});

        for(const el of v.classes.modify){
            console.log(el);
            await db.update(classesTable).set(el).where(eq(classesTable.name, el.formerName));
        }

        for(const el of v.classes.remove)
            await db.delete(classesTable) .where(eq(classesTable.name, el.name));


        return {success: true};
    }
}
