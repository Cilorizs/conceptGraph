<script lang="ts">
    import { enhance } from '$app/forms';
    import type {Class} from '$lib/server/db/schema';
    import { conceptGraph, global, graphHTMLElementDrawer, pendingModifStorer } from './global.svelte';
    import { updateSelectedNodesLvl } from './canvas/nodeEditing.ts';

    let modifInput : HTMLInputElement;
    let modifPositionInput : HTMLInputElement;

    function saveDataToDatabase(){
        let modifications = pendingModifStorer.getPendingModification();
        modifInput.value = JSON.stringify(modifications);
        pendingModifStorer.clear();
    }
    function savePositionToDatabase(){
        let l = [];

        for(const node of global.data.nodes){
            l.push({id: node.id, x: node.x, y: node.y, z: node.z })
            }

                modifPositionInput.value = JSON.stringify(l)
    }


    function updateSelectedNodesClass(clsName : string){
        console.log(global.selectedNode.sources)
        for(const node of global.selectedNode.sources){
            console.log(node);
            node.class = clsName;
            console.log(node);
            pendingModifStorer.modifyNode(node);
        }

        graphHTMLElementDrawer.updateNodesElementClasses(global.data, global.selectedNode, clsName);
    }

    function startEditingClass(cls : Class){
        global.editedClass = cls;
        classtextinput.value = cls.name;
        classtextarea.value = cls.style;
    }

    function modifyEditedClass(){
        let formerName  = global.editedClass.name;

        global.editedClass.name = classtextinput.value;
        global.editedClass.style = classtextarea.value;

        if(formerName != global.editedClass.name){
            for(let node of global.data.nodes){
                if(node.class == formerName){
                    node.class = global.editedClass.name;
                    graphHTMLElementDrawer.renameNodeClass(node.id, formerName, global.editedClass.name);
                    pendingModifStorer.modifyNode(node);
                }
            }
        }

        graphHTMLElementDrawer.updateClassesStyle(global.data.classes);
        pendingModifStorer.modifyClass(formerName, global.editedClass);
    }

    function getFirstSelectedSource(){
        return global.selectedNode.sources.values().next().value;
    }


    function toggleSimulation(){
        global.isSimulationToggled = !global.isSimulationToggled;
        conceptGraph.toggleSimulation(global.isSimulationToggled);
    }

    let firstSourceLvl = $derived.by(() => getFirstSelectedSource()?.lvl);
    let firstSourceClass = $derived.by(() => getFirstSelectedSource()?.class);

    let classtextinput : HTMLInputElement;
    let classtextarea : HTMLTextAreaElement;
    let lvltextinput : HTMLInputElement;
    let lvltextinputRange : HTMLInputElement;

    let linkForce = $state(1);
    let chargeForce = $state(1);
    let searchInput = $state("");
    let theta = $state(2);

    function searchAndMove(searchedText){
        if(searchedText.length > 3){
            let nodeFound = global.data.nodes.find((l)=> l.data.toLowerCase().includes(searchedText.toLowerCase()));
            if(nodeFound) conceptGraph.moveCameraToNode(nodeFound);
        }
    }


</script>

<div class="z-10 fixed">
    <form method="POST" use:enhance>
        <input type="hidden" bind:this={modifInput} name="modification"/>
        <button type="submit" onclick={() => saveDataToDatabase()} class="hover:bg-white border-2 border-solid mt-8 ml-1 p-1">save</button>
    </form>
    <form method="POST" use:enhance>
        <input type="hidden" bind:this={modifPositionInput} name="modificationPos"/>
        <button type="submit" onclick={() => savePositionToDatabase()} class="hover:bg-white border-2 border-solid mt-8 ml-1 p-1">savePos</button>
    </form>
    <div class="grid grid-cols1 gap-1 mt-2">
    <button onclick={toggleSimulation} class="hover:bg-blue-400 border-2 border-solid mt-8 ml-1 p-1" class:bg-blue-100={global.isSimulationToggled} >TSimulation</button>

    <input bind:this={lvltextinput} class="bg-amber-100 block m-2 w-20" type="number" bind:value={firstSourceLvl} oninput={() => updateSelectedNodesLvl(parseInt(lvltextinput.value))}/>
    <input bind:this={lvltextinputRange} type="range" bind:value={firstSourceLvl} oninput={() => updateSelectedNodesLvl(parseInt(lvltextinputRange.value))} min="1" max="12"/>
    <button class="border-2 border-solid mt-2 ml-1 p-1" class:bg-blue-500={global.editingClass} onclick={() => global.editingClass = !global.editingClass}>Edit Classes</button>
        {#each global.data.classes as cls}
        <button class="border-2 border-solid ml-1 p-1" class:bg-blue-300={firstSourceClass == cls.name} onclick={() => {if(!global.editingClass)updateSelectedNodesClass(cls.name); else startEditingClass(cls);}}>{cls.name}</button>
        {/each}
    <input type="range" bind:value={linkForce} oninput={() => conceptGraph.setLinkForce(linkForce)} min="0.1" max="5" step="0.1"/>
    <input type="range" bind:value={chargeForce} oninput={() => conceptGraph.setChargeForce(chargeForce)} min="0.1" max="5" step="0.1"/>
    <input type="range" bind:value={theta} oninput={() => conceptGraph.setTheta(theta)} min="0.3" max="3" step="0.1"/>
    <input bind:value={searchInput} type="text" class="bg-amber-100 block m-2" oninput={() => searchAndMove(searchInput)} onfocus={() => conceptGraph.toggleControls(false)} onblur={() => conceptGraph.toggleControls(true)}/>
    </div>
</div>

<div style:display={global.editedClass != undefined ? "block" : "none" } id="editing-class-modal" class="fixed left-30 right-0 w-full h-full z-1">
    <div class="m-30 border-2 border-solid border-black w-2/5">
        <input bind:this={classtextinput} type="text" class="bg-amber-100 block m-2"/>
        <textarea bind:this={classtextarea} class="bg-amber-100 block m-2" rows="10" cols="50"></textarea>
        <button onclick={() => {modifyEditedClass();global.editedClass = undefined;}} class="hover:bg-amber-300 bg-amber-100">save</button>
        <button onclick={() => global.editedClass = undefined} class="hover:bg-amber-300 bg-amber-100">close</button>
    </div>

</div>
