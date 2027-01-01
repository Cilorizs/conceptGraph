/** Formulas as plain text, for the places that draw neither Markdown nor KaTeX. */

const SYMBOLS: Record<string, string> = {
    int: '∫', iint: '∬', iiint: '∭', oint: '∮', sum: '∑', prod: '∏', infty: '∞', partial: '∂', nabla: '∇', sqrt: '√',
    le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', sim: '∼', equiv: '≡', pm: '±', times: '×', cdot: '·', circ: '∘',
    to: '→', rightarrow: '→', Rightarrow: '⇒', Leftrightarrow: '⇔', mapsto: '↦', in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', forall: '∀', exists: '∃',
    dots: '…', ldots: '…', cdots: '…', ell: 'ℓ', mid: '|', lVert: '‖', rVert: '‖', quad: ' ', qquad: ' ',
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π',
    rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
};
/** Kept as words; every other unknown command only sets the look, and disappears. */
const WORDS = new Set(['sin', 'cos', 'tan', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'lim', 'sup', 'inf', 'max', 'min', 'det', 'dim', 'ker', 'deg', 'gcd']);
const SETS: Record<string, string> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' };

const scripts = (from: string, to: string) => new Map([...from].map((character, i) => [character, [...to][i]]));
const SUPERSCRIPTS = scripts('0123456789+-=()abcdefghijklmnoprstuvwxyzT', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᵀ');
const SUBSCRIPTS = scripts('0123456789+-=()aehijklmnoprstuvx', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ');

/** In small letters if they all exist, otherwise after the sign, in brackets if there are several. */
function script(text: string, sign: '^' | '_') {
    const letters = sign === '^' ? SUPERSCRIPTS : SUBSCRIPTS, characters = [...text.replace(/\s/g, '')];
    if (characters.every((character) => letters.has(character))) return characters.map((character) => letters.get(character)).join('');
    return sign + (characters.length > 1 ? `(${characters.join('')})` : characters.join(''));
}

const isSimple = (text: string) => /^[\p{L}\p{N}√ℝ]*$/u.test(text);
const bracket = (text: string) => isSimple(text) ? text : `(${text})`;

export function formulaToText(formula: string): string {
    let rest = formula;

    /** One argument: a group in braces, a command, or a single character. */
    function readArgument(): string {
        rest = rest.trimStart();
        if (!rest) return '';
        if (rest[0] === '{') {
            rest = rest.slice(1);
            return readUntilBrace();
        }
        return readToken();
    }

    function readUntilBrace(): string {
        let text = '';
        while (rest && rest[0] !== '}') text += readToken();
        rest = rest.slice(1);
        return text.trim();
    }

    function readToken(): string {
        const command = /^\\([a-zA-Z]+)\s*/.exec(rest);
        if (!command) {
            const escaped = /^\\([^])/.exec(rest);
            if (escaped) {
                rest = rest.slice(2);
                return '{}%$#&_'.includes(escaped[1]) ? escaped[1] : escaped[1] === '|' ? '‖' : escaped[1] === '!' ? '' : ' ';
            }
            const character = String.fromCodePoint(rest.codePointAt(0)!);
            rest = rest.slice(character.length);
            if (character === '{') return readUntilBrace();
            if (character === '^' || character === '_') return script(readArgument(), character);
            return character === '}' || character === '&' ? '' : character === '~' ? ' ' : character;
        }
        rest = rest.slice(command[0].length);
        const name = command[1];
        if (/^[dt]?frac$/.test(name)) {
            const top = readArgument(), bottom = readArgument();
            return `${bracket(top)}/${bracket(bottom)}`;
        }
        if (name === 'sqrt') {
            const inside = readArgument();
            return '√' + (inside.length > 1 ? `(${inside})` : inside);
        }
        if (name === 'mathbb') {
            const set = readArgument();
            return SETS[set] ?? set;
        }
        if (name === 'text' || name === 'operatorname' || name === 'mathrm') return readArgument();
        if (Object.hasOwn(SETS, name)) return SETS[name];
        if (WORDS.has(name)) return /^[a-zA-Z0-9\\]/.test(rest) ? name + ' ' : name;
        return Object.hasOwn(SYMBOLS, name) ? SYMBOLS[name] : '';
    }

    let text = '';
    while (rest) text += readToken();
    return text.replace(/\s+/g, ' ').trim();
}

/** A Markdown text whose formulas are written as plain text. */
export const formulasToText = (text: string) =>
    text.replace(/\$\$([^]+?)\$\$|\$([^$]+?)\$/g, (_, block, inline) => formulaToText(block ?? inline));
