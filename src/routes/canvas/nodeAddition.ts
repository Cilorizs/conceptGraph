import { global , pendingModifStorer} from "../global.svelte";

export function addNode(){
    let id = ++global.data.sqliteSequence[0].seq;
    global.data.nodes.push({id : id, type : "text", data: "", tags: "", class: "default"});
    pendingModifStorer.addNode(id);
    global.conceptGraph.update(global.data);
}
