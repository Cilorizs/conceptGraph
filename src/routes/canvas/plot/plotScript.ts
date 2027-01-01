import { isReserved, normalize, parseFormula, PlotError, type Evaluate, type Expression, type Names } from './formula';

export type Point = [x: number, y: number];
export type Range = [from: number, to: number];
/** What a plot shows. Each part has a number, `color`, the same for what goes together. */
export type Plot = {
    x: Range;
    y: Range;
    curves: { f: Evaluate; name?: string; color: number }[];
    areas: { f: Evaluate; from: number; to: number; label?: string; color: number }[];
    /** The rectangles of a sum, from the left. */
    sums: { from: number; to: number; heights: number[]; label?: string; color: number }[];
    tangents: { at: Point; slope: number; color: number }[];
    points: { at: Point; name?: string }[];
};

const MAX_STATEMENTS = 50, MAX_RECTANGLES = 200;
/** Beyond them, the graduations could not be drawn. */
const MAX_BOUND = 1e6, MIN_LENGTH = 1e-3;
const DEFAULT_X: Range = [-5, 5];

const NAME = /^\p{L}[\p{L}\d_]*$/u;
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Cuts a text at the commas and semicolons that are not inside parentheses. */
function splitArguments(text: string) {
    const parts = [''];
    let depth = 0;
    for (const sign of text) {
        if (sign === '(') depth++;
        if (sign === ')') depth--;
        if (depth === 0 && (sign === ',' || sign === ';')) parts.push('');
        else parts[parts.length - 1] += sign;
    }
    return parts.map((part) => part.trim());
}

/** What is inside the parentheses that hold the whole text, if they do. */
function insideParentheses(text: string) {
    if (text[0] !== '(') return;
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        if (text[i] === '(') depth++;
        if (text[i] === ')' && --depth === 0) return i === text.length - 1 ? text.slice(1, -1) : undefined;
    }
}

