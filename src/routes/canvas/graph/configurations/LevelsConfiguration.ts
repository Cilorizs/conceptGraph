import type { CardSize } from '../cardMetrics';
import { boundsOf } from '../cameras';
import { LevelLayer } from '../LevelLayer';
import { LevelLayout } from '../levelLayout';
import { ArrangedConfiguration } from './ArrangedConfiguration';
import type { GraphHost } from './Configuration';

const STRIP_MARGIN = 20;
/** Leaves room on the sides for the names of the levels. */
const NAMES_MARGIN = 1.12;

/** The graph directed downwards: one band per level, the highest at the top. */
export class LevelsConfiguration extends ArrangedConfiguration {
    private layer = undefined as LevelLayer | undefined;
    private layout?: LevelLayout;
    /** Whether the next layout only makes room for the cards, without moving them to another row. */
    private keepsRows = false;

    attach(graph: GraphHost, overlay: HTMLElement) {
        super.attach(graph, overlay);
        this.layer = new LevelLayer();
        overlay.append(this.layer.element);
    }

    detach() { this.layer?.element.remove(); }

    graphChanged() {
        this.keepsRows = false;
        this.arrange();
    }
    levelsChanged() {
        super.levelsChanged();
        this.keepsRows = false;
    }
    settingChanged(key: string) {
        super.settingChanged(key);
        this.keepsRows = false;
    }

    cardMeasured(before: CardSize, after: CardSize) {
        if (this.isMisjudged(before, after)) this.respace();
    }

    /** A node belongs to its level: it goes back to its place. */
    nodeReleased() { this.respace(); }

    /** The links are long and many: they must not hide each other. */
    linkOpacity() { return 0.2; }

    drawOverlay() {
        this.layer!.update((y) => this.camera.toScreen({ x: 0, y, width: 0, height: 0 }).y, this.graph.height, STRIP_MARGIN);
    }

    fit() {
        if (!this.layout) return;
        const { box } = this.layout;
        this.showBox({ ...box, width: box.width * NAMES_MARGIN });
    }

    fitNodes(_camera: unknown, indexes: number[]) {
        const box = boundsOf(this.graph.target, this.graph.cardSizes, indexes);
        this.showBox({ ...box, width: box.width * NAMES_MARGIN });
    }

    private respace() {
        if (!this.layoutDirty) this.keepsRows = true;
        this.layoutDirty = true;
    }

    protected arrange() {
        const { levels, ends, target } = this.graph;
        if (this.keepsRows && this.layout) this.layout.respace(this.worldSizes(), target, this.camera.destination);
        else {
            this.layout = new LevelLayout(levels, ends);
            this.layout.arrange(this.worldSizes(), target);
        }
        this.keepsRows = false;
        this.layer!.setBands(this.layout.bands);
        this.graph.move();
        this.graph.restyle();
    }
}
