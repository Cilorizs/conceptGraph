/** Reads the formulas of a plot, as they are written in GeoGebra. Their text comes from anyone: it is never run as code. */

/** `y` only matters in an equation. */
export type Evaluate = (x: number, y?: number) => number;
export type Expression = {
    evaluate: Evaluate;
    /** Whether the value depends on `x`. */
    usesX: boolean;
    usesY?: boolean;
    /** Number of operations, those of the functions it calls included. */
    cost: number;
};
/** What the lines above have defined. */
export type Names = { numbers: Map<string, number>; functions: Map<string, Expression> };

/** An error told to the user. */
export class PlotError extends Error {}

/** A function may call others that call others: without a limit, a few lines would freeze the page. */
const MAX_COST = 300, MAX_LENGTH = 500;

const FUNCTIONS: Record<string, Evaluate> = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sh: Math.sinh, ch: Math.cosh, th: Math.tanh,
    exp: Math.exp, ln: Math.log, log: Math.log10, lg: Math.log10, sqrt: Math.sqrt, racine: Math.sqrt, cbrt: Math.cbrt,
    abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sgn: Math.sign, sign: Math.sign
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, π: Math.PI, e: Math.E };
const own = <Value>(table: Record<string, Value>, name: string) => Object.hasOwn(table, name) ? table[name] : undefined;

export const isReserved = (name: string) => name === 'x' || name === 'y' || own(FUNCTIONS, name) !== undefined || own(CONSTANTS, name) !== undefined;

type Token = { kind: 'number' | 'name' | 'sign' | 'end'; text: string };

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Writes the signs in only one way. */
export const normalize = (source: string) => source.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (digits) => '^' + [...digits].map((digit) => SUPERSCRIPTS.indexOf(digit)).join(''))
    .replace(/[×·⋅]|\*(?!\*)/g, '*').replace(/\*\*/g, '^').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/[’′]/g, "'").replace(/″/g, "''").replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/√/g, ' sqrt ').trim();

