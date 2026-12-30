<script lang="ts">
    import type { Class } from '$lib/server/db/schema';
    import { conceptGraph, global, nodeHTMLElementDrawer, pendingModifStorer } from './global.svelte';
    import Dialog from './ui/Dialog.svelte';

    let { index, onclose } : { index : number, onclose : () => void } = $props();
    let cls : Class = $derived(global.data.classes[index]);

    let nameInput : HTMLInputElement;
    let styleInput : HTMLTextAreaElement;

    function submit(){
        const formerName = cls.name;
        cls.name = nameInput.value;
        cls.style = styleInput.value;

        if(formerName != cls.name){
            for(let node of global.data.nodes){
                if(node.class == formerName){
                    node.class = cls.name;
                    nodeHTMLElementDrawer.refresh(node);
                    conceptGraph.syncPosition(node);
                    pendingModifStorer.modifyNode(node);
                }
            }
        }

        nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
        pendingModifStorer.modifyClass(formerName, cls);
        onclose();
    }
</script>

<Dialog title="Modifier la classe" onsubmit={submit} oncancel={onclose}>
    <input bind:this={nameInput} type="text" class="ui-field" aria-label="Nom de la classe" value={cls.name}/>
    <textarea bind:this={styleInput} class="ui-field flex-1 resize-none font-mono" aria-label="Style CSS" value={cls.style}></textarea>
</Dialog>
