<script lang="ts">
    import { onMount, type Snippet } from 'svelte';

    type Props = { title : string, compact? : boolean, wide? : boolean, /** Without it, there is only something to read. */ onsubmit? : () => void, submitLabel? : string, oncancel : () => void, children : Snippet };
    let { title, compact = false, wide = false, onsubmit, submitLabel = "Valider", oncancel, children } : Props = $props();

    let dialog : HTMLDialogElement;

    onMount(() => {
        dialog.showModal();
        dialog.querySelector('textarea')?.focus();
    });

    function handleKeydown(event : KeyboardEvent){
        // The graph shortcuts listen on the window.
        event.stopPropagation();
        // Left to the browser, a second Escape in a row would close the dialog without asking.
        if(event.key === 'Escape' && !event.isComposing){
            event.preventDefault();
            if(!event.repeat) oncancel();
        }
        if(event.key === 'Enter' && (event.ctrlKey || event.metaKey)){
            event.preventDefault();
            onsubmit?.();
        }
    }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class={["ui-surface", { compact, wide }]} aria-label={title} onkeydown={handleKeydown}
    oncancel={(event) => { event.preventDefault(); oncancel(); }} onclose={() => dialog?.showModal()}>
    <h2>{title}</h2>
    <div class="content">{@render children()}</div>
    <footer>
        {#if onsubmit}
        <span>Échap : annuler · Ctrl+Entrée : {submitLabel.toLowerCase()}</span>
        <button type="button" class="ui-btn" onclick={oncancel}>Annuler</button>
        <button type="button" class="ui-btn ui-btn-primary" onclick={onsubmit}>{submitLabel}</button>
        {:else}
        <span>Échap : fermer</span>
        <button type="button" class="ui-btn" onclick={oncancel}>Fermer</button>
        {/if}
    </footer>
</dialog>

<style>
    dialog[open] {
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin: auto;
        width: min(800px, 90vw);
        height: min(560px, 90vh);
        padding: 16px;
        border: 1px solid var(--ui-line);
        border-radius: 10px;
        overflow: hidden;
    }
    dialog.compact { width: min(420px, 90vw); height: fit-content; max-height: 90vh; }
    dialog.wide { width: min(1200px, 94vw); height: min(640px, 90vh); }
    .compact .content { overflow-y: auto; }
    dialog::backdrop { background: rgba(0, 0, 0, 0.5); }
    h2 { font-size: 15px; font-weight: 600; }
    .content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; }
    footer { display: flex; align-items: center; gap: 8px; }
    footer span { flex: 1; color: var(--ui-muted); }
</style>
