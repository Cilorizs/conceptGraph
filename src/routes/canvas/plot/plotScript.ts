import { traceZeros } from './contour';
import { derive, findFunction, isReserved, normalize, parseFormula, PlotError, type Evaluate, type Expression, type Names } from './formula';

export type Point = [x: number, y: number];
export type Range = [from: number, to: number];
export type Box = { x: Range; y: Range };
/** Width of a plot, for a height of 1. */
export const RATIO = 1.5;

/** What a plot shows. Each part has a number, `color`, the same for what goes together. */
export type Plot = {
    x: Range;
    y: Range;
    /** Each one is drawn over its `domain`, which may be infinite. */
    curves: { f: Evaluate; domain: Range; name?: string; color: number }[];
    /** Where `f` is zero, inside a part of the plane. */
    equations: { f: (x: number, y: number) => number; within: Box; color: number }[];
    /** Segments, circles and polygons. Only the last ones are filled. */
    shapes: { path: Point[]; isFilled: boolean; name?: string; nameAt: Point; color: number }[];
    lines: { through: [Point, Point]; name?: string; color: number }[];
    /** Between the curve and the axis, or down to the curve of `g`. */
    areas: { f: Evaluate; g?: Evaluate; from: number; to: number; label?: string; color: number }[];
    /** The rectangles of a sum, from the left. */
    sums: { from: number; to: number; heights: number[]; label?: string; color: number }[];
    tangents: { at: Point; slope: number; color: number }[];
    points: { at: Point; name?: string }[];
};

const MAX_STATEMENTS = 50, MAX_RECTANGLES = 200;
/** Beyond them, the graduations could not be drawn. */
const MAX_BOUND = 1e6, MIN_LENGTH = 1e-3;
const DEFAULT_X: Range = [-5, 5];
const EVERYWHERE: Range = [-Infinity, Infinity];

export const intersect = ([a, b]: Range, [c, d]: Range): Range => [Math.max(a, c), Math.min(b, d)];
const distance = ([a, b]: Point, [c, d]: Point) => Math.hypot(c - a, d - b);
const halfway = ([a, b]: Point, [c, d]: Point): Point => [(a + c) / 2, (b + d) / 2];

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
const SHAPES = ['segment', 'droite', 'cercle', 'polygone'], MEASURES = ['integrale', 'tangente', ...Object.keys(SUMS)];

function sample(f: Evaluate, [from, to]: Range, count: number) {
    return Array.from({ length: count + 1 }, (_, i) => f(from + ((to - from) * i) / count));
}

/** Simpson's rule. Not a number when the function has no value somewhere. */
function integrate(f: Evaluate, from: number, to: number) {
    const count = 1000, values = sample(f, [from, to], count);
    return (values.reduce((total, value, i) => total + value * (i === 0 || i === count ? 1 : i % 2 ? 4 : 2), 0) * (to - from)) / count / 3;
}

export const formatNumber = (value: number) => String(Number(value.toPrecision(4)));

const around = ([from, to]: Range, length: number): Range => [(from + to - length) / 2, (from + to + length) / 2];

/** The corners of what an equation draws, if it does not go to infinity. */
function findExtent({ f, within }: Plot['equations'][number]): Point[] {
    for (const size of [10, 100]) {
        const box: Range = [-size, size], x = intersect(within.x, box), y = intersect(within.y, box);
        if (x[0] >= x[1] || y[0] >= y[1]) continue;
        const points = traceZeros(f, x, y, 80, 80).flat(), xs = points.map(([a]) => a), ys = points.map(([, b]) => b);
        if (!points.length || [...xs, ...ys].some((value) => Math.abs(value) > 0.999 * size)) continue;
        const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b)), most = (values: number[]) => values.reduce((a, b) => Math.max(a, b));
        return [[least(xs), least(ys)], [most(xs), most(ys)]];
    }
    return [];
}

class Reader {
    private names: Names = { numbers: new Map(), functions: new Map() };
    private points = new Map<string, Point>();
    private shapeNames = new Set<string>();
    /** Whether a unit must have the same length on both axes, for a circle to look like one. */
    private isSquare = false;
    private colors = new Map<string, number>();
    private colorCount = 0;
    private x?: Range;
    private y?: Range;
    private plot: Plot = { x: [0, 0], y: [0, 0], curves: [], equations: [], shapes: [], lines: [], areas: [], sums: [], tangents: [], points: [] };

