import { sqliteTable, integer, text, real} from "drizzle-orm/sqlite-core"
import { sql, type InferSelectModel } from "drizzle-orm"


export const nodesTable = sqliteTable("Nodes", {
    id: integer().primaryKey({autoIncrement: true}),
    type: text({enum: ["md","text","latex","img","audio", "3dgs"]}).notNull(),
    data: text(),
    lvl: integer(),
    class: text(),
    x: real(),
    y: real(),
    z: real()
});

export const linksTable = sqliteTable("Links", {
    source: integer().notNull(),
    target: integer().notNull(),
    type: text().notNull(),
    data: text(),
});

export const classesTable = sqliteTable("Classes", {
    name: text().notNull(),
    style: text()
});

// Values are JSON. No auto-increment here: the ids of new nodes come from the only row of sqlite_sequence.
export const settingsTable = sqliteTable("Settings", {
    name: text().primaryKey(),
    value: text().notNull()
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
