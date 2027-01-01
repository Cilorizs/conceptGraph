import DOMPurify from 'dompurify';
import type JXG from 'jsxgraph';
import { traceZeros } from './contour';
import { intersect, RATIO, type Plot, type Point } from './plotScript';

/** In the pixels of the drawing, which is then enlarged to the size of the card. */
const WIDTH = 330, HEIGHT = WIDTH / RATIO, FONT_SIZE = 16;

/**
 * JSXGraph only knows plain colors: these stand for those of the style, which follow the text of the node.
 * The number is the one of a `--plot-…` variable, see Canvas.svelte.
 */
const INK = '#0a0b01', GRID = '#0a0b02', CURVES = ['#0a0b03', '#0a0b04', '#0a0b05', '#0a0b06', '#0a0b07'];
const STYLE_COLORS = new Map([[INK, 'currentColor'], [GRID, 'var(--plot-grid)'], ...CURVES.map((color, i): [string, string] => [color, `var(--plot-${i + 1})`])]);

/** The share of a text that is before the place it is anchored to. */
const ANCHORS = { left: 0, middle: 0.5, right: 1 };

const colorOf = (color: number) => CURVES[color % CURVES.length];
let drawingCount = 0;

/** Draws a plot once, as an SVG that holds no more than lines and texts. */
export function drawPlot(library: typeof JXG, { x, y, curves, equations, shapes, lines, areas, sums, tangents, points }: Plot): string {
    const container = document.createElement('div');
    // The SVG refers to its own parts by this name, which must be the only one of the page.
    container.id = `plot-${++drawingCount}`;
    container.style.cssText = `position: fixed; left: -9999px; top: 0; width: ${WIDTH}px; height: ${HEIGHT}px; visibility: hidden`;
    document.body.append(container);
    const still = { fixed: true, highlight: false, withLabel: false };
    const label = { ...still, display: 'internal', fontSize: FONT_SIZE, parse: false, useMathJax: false };
    const axis = {
        strokeColor: INK, strokeWidth: 1, highlight: false,
        ticks: { strokeColor: GRID, strokeOpacity: 1, strokeWidth: 1, minTicksDistance: 32, minorTicks: 0, majorHeight: -1, drawZero: false, label: { ...label, strokeColor: INK } }
    };
    const board = library.JSXGraph.initBoard(container.id, {
        boundingbox: [x[0], y[1], x[1], y[0]], axis: true, keepAspectRatio: false, renderer: 'svg', showNavigation: false, showCopyright: false, showInfobox: false,
        registerEvents: false, defaultAxes: { x: { ...axis, ticks: { ...axis.ticks, minTicksDistance: 46 } }, y: axis }
    } as object);
    try {
        const create = (type: string, parents: unknown[], attributes: object) => board.create(type as 'curve', parents as never, { ...still, ...attributes } as object);
        const shape = (path: Point[], color: string, opacity: number, strokeWidth: number) =>
            create('curve', [path.map(([a]) => a), path.map(([, b]) => b)], { strokeColor: color, strokeWidth, fillColor: color, fillOpacity: opacity });
        const pixel: Point = [(x[1] - x[0]) / WIDTH, (y[1] - y[0]) / HEIGHT];
        const clamp = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, value));
        const write = (text: string, [a, b]: Point, color: string, anchorX: keyof typeof ANCHORS = 'left') => {
            // About the width of the text, for it to stay inside the view.
            const width = 0.58 * FONT_SIZE * text.length * pixel[0], before = ANCHORS[anchorX] * width, edge = 4 * pixel[0];
            create('text', [clamp(a, [x[0] + before + edge, x[1] - (width - before) - edge]), clamp(b, [y[0] + 10 * pixel[1], y[1] - 10 * pixel[1]]), text], { ...label, strokeColor: color, anchorX, anchorY: 'middle', cssStyle: 'font-weight: 700' });
        };
        const values: Point[] = [];
        /** Writes the value of a surface, away from the numbers of the vertical axis and from the other values. */
        const writeValue = (text: string, [a, b]: Point) => {
            const half = 0.29 * FONT_SIZE * text.length * pixel[0], numbers = -32 * pixel[0], gap = 5 * pixel[0];
            if (x[0] <= 0 && x[1] >= 0 && a + half > numbers && a - half < 0) a = a < numbers / 2 ? numbers - half : half + gap;
            const isTaken = (b: number) => values.some(([c, d]) => Math.abs(c - a) < 2 * half && Math.abs(d - b) < 17 * pixel[1]);
            for (let i = 1; i < 12 && isTaken(b); i++) b += (i % 2 ? i : -i) * 17 * pixel[1];
            values.push([a, b]);
            write(text, [a, b], INK, 'middle');
        };
        // Far outside the view, a shape is cut a little beyond its edge.
        const inView = (value: number) => clamp(value, [y[0] - (y[1] - y[0]), y[1] + (y[1] - y[0])]);

        for (const { f, g, from, to, label: text, color } of areas) {
            const follow = (edge: (x: number) => number) => Array.from({ length: 201 }, (_, i): Point => {
                const a = from + ((to - from) * i) / 200;
                return [a, edge(a)];
            }).filter(([, b]) => !Number.isNaN(b)).map(([a, b]): Point => [a, inView(b)]);
            const base = g ?? (() => 0), top = follow(f), bottom = g ? follow(g) : top.map(([a]): Point => [a, 0]);
            if (!top.length || !bottom.length) continue;
            shape([...top, ...bottom.reverse(), top[0]], colorOf(color), 0.35, 0);
            // In the middle of the surface, not of the interval: it is where there is room.
            const weights = top.map(([a, b]) => Math.abs(b - inView(base(a))) || 0), total = weights.reduce((sum, weight) => sum + weight, 0);
            const middle = total ? top.reduce((sum, [a], i) => sum + a * weights[i], 0) / total : (from + to) / 2;
            const height = (clamp(f(middle), y) + clamp(base(middle), y)) / 2;
            if (text) writeValue(text, [middle, Number.isFinite(height) ? height : 0]);
        }
        for (const { from, to, heights, label: text, color } of sums) {
            const width = (to - from) / heights.length;
            heights.forEach((height, i) => {
                const a = from + i * width, b = inView(height);
                if (!Number.isNaN(height)) shape([[a, 0], [a, b], [a + width, b], [a + width, 0], [a, 0]], colorOf(color), 0.3, heights.length > 60 ? 0.3 : 1);
            });
            const highest = Math.max(0, ...heights.filter(Number.isFinite));
            if (text) writeValue(text, [(from + to) / 2, clamp(highest, y) + 12 * pixel[1]]);
        }
        for (const { path, isFilled, name, nameAt: [a, b], color } of shapes) {
            shape(path, colorOf(color), isFilled ? 0.3 : 0, 2.2);
            if (name) write(name, isFilled ? [a, b] : [a + 6 * pixel[0], b + 11 * pixel[1]], colorOf(color), isFilled ? 'middle' : 'left');
        }
        for (const { through: [a, b], name, color } of lines) {
            create('line', [a, b], { strokeColor: colorOf(color), strokeWidth: 2.2 });
            if (name) write(name, [(a[0] + b[0]) / 2 + 6 * pixel[0], (a[1] + b[1]) / 2 + 11 * pixel[1]], colorOf(color));
        }
        for (const { f, within, color } of equations) {
            const across = intersect(within.x, x), up = intersect(within.y, y);
            if (across[0] >= across[1] || up[0] >= up[1]) continue;
            // In only one curve, cut between its lines.
            const path = traceZeros(f, across, up, 150, 100).flatMap((line): Point[] => [...line, [NaN, NaN]]);
            if (path.length) shape(path, colorOf(color), 0, 2.2);
        }
        const names: Point[] = [];
        for (const { f, domain, name, color } of curves) {
            const [from, to] = intersect(domain, x);
            if (from >= to) continue;
            // Not a `functiongraph`, which compiles a text: the page forbids it.
            create('curve', [(a: number) => a, (a: number) => f(a), from, to], { strokeColor: colorOf(color), strokeWidth: 2.2 });
            if (!name) continue;
            // Beside the curve, where it leaves the view on the right.
            for (let i = 97; i > 3; i--) {
                const a = from + ((to - from) * i) / 100, b = f(a);
                if (b < y[0] + 14 * pixel[1] || b > y[1] - 14 * pixel[1] || !Number.isFinite(b)) continue;
                if (names.some(([c, d]) => Math.abs(c - a) < 24 * pixel[0] && Math.abs(d - b) < 18 * pixel[1])) continue;
                names.push([a, b]);
                const rises = f(a + pixel[0]) > b;
                write(name, [a - 6 * pixel[0], b + (rises ? 10 : 12) * pixel[1]], colorOf(color), 'right');
                break;
            }
        }
        for (const { at: [a, b], slope } of tangents) {
            create('line', [[a, b], [a + 1, b + slope]], { strokeColor: INK, strokeWidth: 1.5, dash: 2 });
            create('point', [a, b], { size: 2.5, face: 'o', strokeColor: INK, fillColor: INK });
        }
        for (const { at: [a, b], name } of points) {
            create('point', [a, b], { size: 3, face: 'o', strokeColor: INK, fillColor: INK });
            if (name) write(name, [a + 7 * pixel[0], b + 10 * pixel[1]], INK);
        }
        return toMarkup(container.querySelector('svg')!);
    } finally {
        library.JSXGraph.freeBoard(board);
        container.remove();
    }
}

function toMarkup(svg: SVGSVGElement) {
    for (const element of svg.querySelectorAll<SVGElement>('*')) if (element.getAttribute('display') === 'none' || element.style.display === 'none') element.remove();
    svg.removeAttribute('style');
    svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
    for (const name of ['width', 'height']) svg.setAttribute(name, '100%');
    const markup = svg.outerHTML.replace(/#0a0b0\d/gi, (color) => STYLE_COLORS.get(color.toLowerCase()) ?? color);
    return DOMPurify.sanitize(markup, { USE_PROFILES: { svg: true } });
}
