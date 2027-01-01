import type { Node } from '$lib/db/schema';
import type { NodeHTMLElementDrawer } from '../NodeHTMLElementDrawer';
import type { CardSize, CardStyle } from './cardMetrics';
import { isReadable, largestText, MIN_TEXT_SHARE, MIN_WORD_SHARE, parseColor, TEXT_SIZE } from './cardMetrics';

const BUILD_BUDGET_MS = 5;

/** Screen projection of the nodes; `depth` is the distance to the camera (1 in 2D). */
export type Projection = {
    x: Float32Array; y: Float32Array; depth: Float32Array;
    width: Float32Array; height: Float32Array;
};

/** The closest to the camera first, then to the middle of the view: in 2D, every node is at the same distance. */
export function sortByProximity(indexes: number[], { x, y, depth }: Pick<Projection, 'x' | 'y' | 'depth'>, middleX: number, middleY: number) {
    const fromMiddle = (index: number) => Math.hypot(x[index] - middleX, y[index] - middleY);
    return indexes.sort((a, b) => depth[a] - depth[b] || fromMiddle(a) - fromMiddle(b));
}

/** Shows the real HTML of the nodes that are visible and large enough to be read. */
export class LabelLayer {
    readonly element = document.createElement('div');
    private probe = document.createElement('div');
    private styles = new Map<string, CardStyle>();
    private shown = new Map<number, HTMLElement>(); // by node index
    private naturalSizes = new WeakMap<HTMLElement, CardSize>();