/** How the height of a rectangle is chosen among the values of the function above it. */
const SUMS: Record<string, (f: Evaluate, from: number, to: number) => number> = {
    sommeinferieure: (f, from, to) => Math.min(...sample(f, [from, to], 40)),
    sommesuperieure: (f, from, to) => Math.max(...sample(f, [from, to], 40)),
    sommegauche: (f, from) => f(from),
    sommedroite: (f, _from, to) => f(to)
};
const COMMAND = /^(\p{L}+)\s*\(/u;

function sample(f: Evaluate, [from, to]: Range, count: number) {
    return Array.from({ length: count + 1 }, (_, i) => f(from + ((to - from) * i) / count));
}

/** Simpson's rule. Not a number when the function has no value somewhere. */
function integrate(f: Evaluate, from: number, to: number) {
    const count = 1000, values = sample(f, [from, to], count);
    return (values.reduce((total, value, i) => total + value * (i === 0 || i === count ? 1 : i % 2 ? 4 : 2), 0) * (to - from)) / count / 3;
}

export const formatNumber = (value: number) => String(Number(value.toPrecision(4)));

class Reader {
    private names: Names = { numbers: new Map(), functions: new Map() };
    private points = new Map<string, Point>();
    private colors = new Map<string, number>();
    private colorCount = 0;
    private x?: Range;
    private y?: Range;
    private plot: Plot = { x: [0, 0], y: [0, 0], curves: [], areas: [], sums: [], tangents: [], points: [] };

    read(line: string) {
        const range = line.split(/<=?/);
        if (range.length === 3) return this.setRange(range);
        if (range.length > 1 || /[<>]/.test(line)) throw new PlotError("écrivez l'intervalle sous la forme « 0 <= x <= 3 »");

        const sides = line.split('=').map((side) => side.trim());
        if (sides.length > 2) throw new PlotError('il y a plusieurs signes « = »');
        if (sides.length === 1) return this.draw(sides[0]);
        const [left, right] = sides;
        if (!left || !right) throw new PlotError('il manque un côté du signe « = »');

        const call = /^(\p{L}[\p{L}\d_]*)\s*\(\s*(\p{L})\s*\)$/u.exec(left);
        if (call) return this.addFunction(call[1], parseFormula(right, this.names, call[2]));
        if (left === 'y') return this.addCurve(parseFormula(right, this.names));
        if (left.includes("'") || !NAME.test(left) || left === 'x') throw new PlotError('ce genre d\'équation n\'est pas encore pris en charge');
        this.draw(right, left);
    }

    /** What a line draws, and the name it is given. */
    private draw(text: string, name?: string) {
        const point = this.readPoint(text);
        if (point) {
            if (name) {
                this.claim(name);
                this.points.set(name, point);
            }
            this.plot.points.push({ at: point, name });
            return;
        }
        const command = simplify(COMMAND.exec(text)?.[1] ?? ''), inside = insideParentheses(text.replace(/^\p{L}+\s*/u, ''));
        if (inside !== undefined && (command === 'integrale' || command === 'tangente' || Object.hasOwn(SUMS, command)))
            return this.run(command, splitArguments(inside), name);

        const expression = parseFormula(text, this.names);
        if (!name) {
            if (!expression.usesX) throw new PlotError('il n\'y a rien à dessiner : écrivez une fonction de x, ou donnez un nom à ce nombre');
            this.addCurve(expression);
        } else if (expression.usesX) this.addFunction(name, expression);
        else {
            this.claim(name);
            this.names.numbers.set(name, expression.evaluate(0));
        }
    }

    private run(command: string, parts: string[], name?: string) {
        if (command === 'tangente') {
            if (parts.length !== 2) throw new PlotError('écrivez « Tangente(1, f) »');
            // In both orders, as in GeoGebra, from a number or a point.
            const [place, curve] = this.names.functions.has(parts[0]) ? [parts[1], parts[0]] : parts;
            const { f, color } = this.readFunction(curve);
            const x = this.points.get(place)?.[0] ?? this.readNumber(place), step = 1e-5 * Math.max(1, Math.abs(x));
            const slope = (f(x + step) - f(x - step)) / (2 * step), y = f(x);
            if (!Number.isFinite(slope) || !Number.isFinite(y)) throw new PlotError('la courbe n\'a pas de tangente ici');
            this.plot.tangents.push({ at: [x, y], slope, color });
            return;
        }
        const isSum = command !== 'integrale';
        if (parts.length !== (isSum ? 4 : 3)) throw new PlotError(isSum ? 'il faut une fonction, deux bornes et un nombre de rectangles : « (f, 0, 2, 8) »' : 'écrivez « Intégrale(f, 0, 2) »');
        const { f, color } = this.readFunction(parts[0]), from = this.readNumber(parts[1]), to = this.readNumber(parts[2]);
        let value: number;
        if (isSum) {
            const count = this.readNumber(parts[3]);
            if (!Number.isInteger(count) || count < 1 || count > MAX_RECTANGLES) throw new PlotError(`le nombre de rectangles va de 1 à ${MAX_RECTANGLES}`);
            const width = (to - from) / count;
            const heights = Array.from({ length: count }, (_, i) => SUMS[command](f, from + i * width, from + (i + 1) * width));
            value = heights.reduce((total, height) => total + height * width, 0);
            this.plot.sums.push({ from, to, heights, color, label: this.label(name, value) });
        } else {
            value = integrate(f, from, to);
            this.plot.areas.push({ f, from, to, color, label: this.label(name, value) });
        }
        if (name) {
            this.claim(name);
            this.names.numbers.set(name, value);
        }
    }

    private label(name: string | undefined, value: number) { return name && Number.isFinite(value) ? `${name} = ${formatNumber(value)}` : undefined; }

    private readNumber(text: string) {
        const expression = parseFormula(text, this.names), value = expression.evaluate(0);
        if (expression.usesX) throw new PlotError(`« ${text} » doit être un nombre`);
        if (!Number.isFinite(value) || Math.abs(value) > MAX_BOUND) throw new PlotError(`« ${text} » n'a pas de valeur utilisable`);
        return value;
    }

    /** The name of a function, or a formula. */
    private readFunction(text: string) {
        const known = this.names.functions.get(text);
        return known ? { f: known.evaluate, color: this.colors.get(text)! } : { f: parseFormula(text, this.names).evaluate, color: this.colorCount++ };
    }

    private readPoint(text: string): Point | undefined {
        const parts = splitArguments(insideParentheses(text) ?? '');
        if (parts.length === 2) return [this.readNumber(parts[0]), this.readNumber(parts[1])];
    }

    private claim(name: string) {
        if (isReserved(name)) throw new PlotError(`« ${name} » a déjà un sens : prenez un autre nom`);
        if (this.names.numbers.has(name) || this.names.functions.has(name) || this.points.has(name)) throw new PlotError(`« ${name} » est déjà défini`);
    }

    private addFunction(name: string, expression: Expression) {
        this.claim(name);
        this.colors.set(name, this.colorCount);
        this.names.functions.set(name, expression);
        this.addCurve(expression, name);
    }

    private addCurve({ evaluate }: Expression, name?: string) { this.plot.curves.push({ f: evaluate, name, color: this.colorCount++ }); }

    private setRange([from, axis, to]: string[]) {
        const name = axis.trim();
        if (name !== 'x' && name !== 'y') throw new PlotError('seuls x et y peuvent avoir un intervalle');
        const range: Range = [this.readNumber(from), this.readNumber(to)];
        if (range[1] - range[0] < MIN_LENGTH) throw new PlotError("l'intervalle est vide ou trop petit");
        this[name] = range;
    }

    finish(): Plot {
        const { plot } = this;
        if (!plot.curves.length && !plot.areas.length && !plot.sums.length && !plot.points.length && !plot.tangents.length) throw new PlotError('il n\'y a rien à dessiner');
        plot.x = this.x ?? this.chooseX();
        plot.y = this.y ?? this.chooseY(plot.x);
        return plot;
    }

    /** Around what the lines name, or else around the origin. */
    private chooseX(): Range {
        const { areas, sums, tangents, points } = this.plot;
        const places = [...[...areas, ...sums].flatMap(({ from, to }) => [from, to]), ...[...tangents, ...points].map(({ at }) => at[0])];
        if (!places.length) return DEFAULT_X;
        const from = Math.min(0, ...places), to = Math.max(0, ...places), margin = Math.max(1, 0.35 * (to - from));
        return [from - margin, to + margin];
    }

    private chooseY(x: Range): Range {
        const { curves, areas, sums, tangents, points } = this.plot, length = x[1] - x[0];
        let low = 0, high = 0;
        const include = (values: number[]) => {
            for (const value of values) if (Number.isFinite(value)) {
                low = Math.min(low, value);
                high = Math.max(high, value);
            }
        };
        for (const { f } of curves) {
            const values = sample(f, x, 200).filter(Number.isFinite).sort((a, b) => a - b);
            if (!values.length) continue;
            // A curve that goes to infinity must not crush the others, nor itself.
            const isNear = values.filter((value) => Math.abs(value) <= length).length > values.length / 3;
            const ends = [values[Math.floor(0.04 * values.length)], values[Math.floor(0.96 * values.length)]];
            include(isNear ? ends.map((value) => Math.max(-length, Math.min(length, value))) : ends);
        }
        // What is measured is seen whole, unless it is infinite.
        for (const { f, from, to } of areas) {
            const values = sample(f, [from, to], 200).filter(Number.isFinite).sort((a, b) => a - b);
            if (values.length) include(values.at(-1)! > 20 * length ? [values[Math.floor(0.9 * values.length)]] : [values[0], values.at(-1)!]);
        }
        for (const { heights } of sums) include(heights);
        include([...tangents, ...points].map(({ at }) => at[1]));
        if (high - low < MIN_LENGTH) return [-length / 3, length / 3];
        const margin = 0.12 * (high - low);
        return [Math.max(-MAX_BOUND, low - margin), Math.min(MAX_BOUND, high + margin)];
    }
}

/** Reads the lines of a plot. Throws a `PlotError` that names the wrong line. */
export function readPlot(source: string): Plot {
    const reader = new Reader();
    let count = 0;
    source.split('\n').forEach((text, index) => {
        const line = normalize(text);
        if (!line) return;
        try {
            if (++count > MAX_STATEMENTS) throw new PlotError(`un graphe a au plus ${MAX_STATEMENTS} lignes`);
            reader.read(line);
        } catch (error) {
            if (error instanceof PlotError) throw new PlotError(`ligne ${index + 1} du graphe, ${error.message}`);
            throw error;
        }
    });
    return reader.finish();
}