function tokenize(source: string): Token[] {
    const tokens: Token[] = [];
    const rule = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|(\p{L}[\p{L}\d_]*'*)|([-+*/^()|]))/uy;
    while (rule.lastIndex < source.length) {
        const from = rule.lastIndex, match = rule.exec(source);
        if (!match) {
            const rest = source.slice(from).trim();
            if (!rest) break;
            throw new PlotError(`« ${rest[0]} » n'a pas de sens ici`);
        }
        const [, number, name, sign] = match;
        tokens.push(number ? { kind: 'number', text: number } : name ? { kind: 'name', text: name } : { kind: 'sign', text: sign });
    }
    tokens.push({ kind: 'end', text: '' });
    return tokens;
}

/** The step of each derivative: larger than that of the one it comes from, whose errors it would enlarge. */
const STEPS = [1e-5, 1e-4, 1e-3];

/** The slope of a function. Not a number at a corner or a jump, where there is none. */
export function derive(f: Evaluate, order = 1): Evaluate {
    if (order > 1) f = derive(f, order - 1);
    return (x) => {
        const step = STEPS[order - 1] * Math.max(1, Math.abs(x)), y = f(x);
        const before = (y - f(x - step)) / step, after = (f(x + step) - y) / step;
        return Math.abs(after - before) > 0.02 * (1 + Math.abs(before) + Math.abs(after)) ? NaN : (before + after) / 2;
    };
}

/** A function by its name, followed by a `'` for each derivative. */
export function findFunction(name: string, names: Names): Expression | undefined {
    const base = name.replace(/'+$/, ''), order = name.length - base.length, known = own(FUNCTIONS, base);
    const call = names.functions.get(base) ?? (known && { evaluate: known, usesX: true, cost: 1 });
    if (!call || !order) return call;
    if (order > STEPS.length) throw new PlotError(`on ne dérive pas plus de ${STEPS.length} fois`);
    return { ...call, evaluate: derive(call.evaluate, order), cost: call.cost * 3 ** order };
}

class Parser {
    private at = 0;
    /** Inside `|…|`, where the next bar closes it. */
    private inBars = false;

    constructor(private tokens: Token[], private names: Names, private variable: string, private hasY: boolean) {}

    parse(): Expression {
        const result = this.sum();
        if (this.next.kind !== 'end') this.fail();
        return result;
    }

    private get next() { return this.tokens[this.at]; }
    private is(sign: string) { return this.next.kind === 'sign' && this.next.text === sign; }
    private take(sign: string) {
        if (!this.is(sign)) return false;
        this.at++;
        return true;
    }
    private expect(sign: string) { if (!this.take(sign)) throw new PlotError(`il manque « ${sign} »`); }
    private fail(): never {
        throw new PlotError(this.next.kind === 'end' ? 'la formule est incomplète' : `« ${this.next.text} » n'est pas à sa place`);
    }

    private make(evaluate: Evaluate, ...parts: Expression[]): Expression {
        const cost = parts.reduce((total, part) => total + part.cost, 1);
        if (cost > MAX_COST) throw new PlotError('la formule demande trop de calculs');
        return { evaluate, usesX: parts.some((part) => part.usesX), usesY: parts.some((part) => part.usesY), cost };
    }

    private sum(): Expression {
        let left = this.product();
        for (;;) {
            const a = left.evaluate;
            if (this.take('+')) {
                const right = this.product(), b = right.evaluate;
                left = this.make((x, y) => a(x, y) + b(x, y), left, right);
            } else if (this.take('-')) {
                const right = this.product(), b = right.evaluate;
                left = this.make((x, y) => a(x, y) - b(x, y), left, right);
            } else return left;
        }
    }

    private product(): Expression {
        let left = this.signed();
        for (;;) {
            const a = left.evaluate;
            if (this.take('/')) {
                const right = this.signed(), b = right.evaluate;
                left = this.make((x, y) => a(x, y) / b(x, y), left, right);
            } else if (this.take('*') || this.startsFactor()) {
                // `2x` needs no sign.
                const right = this.signed(), b = right.evaluate;
                left = this.make((x, y) => a(x, y) * b(x, y), left, right);
            } else return left;
        }
    }

    private startsFactor() { return this.next.kind === 'number' || this.next.kind === 'name' || this.is('(') || (this.is('|') && !this.inBars); }

    private signed(): Expression {
        if (this.take('+')) return this.signed();
        if (!this.take('-')) return this.power();
        const part = this.signed(), a = part.evaluate;
        return this.make((x, y) => -a(x, y), part);
    }

    private power(): Expression {
        const base = this.factor();
        return this.take('^') ? this.raise(base, this.signed()) : base;
    }

    private raise(base: Expression, exponent: Expression) {
        const a = base.evaluate, b = exponent.evaluate;
        return this.make((x, y) => Math.pow(a(x, y), b(x, y)), base, exponent);
    }

    private factor(): Expression {
        const token = this.next;
        if (token.kind === 'number') {
            this.at++;
            const value = Number(token.text);
            return this.make(() => value);
        }
        if (token.kind === 'name') return this.named(token);
        if (this.take('(')) return this.enclosed(')');
        // Where a value is missing, a bar can only open.
        if (this.take('|')) {
            const inside = this.enclosed('|'), a = inside.evaluate;
            return this.make((x, y) => Math.abs(a(x, y)), inside);
        }
        return this.fail();
    }

    private enclosed(end: ')' | '|') {
        const before = this.inBars;
        this.inBars = end === '|';
        const inside = this.sum();
        this.expect(end);
        this.inBars = before;
        return inside;
    }

    private named(token: Token): Expression {
        const name = token.text;
        const call = findFunction(name, this.names);
        if (call) {
            this.at++;
            return this.called(name, call);
        }
        if (name === 'y' && this.hasY) {
            this.at++;
            return { evaluate: (_x, y) => y!, usesX: false, usesY: true, cost: 1 };
        }
        const value = this.names.numbers.get(name) ?? own(CONSTANTS, name);
        if (name !== this.variable && value === undefined) {
            this.split(name);
            return this.factor();
        }
        this.at++;
        return name === this.variable ? { evaluate: (x) => x, usesX: true, cost: 1 } : this.make(() => value!);
    }

    private called(name: string, call: Expression): Expression {
        // `sin^2(x)` is the square of `sin(x)`.
        const exponent = this.take('^') ? this.factor() : undefined;
        let argument: Expression;
        if (this.take('(')) argument = this.enclosed(')');
        // `sin 2x` is the sine of `2x`, but `√2x` is the root of 2, times x.
        else if (own(FUNCTIONS, name) && this.startsFactor()) argument = name === 'sqrt' ? this.power() : this.bareArgument();
        else throw new PlotError(`il manque « (x) » après « ${name} »`);
        const f = call.evaluate, a = argument.evaluate;
        const result = { ...this.make((x, y) => f(a(x, y)), argument, call), usesX: argument.usesX, usesY: argument.usesY };
        return exponent ? this.raise(result, exponent) : result;
    }

    private bareArgument(): Expression {
        let left = this.power();
        while (this.startsFactor() && own(FUNCTIONS, this.next.text) === undefined && !this.names.functions.has(this.next.text)) {
            const a = left.evaluate, right = this.power(), b = right.evaluate;
            left = this.make((x, y) => a(x, y) * b(x, y), left, right);
        }
        return left;
    }

    /** `ax` is the product of `a` and `x`, when both are known. */
    private split(name: string) {
        const isKnown = (part: string) => part === this.variable || (this.hasY && part === 'y') || /^\d+$/.test(part) || this.names.numbers.has(part) || own(CONSTANTS, part) !== undefined;
        const parts: Token[] = [];
        for (let from = 0; from < name.length;) {
            let to = name.length;
            while (to > from && !isKnown(name.slice(from, to))) to--;
            if (to === from) throw new PlotError(`« ${name} » est inconnu`);
            const text = name.slice(from, to);
            parts.push({ kind: /^\d/.test(text) ? 'number' : 'name', text });
            from = to;
        }
        this.tokens.splice(this.at, 1, ...parts);
    }
}

/** Reads a formula that may hold `variable`, `y` if `hasY`, and the names already defined. */
export function parseFormula(source: string, names: Names, variable = 'x', hasY = false): Expression {
    if (source.length > MAX_LENGTH) throw new PlotError('la formule est trop longue');
    return new Parser(tokenize(normalize(source)), names, variable, hasY).parse();
}