    read(line: string) {
        // `x^2, 0 <= x <= 2` only holds for some places.
        const parts = splitArguments(line), within: Box = { x: EVERYWHERE, y: EVERYWHERE };
        let isLimited = false;
        while (/[<>]/.test(parts[parts.length - 1])) {
            const { axis, range } = this.readRange(parts.pop()!);
            if (!parts.length) {
                if (!range.every(Number.isFinite)) throw new PlotError("écrivez l'intervalle sous la forme « 0 <= x <= 3 »");
                this[axis] = range;
                return;
            }
            within[axis] = intersect(within[axis], range);
            if (within[axis][0] >= within[axis][1]) throw new PlotError("l'intervalle est vide");
            isLimited = true;
        }
        const text = isLimited ? parts.join(',') : line;
        if (/[<>]/.test(text)) throw new PlotError("l'intervalle se met à la fin de la ligne : « x^2, 0 <= x <= 3 »");

        const sides = text.split('=').map((side) => side.trim());
        if (sides.length > 2) throw new PlotError('il y a plusieurs signes « = »');
        if (sides.length === 1) return this.draw(sides[0], undefined, isLimited ? within : undefined);
        const [left, right] = sides;
        if (!left || !right) throw new PlotError('il manque un côté du signe « = »');

        const call = /^(\p{L}[\p{L}\d_]*)('*)\s*\(\s*(\p{L})\s*\)$/u.exec(left);
        // `sin(x) = y` is an equation: the sine is already known.
        const isDefinition = call && !isReserved(call[1]);
        if (isDefinition && call[2]) throw new PlotError("une dérivée ne se définit pas : prenez un nom sans « ' »");
        if (isDefinition) return this.addFunction(call[1], parseFormula(right, this.names, call[3]), within);
        if (NAME.test(left) && left !== 'x' && left !== 'y') return this.draw(right, left, isLimited ? within : undefined);

        const a = parseFormula(left, this.names, 'x', true), b = parseFormula(right, this.names, 'x', true);
        if (left === 'y' && !b.usesY) return this.addCurve(b, within);
        if (!a.usesX && !a.usesY && !b.usesX && !b.usesY) throw new PlotError("il n'y a ni x ni y dans cette équation");
        this.isSquare = true;
        this.plot.equations.push({ f: (x, y) => a.evaluate(x, y) - b.evaluate(x, y), within, color: this.colorCount++ });
    }

    /** Reads `0 <= x <= 3`, or only one of its sides, in any order. */
    private readRange(text: string): { axis: 'x' | 'y'; range: Range } {
        const parts = text.split(/[<>]=?/).map((part) => part.trim()), signs = text.match(/[<>]/g)!;
        const place = parts.findIndex((part) => part === 'x' || part === 'y');
        if (place < 0) throw new PlotError('seuls x et y peuvent avoir un intervalle');
        if (parts.length > 3 || (parts.length === 3 && (place !== 1 || signs[0] !== signs[1]))) throw new PlotError("écrivez l'intervalle sous la forme « 0 <= x <= 3 »");
        const range: Range = [...EVERYWHERE];
        parts.forEach((part, i) => {
            // The bound is the lowest one when it comes before a `<`, or after a `>`.
            if (i !== place) range[i < place === (signs[0] === '<') ? 0 : 1] = this.readNumber(part);
        });
        if (range[1] - range[0] < MIN_LENGTH) throw new PlotError("l'intervalle est vide ou trop petit");
        return { axis: parts[place] as 'x' | 'y', range };
    }

    /** What a line draws, and the name it is given. */
    private draw(text: string, name?: string, within?: Box) {
        const point = this.readPoint(text);
        const command = simplify(COMMAND.exec(text)?.[1] ?? ''), inside = insideParentheses(text.replace(/^\p{L}+\s*/u, ''));
        const isCommand = inside !== undefined && (SHAPES.includes(command) || MEASURES.includes(command));
        if (within && (point || isCommand)) throw new PlotError('seules les courbes peuvent être limitées à un intervalle');
        if (point) {
            if (name) {
                this.claim(name);
                this.points.set(name, point);
            }
            this.plot.points.push({ at: point, name });
            return;
        }
        if (isCommand) return SHAPES.includes(command) ? this.addShape(command, splitArguments(inside), name) : this.measure(command, splitArguments(inside), name);

        const expression = parseFormula(text, this.names);
        if (!name) {
            if (!expression.usesX) throw new PlotError('il n\'y a rien à dessiner : écrivez une fonction de x, ou donnez un nom à ce nombre');
            // `f'(x)` is named after itself.
            this.addCurve(expression, within, /^(\p{L}[\p{L}\d_]*'+)\s*\(\s*x\s*\)$/u.exec(text)?.[1]);
        } else if (expression.usesX) this.addFunction(name, expression, within);
        else {
            if (within) throw new PlotError('un nombre n\'a pas d\'intervalle');
            this.claim(name);
            this.names.numbers.set(name, expression.evaluate(0));
        }
    }

    private addShape(command: string, parts: string[], name?: string) {
        if (name) {
            this.claim(name);
            this.shapeNames.add(name);
        }
        const color = this.colorCount++;
        if (command === 'polygone') {
            if (parts.length < 3) throw new PlotError('un polygone a au moins trois points : « Polygone(A, B, C) »');
            const corners = parts.map((part) => this.findPoint(part));
            const middle = corners.reduce<Point>(([a, b], [c, d]) => [a + c / corners.length, b + d / corners.length], [0, 0]);
            this.isSquare = true;
            this.plot.shapes.push({ path: [...corners, corners[0]], isFilled: true, name, nameAt: middle, color });
            return;
        }
        if (parts.length !== 2) throw new PlotError(command === 'cercle' ? 'écrivez « Cercle(A, 2) »' : `écrivez « ${command === 'droite' ? 'Droite' : 'Segment'}(A, B) »`);
        const a = this.findPoint(parts[0]);
        if (command === 'cercle') {
            // Given by its radius, or by one of its points.
            const through = this.points.get(parts[1]) ?? this.readPoint(parts[1]), radius = through ? distance(a, through) : this.readNumber(parts[1]);
            if (!(radius > 0)) throw new PlotError('le rayon doit être positif');
            const at = (angle: number): Point => [a[0] + radius * Math.cos(angle), a[1] + radius * Math.sin(angle)];
            this.isSquare = true;
            this.plot.shapes.push({ path: Array.from({ length: 121 }, (_, i) => at((i * Math.PI) / 60)), isFilled: false, name, nameAt: at(Math.PI / 4), color });
            return;
        }
        const b = this.findPoint(parts[1]);
        if (distance(a, b) === 0) throw new PlotError('les deux points sont au même endroit');
        if (command === 'droite') this.plot.lines.push({ through: [a, b], name, color });
        else this.plot.shapes.push({ path: [a, b], isFilled: false, name, nameAt: halfway(a, b), color });
    }

    private findPoint(text: string) {
        const point = this.points.get(text) ?? this.readPoint(text);
        if (!point) throw new PlotError(`« ${text} » n'est pas un point`);
        return point;
    }

    private measure(command: string, parts: string[], name?: string) {
        if (command === 'tangente') {
            if (parts.length !== 2) throw new PlotError('écrivez « Tangente(1, f) »');
            // In both orders, as in GeoGebra, from a number or a point.
            const [place, curve] = this.names.functions.has(parts[0].replace(/'+$/, '')) ? [parts[1], parts[0]] : parts;
            const { f, color } = this.readFunction(curve);
            const x = this.points.get(place)?.[0] ?? this.readNumber(place), slope = derive(f)(x), y = f(x);
            if (!Number.isFinite(slope) || !Number.isFinite(y)) throw new PlotError('la courbe n\'a pas de tangente ici');
            this.plot.tangents.push({ at: [x, y], slope, color });
            return;
        }
        const isSum = command !== 'integrale';
        // The area between two curves: `Intégrale(f, g, 0, 2)`.
        const g = !isSum && parts.length === 4 ? this.readFunction(parts.splice(1, 1)[0]).f : undefined;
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
            value = integrate(g ? (x) => f(x) - g(x) : f, from, to);
            this.plot.areas.push({ f, g, from, to, color, label: this.label(name, value) });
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
        const color = this.colors.get(text);
        if (color !== undefined) return { f: this.names.functions.get(text)!.evaluate, color };
        const known = NAME.test(text.replace(/'+$/, '')) ? findFunction(text, this.names) : undefined;
        return { f: (known ?? parseFormula(text, this.names)).evaluate, color: this.colorCount++ };
    }

    private readPoint(text: string): Point | undefined {
        const parts = splitArguments(insideParentheses(text) ?? '');
        if (parts.length === 2) return [this.readNumber(parts[0]), this.readNumber(parts[1])];
    }

    private claim(name: string) {
        if (isReserved(name)) throw new PlotError(`« ${name} » a déjà un sens : prenez un autre nom`);
        if (this.names.numbers.has(name) || this.names.functions.has(name) || this.points.has(name) || this.shapeNames.has(name)) throw new PlotError(`« ${name} » est déjà défini`);
    }

    private addFunction(name: string, expression: Expression, within?: Box) {
        this.claim(name);
        const color = this.colorCount;
        // Elsewhere, it does not exist for the other lines either.
        this.names.functions.set(name, { ...expression, evaluate: this.addCurve(expression, within, name) });
        this.colors.set(name, color);
    }

    private addCurve({ evaluate }: Expression, within?: Box, name?: string): Evaluate {
        if (within && within.y !== EVERYWHERE) throw new PlotError("l'intervalle d'une fonction porte sur x");
        const domain = within?.x ?? EVERYWHERE;
        // A bound that was computed may be missed by a hair.
        const [from, to] = domain.map((bound, i) => Number.isFinite(bound) ? bound + (i ? 1e-9 : -1e-9) * (1 + Math.abs(bound)) : bound);
        const f: Evaluate = domain === EVERYWHERE ? evaluate : (x) => x >= from && x <= to ? evaluate(x) : NaN;
        this.plot.curves.push({ f, domain, name, color: this.colorCount++ });
        return f;
    }

    finish(): Plot {
        const { plot } = this;
        if (Object.values(plot).every((part) => part === plot.x || part === plot.y || !part.length)) throw new PlotError('il n\'y a rien à dessiner');
        const seen = [...plot.shapes.flatMap(({ path }) => path), ...plot.lines.flatMap(({ through }) => through), ...plot.equations.flatMap(findExtent), ...[...plot.tangents, ...plot.points].map(({ at }) => at)];
        plot.x = this.x ?? this.chooseX(seen);
        plot.y = this.y ?? this.chooseY(plot.x, seen);
        if (this.isSquare && !(this.x && this.y)) {
            // The axis that was chosen decides, or else the one that needs the most room.
            const forX = plot.x[1] - plot.x[0], forY = RATIO * (plot.y[1] - plot.y[0]);
            const width = this.x ? forX : this.y ? forY : Math.max(forX, forY);
            plot.x = this.x ?? around(plot.x, width);
            plot.y = this.y ?? around(plot.y, width / RATIO);
        }
        return plot;
    }

    /** Around what the lines name, or else around the origin. */
    private chooseX(seen: Point[]): Range {
        const { curves, areas, sums } = this.plot;
        const places = [...[...areas, ...sums].flatMap(({ from, to }) => [from, to]), ...curves.flatMap(({ domain }) => domain.filter(Number.isFinite)), ...seen.map(([x]) => x)];
        if (!places.length) return DEFAULT_X;
        const from = Math.min(0, ...places), to = Math.max(0, ...places), margin = Math.max(1, 0.35 * (to - from));
        return [from - margin, to + margin];
    }

    private chooseY(x: Range, seen: Point[]): Range {
        const { curves, areas, sums } = this.plot, length = x[1] - x[0];
        let low = 0, high = 0;
        const include = (values: number[]) => {
            for (const value of values) if (Number.isFinite(value)) {
                low = Math.min(low, value);
                high = Math.max(high, value);
            }
        };
        for (const { f, domain } of curves) {
            const values = sample(f, intersect(domain, x), 200).filter(Number.isFinite).sort((a, b) => a - b);
            if (!values.length) continue;
            // A curve that goes to infinity must not crush the others, nor itself.
            const isNear = values.filter((value) => Math.abs(value) <= length).length > values.length / 3;
            const ends = [values[Math.floor(0.04 * values.length)], values[Math.floor(0.96 * values.length)]];
            include(isNear ? ends.map((value) => Math.max(-length, Math.min(length, value))) : ends);
        }
        // What is measured is seen whole, unless it is infinite.
        for (const { f, g, from, to } of areas) {
            const values = [f, ...(g ? [g] : [])].flatMap((edge) => sample(edge, [from, to], 200)).filter(Number.isFinite).sort((a, b) => a - b);
            if (values.length) include(values.at(-1)! > 20 * length ? [values[Math.floor(0.9 * values.length)]] : [values[0], values.at(-1)!]);
        }
        for (const { heights } of sums) include(heights);
        include(seen.map(([, y]) => y));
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
