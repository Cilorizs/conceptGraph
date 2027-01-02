import { buildMessage, buildSystem, type Extract } from "$lib/ai/prompt";
import { ProposalError, readProposal, type Proposal } from "$lib/ai/proposal";
import { getInstructions, type Model, type Scope } from "$lib/ai/settings";
import type { Class, GraphLink, Node } from "$lib/db/schema";
import { editedFiles } from "./canvas/embeddedFiles";
import { applyProposal } from "./canvas/proposalApplication";
import { getSubgraphOfNode } from "./canvas/subgraph";
import type { SubgraphMode } from "./canvas/subgraph";
import { global } from "./global.svelte";

export const ai = $state({
    isOpen : false,
    /** Only in the memory of the page: saved in the browser, it could be read by an extension or another site of the same address. */
    key : "",
    /** Kept until it succeeds, not to be written again. */
    request : "",
    status : "idle" as "idle" | "running" | "done" | "failed",
    /** What the user is told. */
    message : "",
});

let controller : AbortController | undefined;

export function openAi(){
    if(ai.status !== "running") ai.isOpen = true;
}

export const stopAi = () => controller?.abort();

/** What the AI would read. Without a selection, there is no subgraph to choose. */
export function getExtract(scope : Scope) : Extract {
    const { nodes, links, classes } = global.data as { nodes : Node[], links : GraphLink[], classes : Class[] };
    const selected = [...global.selectedNode.sources] as Node[];
    if(scope === "graph" || !selected.length) return { nodes, links, classes, selected };
    const ids = new Set(selected.flatMap((start) =>
        getSubgraphOfNode(start, global.subgraphMode as SubgraphMode, links, global.subgraphDepth).nodes.map(({ id }) => id)));
    return { nodes : nodes.filter(({ id }) => ids.has(id)), links : links.filter(({ source, target }) => ids.has(source.id) && ids.has(target.id)), classes, selected };
}

export const describeExtract = (extract : Extract, request : string) => buildMessage(extract, request, (text) => editedFiles.fold(text));

const stateOf = ({ type, data, lvl, class : name } : Node) => JSON.stringify([type, data, lvl, name]);

/** The user may go on with the graph in the meantime: their changes are never overwritten. */
export async function generate(model : Model, scope : Scope){
    const extract = getExtract(scope);
    const message = describeExtract(extract, ai.request), sent = new Map(extract.nodes.map((node) => [node.id, stateOf(node)]));
    const { signal } = controller = new AbortController();
    ai.isOpen = false;
    ai.status = "running";
    ai.message = "Claude réfléchit…";
    try {
        const { askClaude } = await import("$lib/ai/claude"); // not loaded by those who never use it
        const answer = await askClaude({ key : ai.key.trim(), model, system : buildSystem(getInstructions()), message, signal, onText : showProgress });
        await editorClosed(signal);
        const known = (global.data.nodes as Node[]).filter(({ id }) => sent.has(id));
        const proposal = readProposal(answer, { nodes : known, classNames : global.data.classes.map(({ name } : Class) => name) }, (text) => editedFiles.unfold(text));
        checkUnchanged(proposal, known, sent);
        applyProposal(proposal);
        ai.status = "done";
        ai.message = proposal.message || "Terminé.";
        ai.request = "";
    } catch(cause) {
        if(signal.aborted){
            ai.status = "idle";
            return;
        }
        ai.status = "failed";
        const isExplained = cause instanceof Error && ["AiError", "ProposalError"].includes(cause.name);
        ai.message = isExplained ? cause.message : `La génération a échoué. Détail : ${cause}`;
        console.error(cause instanceof Error && cause.cause || cause);
    }
}

function showProgress(text : string){
    const count = text.match(/"id"\s*:/g)?.length ?? 0;
    ai.message = count ? `Claude écrit… ${count} nœud${count > 1 ? "s" : ""}` : "Claude écrit…";
}

function checkUnchanged({ update, remove } : Proposal, nodes : Node[], sent : Map<number, string>){
    const ids = new Set([...update.map(({ id }) => id), ...remove]);
    if(nodes.some((node) => ids.has(node.id) && stateOf(node) !== sent.get(node.id)))
        throw new ProposalError("Un nœud que l'IA voulait changer a été modifié entre-temps. Le graphe n'a pas changé : relancez la demande.");
}

/** The node being edited must not change, or disappear, under the editor. */
async function editorClosed(signal : AbortSignal){
    while(global.showEditor){
        ai.message = "Réponse prête : elle sera appliquée à la fermeture de l'éditeur.";
        await new Promise((resolve) => setTimeout(resolve, 200));
        signal.throwIfAborted();
    }
}
