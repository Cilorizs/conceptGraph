<script lang="ts">
    import { enhance } from '$app/forms';
    import type {Class} from '$lib/server/db/schema';
    import { conceptGraph, global, nodeHTMLElementDrawer, graphHTMLElementDrawer3D, pendingModifStorer } from './global.svelte';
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

        for(const node of global.data.nodes)
            l.push({id: node.id, x: node.x, y: node.y, z: node.z })

        modifPositionInput.value = JSON.stringify(l)
    }


    function updateSelectedNodesClass(clsName : string){
        for(const node of global.selectedNode.sources){
            node.class = clsName;
            pendingModifStorer.modifyNode(node);
        }

        nodeHTMLElementDrawer.updateNodesElementClasses(global.data, global.selectedNode, clsName);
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
                    nodeHTMLElementDrawer.renameNodeClass(node.id, formerName, global.editedClass.name);
                    pendingModifStorer.modifyNode(node);
                }
            }
        }

        nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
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
    let chargeForce = $state(4);
    let searchInput = $state("");
    let theta = $state(0.9);
    let alphaDecay = $state(0);
    let chargeTicksSkipped = $state(2);
    let nodeBaseSize = $state(conceptGraph.nodeBaseSize);
    let nodeLevelMultiplier = $state(conceptGraph.nodeLevelMultiplier);
    let lodSimpleDistance = $state(graphHTMLElementDrawer3D.simpleDistance);
    let lodHiddenDistance = $state(graphHTMLElementDrawer3D.hiddenDistance);

    function updateLODSimpleDistance(event: Event){
        lodSimpleDistance = Number((event.currentTarget as HTMLInputElement).value);
        lodHiddenDistance = Math.max(lodHiddenDistance, lodSimpleDistance);
        graphHTMLElementDrawer3D.setLODDistances(lodSimpleDistance, lodHiddenDistance);
    }

    function updateLODHiddenDistance(event: Event){
        lodHiddenDistance = Math.max(
            Number((event.currentTarget as HTMLInputElement).value),
            lodSimpleDistance
        );
        graphHTMLElementDrawer3D.setLODDistances(lodSimpleDistance, lodHiddenDistance);
    }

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
    <div class="flex w-56 items-center gap-1">
        <label for="node-level-range" class="w-20 shrink-0 text-xs">Node level</label>
        <input id="node-level-range" bind:this={lvltextinputRange} class="min-w-0 flex-1" type="range" bind:value={firstSourceLvl} oninput={() => updateSelectedNodesLvl(parseInt(lvltextinputRange.value))} min="1" max="12"/>
    </div>
    <button class="border-2 border-solid mt-2 ml-1 p-1" class:bg-blue-500={global.editingClass} onclick={() => global.editingClass = !global.editingClass}>Edit Classes</button>
        {#each global.data.classes as cls}
        <button class="border-2 border-solid ml-1 p-1" class:bg-blue-300={firstSourceClass == cls.name} onclick={() => {if(!global.editingClass)updateSelectedNodesClass(cls.name); else startEditingClass(cls);}}>{cls.name}</button>
        {/each}
    <div class="flex w-56 items-center gap-1">
        <label for="link-force-range" class="w-20 shrink-0 text-xs">Link force</label>
        <input id="link-force-range" class="min-w-0 flex-1" type="range" bind:value={linkForce} oninput={() => conceptGraph.setLinkForce(linkForce)} min="0.1" max="5" step="0.1"/>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="charge-force-range" class="w-20 shrink-0 text-xs">Charge force</label>
        <input id="charge-force-range" class="min-w-0 flex-1" type="range" bind:value={chargeForce} oninput={() => conceptGraph.setChargeForce(chargeForce)} min="0.1" max="15" step="0.1"/>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="theta-range" class="w-20 shrink-0 text-xs">Theta</label>
        <input id="theta-range" class="min-w-0 flex-1" type="range" bind:value={theta} oninput={() => conceptGraph.setTheta(theta)} min="0.3" max="3" step="0.1"/>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="alpha-decay-range" class="w-20 shrink-0 text-xs">Alpha decay</label>
        <input id="alpha-decay-range" class="min-w-0 flex-1" type="range" bind:value={alphaDecay} oninput={() => conceptGraph.setAlphaDecay(alphaDecay)} min="0" max="0.05" step="0.0001"/>
        <span class="w-10 text-right text-xs">{alphaDecay.toFixed(4)}</span>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="charge-tick-skip-range" class="w-20 shrink-0 text-xs">Skip charge ticks</label>
        <input id="charge-tick-skip-range" class="min-w-0 flex-1" type="range" bind:value={chargeTicksSkipped} oninput={() => conceptGraph.setChargeTicksSkipped(chargeTicksSkipped)} min="0" max="5" step="1"/>
        <span class="w-10 text-right text-xs">{chargeTicksSkipped}</span>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="node-base-size-range" class="w-20 shrink-0 text-xs">Node size</label>
        <input id="node-base-size-range" class="min-w-0 flex-1" type="range" bind:value={nodeBaseSize} oninput={() => conceptGraph.setNodeBaseSize(nodeBaseSize)} min="4" max="40" step="1"/>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="node-level-multiplier-range" class="w-20 shrink-0 text-xs">Size per level</label>
        <input id="node-level-multiplier-range" class="min-w-0 flex-1" type="range" bind:value={nodeLevelMultiplier} oninput={() => conceptGraph.setNodeLevelMultiplier(nodeLevelMultiplier)} min="1" max="2.5" step="0.05"/>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="lod-simple-range" class="w-20 shrink-0 text-xs">LOD simple</label>
        <input id="lod-simple-range" class="min-w-0 flex-1" type="range" min="0" max="50000" step="1000" bind:value={lodSimpleDistance} oninput={updateLODSimpleDistance}/>
    </div>
    <div class="flex w-56 items-center gap-1">
        <label for="lod-hidden-range" class="w-20 shrink-0 text-xs">LOD hidden</label>
        <input id="lod-hidden-range" class="min-w-0 flex-1" type="range" min="0" max="50000" step="1000" bind:value={lodHiddenDistance} oninput={updateLODHiddenDistance}/>
    </div>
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