    constructor(private drawer: NodeHTMLElementDrawer, private onResize: () => void) {
        Object.assign(this.element.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' });
        this.probe.style.visibility = 'hidden';
        this.element.append(this.probe);
        // An image has no size until it is loaded.
        this.element.addEventListener('load', (event) => {
            const label = (event.target as HTMLElement).closest<HTMLElement>('.node');
            if (label) this.naturalSizes.delete(label);
            this.onResize();
        }, true);
    }

    /** Everything already measured must then be invalidated. */
    setCardSize(maxWidth: number, height: number) {
        this.element.style.setProperty('--node-max-width', `${maxWidth}px`);
        this.element.style.setProperty('--node-height', `${height}px`);
    }

    isShown(index: number) { return this.shown.has(index); }

    clear() {
        for (const element of this.shown.values()) element.remove();
        this.shown.clear();
    }

    /** Forgets the measured size of a node, or everything derived from the CSS. */
    invalidate(node: Node | null) {
        if (node) {
            if (this.drawer.hasElement(node.id)) this.naturalSizes.delete(this.drawer.getElement(node));
        } else {
            this.styles.clear();
            this.naturalSizes = new WeakMap();
        }
    }

    getStyle(className: string): CardStyle {
        let style = this.styles.get(className);
        if (!style) {
            this.probe.className = className;
            const css = getComputedStyle(this.probe);
            const fontSize = parseFloat(css.fontSize);
            const [r, g, b] = parseColor(css.borderTopColor);
            style = {
                fill: parseColor(css.backgroundColor),
                border: [r, g, b],
                borderWidth: parseFloat(css.borderTopWidth) || 0,
                borderRadius: parseFloat(css.borderTopLeftRadius) || 0,
                padding: parseFloat(css.paddingLeft) || 0,
                minWidth: parseFloat(css.minWidth) || 0,
                height: parseFloat(css.height) || 1,
                maxWidth: parseFloat(css.maxWidth) || Infinity,
                lineHeight: parseFloat(css.lineHeight) || fontSize * 1.5,
                font: `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
            };
            this.styles.set(className, style);
        }
        return style;
    }

    /**
     * Returns true when readable nodes are still waiting for their HTML.
     * `onMeasured` receives the exact size of the nodes displayed for the first time,
     * `onToggled` the nodes whose HTML appears or disappears.
     */
    update(nodes: Node[], sizes: CardSize[], p: Projection, viewWidth: number, viewHeight: number, maxDepth: number, minText: number, maxLabels: number,
        isCovered: (index: number) => boolean, onMeasured: (index: number, size: CardSize) => void, onToggled: (index: number) => void): boolean {
        const readable: number[] = [];
        for (let i = 0; i < nodes.length; i++) {
            if (!isReadable(p.height[i], sizes[i], minText) || p.depth[i] <= 0 || p.depth[i] > maxDepth) continue;
            if (Math.abs(p.x[i] - viewWidth / 2) > (viewWidth + p.width[i]) / 2) continue;
            if (Math.abs(p.y[i] - viewHeight / 2) > (viewHeight + p.height[i]) / 2) continue;
            if (isCovered(i)) continue;
            readable.push(i);
        }
        // Also the order in which the missing HTML is built.
        const wanted = sortByProximity(readable, p, viewWidth / 2, viewHeight / 2).slice(0, maxLabels);

        const kept = new Set(wanted);
        for (const [index, element] of this.shown) {
            if (kept.has(index)) continue;
            element.remove();
            this.shown.delete(index);
            onToggled(index);
        }

        const deadline = performance.now() + BUILD_BUDGET_MS;
        let waiting = false;
        for (const index of wanted) {
            if (this.shown.has(index)) continue;
            if (!this.drawer.hasElement(nodes[index].id) && performance.now() > deadline) {
                waiting = true;
                continue;
            }
            const element = this.drawer.getElement(nodes[index]);
            element.querySelector('audio')?.style.setProperty('pointer-events', 'auto');
            this.element.append(element);
            this.shown.set(index, element);
            onToggled(index);
        }

        const unmeasured = [...this.shown].filter(([, element]) => !this.naturalSizes.has(element));
        fitText(unmeasured.map(([, element]) => element));
        // Every read happens before the writes below: the browser computes the layout once.
        for (const [index, element] of unmeasured) {
            const size = { width: element.offsetWidth, height: Math.max(1, element.offsetHeight), text: 0 };
            // The titles are reduced with the rest, see `fitText`.
            size.text = largestText(nodes[index]) * (parseFloat(element.style.fontSize) || TEXT_SIZE) / TEXT_SIZE;
            this.naturalSizes.set(element, size);
            onMeasured(index, size);
        }

        const byDepth = [...this.shown.keys()].sort((a, b) => p.depth[b] - p.depth[a] || a - b);
        byDepth.forEach((index, rank) => {
            const element = this.shown.get(index)!;
            const scale = p.height[index] / this.naturalSizes.get(element)!.height;
            element.style.zIndex = String(rank);
            element.style.transform = `translate(${p.x[index]}px, ${p.y[index]}px) translate(-50%, -50%) scale(${scale})`;
        });
        return waiting;
    }
}

type Fitted = { element: HTMLElement; share: number };

const resize = ({ element, share }: Fitted) => { element.style.fontSize = `${TEXT_SIZE * share}px`; };

/** The texts only have sizes that are multiples of this share: the browser prepares the fonts of the formulas for each size, which is slow. */
const SHARE_STEP = 0.04;

/** How many times the height of a text is measured, at most. */
const MAX_TRIES = 6;

/** Reduces the text of the nodes where it is higher than the card. */
function fitHeight(items: Fitted[]) {
    // All the nodes at once: the browser computes the layout only once for each try.
    for (let left = MAX_TRIES; left && items.length; left--) {
        items = items.flatMap((item) => {
            const { scrollHeight, clientHeight } = item.element;
            if (scrollHeight <= clientHeight + 1) return [];
            const ratio = clientHeight / scrollHeight;
            // A smaller text also has fewer lines: about the square root is enough. The last try is sure to fit.
            const wanted = item.share * (left > 1 ? ratio ** 0.6 : ratio * 0.9);
            const rounded = Math.min(item.share - SHARE_STEP, Math.floor(wanted / SHARE_STEP) * SHARE_STEP);
            return [{ item, share: Math.max(MIN_TEXT_SHARE, rounded) }];
        }).map(({ item, share }) => {
            item.share = share;
            resize(item);
            return item;
        });
    }
}

/** Reduces the text of the nodes where it is higher than the card, or where a word or a formula is wider. */
export function fitText(elements: HTMLElement[]) {
    for (const { style } of elements) style.fontSize = style.overflowWrap = '';
    const items = elements.map((element) => ({ element, share: 1 }));
    fitHeight(items);

    // Twice: the second time the longest words are cut, and only a formula may still be too wide.
    for (const isLast of [false, true]) {
        const wide = items.flatMap((item) => {
            const { clientWidth, scrollWidth } = item.element;
            // The padding is not reduced with the text.
            return scrollWidth > clientWidth ? [{ item, share: (item.share * 0.97 * clientWidth) / scrollWidth }] : [];
        });
        const cut: Fitted[] = [];
        for (const { item, share } of wide) {
            const least = MIN_WORD_SHARE * item.share;
            item.share = share;
            if (!isLast && share < least) {
                item.share = least;
                item.element.style.overflowWrap = 'anywhere';
                cut.push(item);
            }
            resize(item);
        }
        fitHeight(cut); // the words that are cut take more lines
    }
}
