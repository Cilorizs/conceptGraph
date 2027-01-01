import type JXG from 'jsxgraph';
import { PlotError } from './formula';
import { readPlot } from './plotScript';

/** The plots already drawn, least recently used first: the same text always gives the same drawing. */
const drawn = new Map<string, string>();
const MAX_DRAWN = 300;

/** The library is as large as the rest of the page: it only comes with the first plot. */
let library: Promise<typeof JXG> | undefined;
const loadLibrary = () => library ??= import('jsxgraph').then((module) => module.default, (error) => {
    library = undefined; // it can be tried again
    throw error;
});

/** The drawings wait for each other, to leave the page free in between. */
let queue: Promise<unknown> = Promise.resolve();
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

async function draw(source: string) {
    const [JXG, { drawPlot }] = await Promise.all([loadLibrary(), import('./drawPlot')]);
    await nextTask();
    const markup = drawn.get(source) ?? drawPlot(JXG, readPlot(source));
    drawn.delete(source);
    drawn.set(source, markup);
    if (drawn.size > MAX_DRAWN) drawn.delete(drawn.keys().next().value!);
    return markup;
}

/** The place of a plot, at its final size, filled as soon as it is drawn. Its class is styled in Canvas.svelte. */
export function createPlotElement(source: string): HTMLElement {
    const element = document.createElement('div');
    element.className = 'plot-view';
    const show = (markup: string) => { element.innerHTML = markup; }; // cleaned by `drawPlot`
    const fail = (message: string) => {
        element.classList.add('plot-error');
        element.textContent = message;
    };
    const known = drawn.get(source);
    if (known !== undefined) {
        show(known);
        return element;
    }
    const error = findPlotError(source);
    if (error) {
        fail(error);
        return element;
    }
    queue = queue.then(() => draw(source)).then(show, (cause) => {
        console.error(cause);
        fail("Le graphe n'a pas pu être dessiné");
    });
    return element;
}

/** What is wrong in the text of a plot, for the user. */
export function findPlotError(source: string): string | undefined {
    try {
        readPlot(source);
    } catch (error) {
        if (!(error instanceof PlotError)) throw error;
        return error.message[0].toUpperCase() + error.message.slice(1);
    }
}
