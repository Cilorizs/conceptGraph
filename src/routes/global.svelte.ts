import { SvelteSet } from "svelte/reactivity";
import type { ConfigurationId } from "$lib/configurations";
import type { loadDatabase } from "$lib/db/browserDatabase";
import type { LevelRange } from "./canvas/nodeFilters";
import type { SubgraphMode } from "./canvas/subgraph";
import type { GraphLink, Node } from "$lib/db/schema";
import { PendingModifStorer } from "./canvas/pendingModifStorer";
import type { PathEnds } from "./canvas/graph/configurations/Configuration";
import {ConceptGraph} from "./canvas/graph/ConceptGraph";
import {NodeHTMLElementDrawer} from "./canvas/NodeHTMLElementDrawer";

/** What `loadDatabase` returns, then modified by the user. The graph replaces the ids of the links by their nodes. */
export type Data = Omit<Awaited<ReturnType<typeof loadDatabase>>, "links"> & { links : GraphLink[] };

export const global = $state({
    data : undefined as unknown as Data, // set by the page before anything else
    showEditor : false,
    showHelp : false,
    selectedNode : { sources : new SvelteSet<Node>(), targets : new SvelteSet<Node>() },
    editedNode : undefined as Node | undefined,
    /** Whether the edited node was just added, and goes away if the editor is cancelled. */
    isEditedNodeNew : false,
    editorData : "",
    editedNodeType : "text" as Node["type"],
    isSimulationToggled : true,
    /** See `setPathEnds`. */
    pathEnds : { sources : [], targets : [], avoided : [] } as PathEnds,
    configuration : "2d" as ConfigurationId,
    backLabel : "",
    /** Changes with the settings of the configurations, which are not reactive. */
    settingRevision : 0,
    subgraphMode : "below" as SubgraphMode,
    /** Largest number of links from a node to those of its subgraph. */
    subgraphDepth : Infinity,
    /** Names of the classes whose nodes are not drawn. See `setHiddenClasses`. */
    hiddenClasses : new SvelteSet<string>(),
    /** The levels whose nodes are drawn. See `setLevelRange`. */
    levelRange : { min : null, max : null } as LevelRange,
    /** Whether a node shows that an image or a sound of another site was not loaded. */
    isMediaBlocked : false,
});

export const nodeHTMLElementDrawer = new NodeHTMLElementDrawer();
export const conceptGraph = new ConceptGraph(nodeHTMLElementDrawer);
export const pendingModifStorer = new PendingModifStorer();
