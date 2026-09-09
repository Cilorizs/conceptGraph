import { global } from "../global.svelte";
import {addNodeToPendingAddingModification} from "./postModification";

export function addNode(){
    let id = ++global.data.sqliteSequence[0].seq;
    global.data.nodes.push({id : id, type : "text", data: "", tags: "", class: "default"});
    addNodeToPendingAddingModification(id);
    global.conceptGraph.update();
}
