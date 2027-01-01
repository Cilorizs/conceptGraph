<script lang="ts">
    import { cssClassName } from '$lib/db/classStyle';
    import type { Class } from '$lib/db/schema';
    import ClassEditor from './ClassEditor.svelte';
    import { refreshHiddenNodes } from './canvas/hiddenClasses';
    import { global, nodeHTMLElementDrawer, pendingModifStorer } from './global.svelte';

    /** Distance in pixels from which a press is no longer a click. */
    const DRAG_DISTANCE = 5;

    let editor : { edited? : Class } | undefined = $state();
    let firstSource = $derived(global.selectedNode.sources.values().next().value);
    let pressed : { name : string, x : number, y : number, before : Class[] } | undefined;
    let dragged : string | undefined = $state();
    let ignoresClick = false;

    function updateSelectedNodesClass(clsName : string){
        for(const node of global.selectedNode.sources){
            node.class = clsName;
            nodeHTMLElementDrawer.refresh(node);
            pendingModifStorer.modifyNode(node);
        }
        refreshHiddenNodes();
    }

    function move(name : string, to : number){
        const classes = [...global.data.classes];
        const from = classes.findIndex((cls) => cls.name === name);
        if(from === to || to < 0 || to >= classes.length) return;
        classes.splice(to, 0, ...classes.splice(from, 1));
        global.data.classes = classes;
    }

    function saveOrder(){
        global.data.classes.forEach((cls : Class, position : number) => {
            if(cls.position === position) return;
            cls.position = position;
            pendingModifStorer.modifyClass(cls.name, cls);
        });
    }

    function press(event : PointerEvent, name : string){
        ignoresClick = false;
        if(event.button === 0) pressed = { name, x : event.clientX, y : event.clientY, before : global.data.classes };
    }

    function drag(event : PointerEvent){
        if(!pressed) return;
        if(!dragged && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < DRAG_DISTANCE) return;
        dragged = pressed.name;
        ignoresClick = true;
        const over = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-class]')?.dataset.class;
        if(over !== undefined) move(dragged, global.data.classes.findIndex((cls : Class) => cls.name === over));
    }

    function release(){
        if(dragged) saveOrder();
        pressed = dragged = undefined;
    }

    function cancel(){
        if(dragged) global.data.classes = pressed!.before;
        pressed = dragged = undefined;
    }

    function handleWindowKey(event : KeyboardEvent){
        if(!dragged || event.key !== 'Escape') return;
        event.stopImmediatePropagation(); // Escape also leaves a group of the graph
        cancel();
    }

    function handleKey(event : KeyboardEvent, name : string, index : number){
        const step = { ArrowLeft : -1, ArrowRight : 1, ArrowUp : -2, ArrowDown : 2 }[event.key];
        if(!event.altKey || !step) return;
        event.preventDefault(); // Alt+Left goes to the previous page
        event.stopPropagation();
        const button = event.currentTarget as HTMLElement;
        move(name, index + step);
        saveOrder();
        requestAnimationFrame(() => button.focus()); // lost when the button moves in the page
    }

    function handleClick(event : MouseEvent){
        if(ignoresClick) event.stopPropagation();
        ignoresClick = false;
    }
</script>

<svelte:window onpointermove={drag} onpointerup={release} onpointercancel={cancel} onkeydowncapture={handleWindowKey}/>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class={["classes", { dragging : dragged }]} onclickcapture={handleClick}>
    {#each global.data.classes as cls, index (cls)}
    <div class={["ui-group", { dragged : dragged === cls.name }]} data-class={cls.name} onpointerdown={(event) => press(event, cls.name)}>
        <!-- Not `disabled`: some browsers would not let it be dragged. -->
        <button class="ui-btn pick" title="{cls.name} (glisser ou Alt+flèches pour déplacer)" aria-pressed={firstSource?.class === cls.name} aria-disabled={!firstSource}
            onclick={() => updateSelectedNodesClass(cls.name)} onkeydown={(event) => handleKey(event, cls.name, index)}>
            <span class="swatch ui-swatch {cssClassName(cls.name)}"></span><span class="name">{cls.name}</span>
        </button>
        <button class="ui-btn edit" title="Modifier la classe {cls.name}" aria-label="Modifier la classe {cls.name}" onclick={() => editor = { edited : cls }}>✎</button>
    </div>
    {/each}
    <button class="ui-btn" title="Créer une classe" onclick={() => editor = {}}>+ Classe</button>
</div>

{#if editor}
    <ClassEditor edited={editor.edited} onclose={() => editor = undefined}/>
{/if}

<style>
    .classes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; user-select: none; }
    .dragging :global(*) { cursor: grabbing; }
    .dragged { border-radius: 6px; outline: 2px solid var(--ui-accent); }
    .pick { flex: 1; min-width: 0; justify-content: flex-start; padding: 0 6px; }
    .name { overflow: hidden; text-overflow: ellipsis; }
    .edit { width: 24px; padding: 0; }
    /* The swatch takes its colors from the class itself, whatever its other rules. */
    .swatch {
        flex: none;
        width: 14px !important;
        height: 14px !important;
        padding: 0 !important;
        border-width: 3px !important;
        border-radius: 4px !important;
    }
</style>
