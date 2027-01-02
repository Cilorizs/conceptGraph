import { sqliteTable, integer, text, real} from "drizzle-orm/sqlite-core"
import { sql, type InferSelectModel } from "drizzle-orm"


export const nodesTable = sqliteTable("Nodes", {
    id: integer().primaryKey({autoIncrement: true}),
    type: text({enum: ["md","text","latex","plot","img","audio", "3dgs"]}).notNull(),
    data: text(),
    lvl: integer(),
    class: text()
});

export const linksTable = sqliteTable("Links", {
    source: integer().notNull(),
    target: integer().notNull(),
    type: text().notNull(),
    data: text(),
});

export const classesTable = sqliteTable("Classes", {
    name: text().notNull(),
    /** As `#rrggbbaa`. The other colors are opaque, as `#rrggbb`. */
    background: text().notNull(),
    color: text().notNull(),
    borderColor: text("border_color").notNull(),
    /** In pixels, for a text of 100 pixels. */
    borderWidth: real("border_width").notNull(),
    /** Of the corners, in the same pixels. */
    borderRadius: real("border_radius").notNull(),
    /** Where the class is in the list, from the lowest. */
    position: integer().notNull().default(0)
});

// Tables of the configurations: see $lib/configurations. None has an auto-increment, because the ids
// of new nodes come from the only row of sqlite_sequence.
const positions = <Name extends string>(name: Name) => sqliteTable(name, {
    node: integer().primaryKey(),
    x: real().notNull(),
    y: real().notNull()
});
const settings = <Name extends string>(name: Name) => sqliteTable(name, {
    name: text().primaryKey(),
    value: real().notNull()
});

export const view2DPositions = positions("View2D_Positions");
export const view2DSettings = settings("View2D_Settings");
export const view3DPositions = sqliteTable("View3D_Positions", {
    node: integer().primaryKey(),
    x: real().notNull(),
    y: real().notNull(),
    z: real().notNull()
});
export const view3DSettings = settings("View3D_Settings");
export const levelsSettings = settings("Levels_Settings");
export const groupsSettings = settings("Groups_Settings");
export const treeSettings = settings("Tree_Settings");
export const pathsSettings = settings("Paths_Settings");

export type Node = InferSelectModel<typeof nodesTable>;
export type Link = InferSelectModel<typeof linksTable>;
/** A link of the page, which holds its nodes instead of their ids. */
export type GraphLink = Omit<Link, 'source' | 'target'> & { source : Node, target : Node };
export type Class = InferSelectModel<typeof classesTable>;
