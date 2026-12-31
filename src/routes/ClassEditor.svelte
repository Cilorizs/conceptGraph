<script lang="ts">
    import { untrack } from 'svelte';
    import { joinAlpha, splitAlpha, toCss } from '$lib/db/classStyle';
    import { global, nodeHTMLElementDrawer, pendingModifStorer } from './global.svelte';
    import ColorField from './ui/ColorField.svelte';
    import Dialog from './ui/Dialog.svelte';
    import Slider from './ui/Slider.svelte';

    let { index, onclose } : { index : number, onclose : () => void } = $props();

    // Nothing changes in the graph until the user validates.
    const cls = untrack(() => global.data.classes[index]);
    const fill = splitAlpha(cls.background);
    let name = $state(cls.name);
    let backgroundColor = $state(fill.rgb);
    let opacity = $state(fill.opacity);
    let color = $state(cls.color);
    let borderColor = $state(cls.borderColor);
    let borderWidth = $state(cls.borderWidth);
    let style = $derived({ background : joinAlpha(backgroundColor, opacity), color, borderColor, borderWidth });

    function submit(){
        const formerName = cls.name;
        Object.assign(cls, style, { name });

        if(formerName != cls.name){
            for(let node of global.data.nodes){
                if(node.class == formerName){
                    node.class = cls.name;
                    nodeHTMLElementDrawer.refresh(node);
                    pendingModifStorer.modifyNode(node);
                }
            }
        }

        nodeHTMLElementDrawer.updateClassesStyle(global.data.classes);
        pendingModifStorer.modifyClass(formerName, cls);
        onclose();
    }
</script>

<Dialog title="Modifier la classe" compact onsubmit={submit} oncancel={onclose}>
    <input bind:value={name} type="text" class="ui-field" aria-label="Nom de la classe"/>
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
        <Slider label="Épaisseur" value={borderWidth} min={0} max={40} onchange={(value) => borderWidth = value}/>
    </section>
</Dialog>

<style>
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
        background: repeating-linear-gradient(120deg, rgb(64, 64, 64) 0 22px, rgb(150, 150, 150) 22px 24px);
    }
    .card { zoom: 0.35; padding: 10px; min-width: 100px; border-radius: 20px; font-size: 100px; font-weight: 500; line-height: 1.5; white-space: nowrap; }
</style>
