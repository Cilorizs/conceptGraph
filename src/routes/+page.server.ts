import {db} from '$lib/server/db';
import { nodesTable, linksTable, classesTable } from '$lib/server/db/schema';
import { getTableColumns, sql} from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load : PageServerLoad = async ({params}) => {
    const nodes = await db.select().from(nodesTable);
    const links = await db.select().from(linksTable);
    const classes = await db.select().from(classesTable);

    return {nodes, links, classes};
};
