import { sqliteTable, integer, text, array} from "drizzle-orm/sqlite-core"
import { sql, type InferSelectModel } from "drizzle-orm"

export const nodesTable = sqliteTable("Nodes", {
    id: integer().primaryKey({autoIncrement: true}),
    type: text({enum: ["md","text","latex","img","audio", "3dgs"]}).notNull(),
    data: text(),
    tags: text(),
    class: text().notNull(),
});

export const linksTable = sqliteTable("Links", {
    source: integer().notNull(),
    target: integer().notNull(),
    type: text().notNull(),
    data: text(),
});

export const classesTable = sqliteTable("Classes", {
    name: text().notNull(),
    lvl: text().notNull(),
    style: text()
});

export const sqliteSequenceTable = sqliteTable("sqlite_sequence", {
    name: text().notNull(),
    seq: integer().notNull()
});

export type Node = InferSelectModel<typeof nodesTable>;
export type Link = InferSelectModel<typeof linksTable>;
export type LinkModified = {  // 3dforcegraph modify links source to have a reference to the pointed node instead of its id
    source : Node
    target : Node
    type : string
    data : string
}
export type Class = InferSelectModel<typeof classesTable>;
