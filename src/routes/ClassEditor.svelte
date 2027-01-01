<script lang="ts">
    import { untrack } from 'svelte';
    import { DEFAULT_CLASS, joinAlpha, splitAlpha, toCss, MAX_BORDER_RADIUS, MAX_BORDER_WIDTH, NEW_CLASS_STYLE } from '$lib/db/classStyle';
    import type { Class, Node } from '$lib/db/schema';
    import { refreshHiddenNodes } from './canvas/hiddenClasses';
    import { global, nodeHTMLElementDrawer, pendingModifStorer } from './global.svelte';
    import ColorField from './ui/ColorField.svelte';
    import Dialog from './ui/Dialog.svelte';
    import Slider from './ui/Slider.svelte';

    /** Without a class, creates one. */
    let { edited, onclose } : { edited? : Class, onclose : () => void } = $props();

    // Nothing changes in the graph until the user validates.
    const cls = untrack(() => edited) ?? {
        ...NEW_CLASS_STYLE, name : '',
        position : Math.max(-1, ...global.data.classes.map((other : Class) => other.position)) + 1
    };
    const isNew = untrack(() => !edited), isDefault = cls.name === DEFAULT_CLASS;
    const fill = splitAlpha(cls.background);
    let name = $state(cls.name);
    let backgroundColor = $state(fill.rgb);
    let opacity = $state(fill.opacity);
    let color = $state(cls.color);
    let borderColor = $state(cls.borderColor);
    let borderWidth = $state(cls.borderWidth);
    let borderRadius = $state(cls.borderRadius);
    let style = $derived({ background : joinAlpha(backgroundColor, opacity), color, borderColor, borderWidth, borderRadius });

    let isSubmitted = $state(false);
    let error = $derived.by(() => {
        const wanted = name.trim();
        if(!wanted) return 'Donnez un nom à la classe.';
        if(global.data.classes.some((other : Class) => other.name === wanted && other.name !== cls.name)) return 'Une autre classe porte déjà ce nom.';
    });

    function submit(){
        isSubmitted = true;
        if(error) return;

        const formerName = cls.name;
        Object.assign(cls, style, { name : name.trim() });
        if(isNew){
            global.data.classes.push(cls);
            pendingModifStorer.createClass(cls);
        }
        else {
            if(formerName !== cls.name){
                moveNodes(formerName, cls.name);
                if(global.hiddenClasses.delete(formerName)) global.hiddenClasses.add(cls.name);
            }
            pendingModifStorer.modifyClass(formerName, cls);
        }
        nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
        refreshHiddenNodes();
        onclose();
    }

    function moveNodes(from : string, to : string){
        for(const node of global.data.nodes){
            if(node.class !== from) continue;
            node.class = to;
            nodeHTMLElementDrawer.refresh(node);
            pendingModifStorer.modifyNode(node);
        }
    }

    function remove(){
        const count = global.data.nodes.filter((node : Node) => node.class === cls.name).length;
        const nodes = count > 1 ? `Ses ${count} nœuds passeront` : 'Son nœud passera';
        if(!confirm(`Supprimer la classe « ${cls.name} » ?` + (count ? ` ${nodes} à la classe « ${DEFAULT_CLASS} ».` : ' Aucun nœud ne l\'utilise.'))) return;

        moveNodes(cls.name, DEFAULT_CLASS);
        global.data.classes = global.data.classes.filter((other : Class) => other.name !== cls.name);
        pendingModifStorer.removeClass(cls.name);
        nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
        refreshHiddenNodes();
        onclose();
    }
</script>

<Dialog title={isNew ? 'Nouvelle classe' : 'Modifier la classe'} compact onsubmit={submit} oncancel={onclose}>
    <div class="name">
        <input bind:value={name} type="text" class="ui-field" aria-label="Nom de la classe" placeholder="Nom de la classe" disabled={isDefault}
            title={isDefault ? 'La classe des nouveaux nœuds garde son nom' : undefined}/>
        {#if !isNew && !isDefault}<button type="button" class="ui-btn delete" onclick={remove}>Supprimer</button>{/if}
    </div>
    {#if error && isSubmitted}<p role="alert">{error}</p>{/if}
    <div class="preview">
        <!-- Same proportions as a node, whose text is 100 pixels high. -->
        <div class="card" style={toCss(style)}>{name || 'Aperçu'}</div>
    </div>
    <section>
        <h3>Fond</h3>
        <ColorField label="Couleur" bind:value={backgroundColor}/>
        <Slider label="Opacité" value={opacity} min={0} max={100} format={(value) => `${value} %`} onchange={(value) => opacity = value}/>
    </section>
    <section>
        <h3>Texte</h3>
        <ColorField label="Couleur" bind:value={color}/>
    </section>
    <section>
        <h3>Bordure</h3>
        <ColorField label="Couleur" bind:value={borderColor}/>
        <Slider label="Épaisseur" value={borderWidth} min={0} max={MAX_BORDER_WIDTH} onchange={(value) => borderWidth = value}/>
        <Slider label="Arrondi" value={borderRadius} min={0} max={MAX_BORDER_RADIUS} onchange={(value) => borderRadius = value}/>
    </section>
</Dialog>

<style>
    .name { display: flex; gap: 6px; }
    .name > input { flex: 1; }
    .name > input:disabled { opacity: 0.5; }
    .delete, p { color: var(--ui-danger); }
    section { display: grid; gap: 6px; }
    h3 { font-weight: 600; }
    /* The background of the graph, with links behind the card to show its transparency. */
    .preview {
        display: grid;
        place-items: center;
        height: 110px;
        flex: none;
        overflow: hidden;
        border-radius: 6px;
        background: repeating-linear-gradient(120deg, var(--graph-background) 0 22px, color-mix(in srgb, var(--graph-ink) 45%, var(--graph-background)) 22px 24px);
    }
    .card { zoom: 0.35; padding: 30px; min-width: 100px; max-width: 1000px; font-size: 100px; font-weight: 600; line-height: 1.5; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
