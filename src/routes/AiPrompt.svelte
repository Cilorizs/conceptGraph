<script lang="ts">
    import { buildSystem, estimateTokens } from '$lib/ai/prompt';
    import { DEFAULT_INSTRUCTIONS, forgetKey, getInstructions, getKey, getModel, getScope, isKeyRemembered, models, setInstructions, setKey, setModel, setScope } from '$lib/ai/settings';
    import { ai, describeExtract, generate, getExtract } from './ai.svelte';
    import { global } from './global.svelte';
    import Dialog from './ui/Dialog.svelte';

    let hasKey = $state(getKey() !== ''), isRemembered = $state(isKeyRemembered());
    let key = $state('');
    let modelId = $state(getModel().id);
    let instructions = $state(getInstructions());
    let wantedScope = $state(getScope());
    let isSubmitted = $state(false);

    let hasSelection = $derived(global.selectedNode.sources.size > 0);
    let scope = $derived(hasSelection ? wantedScope : 'graph' as const);
    let extract = $derived(getExtract(scope));
    // Apart from the request, for the whole graph not to be written again at each letter.
    let extractLength = $derived(describeExtract(extract, '').length);
    let tokens = $derived(estimateTokens(buildSystem(instructions), ai.request) + Math.ceil(extractLength / 3));
    let price = $derived(tokens * getModel(modelId).inputPrice(tokens) / 1e6);
    let error = $derived(!ai.request.trim() ? 'Écrivez une demande.' : !hasKey && !key.trim() ? 'Donnez une clé API.'
        : !hasKey && !/^[!-~]+$/.test(key.trim()) ? 'Cette clé contient des caractères inattendus : copiez-la à nouveau.' : '');

    const number = new Intl.NumberFormat('fr', { maximumSignificantDigits : 2 });

    function forget(){
        forgetKey();
        hasKey = isRemembered = false;
    }

    function submit(){
        isSubmitted = true;
        if(error) return;
        if(!hasKey) setKey(key.trim(), isRemembered);
        setModel(modelId);
        setScope(wantedScope);
        setInstructions(instructions);
        generate(getModel(modelId), scope);
    }
</script>

<Dialog title="Demander à l'IA" submitLabel="Envoyer" onsubmit={submit} oncancel={() => ai.isOpen = false}>
    <div class="form">
        <textarea class="ui-field request" aria-label="Demande" bind:value={ai.request}
            placeholder="Crée un graphe sur les bases de la thermodynamique.&#10;Développe les nœuds sélectionnés.&#10;Transforme ce cours en nœuds : …"></textarea>
        <div class="row">
            <select class="ui-field" aria-label="Modèle" bind:value={modelId}>
                {#each models as { id, label }}<option value={id}>{label}</option>{/each}
            </select>
            <div class="ui-group" role="group" aria-label="Ce que l'IA lit">
                <button type="button" class="ui-btn" aria-pressed={scope === 'graph'} onclick={() => wantedScope = 'graph'}>Tout le graphe</button>
                <button type="button" class="ui-btn" aria-pressed={scope === 'subgraph'} disabled={!hasSelection} onclick={() => wantedScope = 'subgraph'}
                    title={hasSelection ? "Selon le mode et la profondeur choisis dans le panneau" : "Sélectionnez d'abord un nœud"}>Sous-graphe de la sélection</button>
            </div>
        </div>
        <p>{extract.nodes.length} nœud{extract.nodes.length > 1 ? 's' : ''} envoyé{extract.nodes.length > 1 ? 's' : ''} à Anthropic, soit environ {number.format(tokens)} tokens ({number.format(price)} $), plus le prix de la réponse.</p>

        {#if hasKey}
        <div class="row">
            <p>Clé API gardée {isRemembered ? 'sur cet ordinateur' : "jusqu'à la fermeture de l'onglet"}.</p>
            <button type="button" class="ui-btn" onclick={forget}>Oublier la clé</button>
        </div>
        {:else}
        <label class="key">Clé API Claude
            <input type="password" class="ui-field" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" bind:value={key}/>
        </label>
        <label><input type="checkbox" bind:checked={isRemembered}/> Se souvenir sur cet ordinateur</label>
        <p>Créez une clé réservée à cette application, avec un plafond de dépense, dans la console d'Anthropic. Elle n'est envoyée qu'à Anthropic et n'est jamais dans la base exportée.{#if isRemembered} Les autres sites publiés à l'adresse {location.host} pourront la lire.{/if}</p>
        {/if}

        <details>
            <summary>Consignes données à chaque demande</summary>
            <textarea class="ui-field instructions" aria-label="Consignes" bind:value={instructions}></textarea>
            <button type="button" class="ui-btn" disabled={instructions === DEFAULT_INSTRUCTIONS} onclick={() => instructions = DEFAULT_INSTRUCTIONS}>Revenir à l'exemple</button>
        </details>
        {#if isSubmitted && error}<p class="error" role="alert">{error}</p>{/if}
    </div>
</Dialog>

<style>
    .form { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 2px; }
    textarea { width: 100%; resize: vertical; }
    .request { flex: 1 0 140px; }
    .instructions { height: 200px; margin: 8px 0; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .key { display: grid; gap: 4px; }
    select, .key input { height: 28px; }
    p { color: var(--ui-muted); }
    summary { cursor: pointer; }
    .error { color: var(--ui-danger); }
</style>
