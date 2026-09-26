import {db} from '$lib/server/db';
import { nodesTable, linksTable, classesTable, sqliteSequenceTable } from '$lib/server/db/schema';
import { and, eq, getTableColumns, sql} from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load : PageServerLoad = async ({params}) => {
    const nodes = await db.select().from(nodesTable);
    const links = await db.select().from(linksTable);
    const classes = await db.select().from(classesTable);
    //const sqliteSequence = await db.select().from(sqliteSequenceTable);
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

        if(v.nodes.add.length != 0) {
            for(const el of v.nodes.add){
                if(v.nodes.add.length != 0) await db.insert(nodesTable).values({id : el, type : "text", data : "", tags : "", class : "default"});
            }
        }
        if(v.nodes.modify.length != 0) {
            for(const el of v.nodes.modify){
                await db.update(nodesTable).set(el).where(eq(nodesTable.id, el.id));
            }
        }
        if(v.nodes.remove.length != 0) {
            for(const el of v.nodes.remove){
                console.log(el);
                await db.delete(nodesTable).where(eq(nodesTable.id, el));
            }
        }

        if(v.links.add.length != 0) {
            for(const el of v.links.add){
                const [ source, target ] = el.split(",").map(x => parseInt(x));
                if(v.links.add.length != 0) await db.insert(linksTable).values({source : source, target : target, type : "text", data : ""});
            }
        }
        if(v.links.modify.length != 0) {
            for(const el of v.links.modify){
                await db.update(linksTable).set(el).where(
                    and(
                        eq(linksTable.source, el.source),
                        eq(linksTable.target, el.target),
                    )
                );
            }
        }
        if(v.links.remove.length != 0) {
            for(const el of v.links.remove){
                const [ source, target ] = el.split(",").map(x => parseInt(x));
                await db.delete(linksTable).where(
                    and(
                        eq(linksTable.source, source),
                        eq(linksTable.target, target),
                    )
                );
            }
        }

        if(v.classes.add.length != 0)
            for(const el of v.classes.add)
                if(v.classes.add.length != 0) await db.insert(classesTable).values({name : el.name, lvl : el.lvl, style : el.style});

        if(v.classes.modify.length != 0)
            for(const el of v.classes.modify){
                console.log(el);
                await db.update(classesTable).set(el).where(eq(classesTable.name, el.formerName));
            }

        if(v.classes.remove.length != 0)
            for(const el of v.classes.remove)
                await db.delete(classesTable) .where(eq(classesTable.name, el.name));


        return {success: true};
    }
}
