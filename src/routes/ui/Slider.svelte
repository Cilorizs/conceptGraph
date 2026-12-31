<script lang="ts">
    type Props = {
        label : string, value : number, min : number, max : number, step? : number,
        disabled? : boolean, logarithmic? : boolean, format? : (value : number) => string, onchange : (value : number) => void
    };
    let { label, value, min, max, step = 1, disabled = false, logarithmic = false, format = String, onchange } : Props = $props();

    // On a logarithmic scale the input holds the exponent, and the value keeps two significant digits.
    const toInput = (v : number) => logarithmic ? Math.log10(Math.max(v, min)) : v;
    const fromInput = (v : number) => logarithmic ? Number(Math.pow(10, v).toPrecision(2)) : v;
</script>

<label class={["row", { disabled }]}>
    <span class="name">{label}</span>
    <input type="range" min={toInput(min)} max={toInput(max)} step={logarithmic ? 0.01 : step} {disabled} value={toInput(value)} oninput={(event) => onchange(fromInput(event.currentTarget.valueAsNumber))}/>
    <output>{disabled ? "–" : format(value)}</output>
</label>

<style>
    .row { display: grid; grid-template-columns: var(--slider-label, 84px) minmax(0, 1fr) var(--slider-value, 42px); align-items: center; gap: 6px; min-height: 24px; }
    .disabled { opacity: 0.5; }
    input { width: 100%; accent-color: var(--ui-accent); }
    output { text-align: right; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
</style>
