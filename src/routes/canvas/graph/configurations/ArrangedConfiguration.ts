import type * as Three from 'three';
import { PanZoomCamera } from '../cameras';
import type { CardSize } from '../cardMetrics';
import type { Box, Size } from '../groupLayout';
import { Configuration } from './Configuration';

const LINK_WIDTH = 1.5;
const MAX_ZOOM = 1.8;

/**
 * A flat layout computed at once from the links and the size of the cards, to read their text.
 * There is no position to save.
 */
export abstract class ArrangedConfiguration extends Configuration {
    /** Below this zoom the text of an arranged neighborhood is hard to read. */
    protected static readonly MIN_READABLE_ZOOM = 0.7;
    protected camera!: PanZoomCamera;
    /** Arranges again before the next frame. */
    protected layoutDirty = false;

    /** Computes the position of the nodes and what is shown. */
    protected abstract arrange(): void;

    createCamera(THREE: typeof Three) { return (this.camera = new PanZoomCamera(THREE)); }
    settingChanged(_key: string) { this.layoutDirty = true; }
    levelsChanged() { this.layoutDirty = true; }

    beforeFrame() {
        if (!this.layoutDirty) return;
        this.layoutDirty = false;
        this.arrange();
    }

    linkWidth() { return LINK_WIDTH; }

    /** Whether the estimated size of a card was too wrong to keep the layout. */
    protected isMisjudged(before: CardSize, after: CardSize) {
        return Math.abs(after.width / after.height - before.width / before.height) + Math.abs(after.height / before.height - 1) > 0.05;
    }

    protected worldSizes(): Size[] {
        const { nodes, growths } = this.graph;
        return nodes.map((_, i) => {
            const size = this.graph.sizeOf(i), height = this.cardHeight(growths[i], size);
            return { width: (height * size.width) / size.height, height };
        });
    }

    /** Zoom at which the box fills the view, with a small margin. */
    protected zoomFor(box: Box) { return 0.94 * Math.min(this.graph.width / box.width, this.graph.height / box.height); }

    protected showBox(box: Box) { this.camera.moveTo(box.x, box.y, Math.min(MAX_ZOOM, this.zoomFor(box))); }

    /** Shows the box, or only what surrounds a node when the text would be too small. `isFilled`: the node leaves the middle rather than showing the outside of the box. */
    protected showAround(index: number, box: Box, isFilled = false) {
        const { target, width, height } = this.graph, zoom = ArrangedConfiguration.MIN_READABLE_ZOOM;
        if (this.zoomFor(box) >= zoom) return this.showBox(box);
        const place = (node: number, middle: number, size: number, view: number) => {
            const room = Math.max(0, (size - 0.94 * view / zoom) / 2);
            return isFilled ? Math.min(middle + room, Math.max(middle - room, node)) : node;
        };
        this.camera.moveTo(place(target[3 * index], box.x, box.width, width), place(target[3 * index + 1], box.y, box.height, height), zoom);
    }
}
