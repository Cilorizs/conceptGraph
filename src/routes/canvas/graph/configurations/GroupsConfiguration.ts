import type { CardSize } from '../cardMetrics';
import { GroupLayer } from '../GroupLayer';
import { GroupLayout, type Box, type Group } from '../groupLayout';
import { ArrangedConfiguration } from './ArrangedConfiguration';
import type { GraphHost } from './Configuration';

/** Below this height the cards cannot be aimed at: the title of the groups replaces them. */
const MIN_CLICKABLE_HEIGHT = 6;

/**
 * Groups of closely linked nodes. A click on a node rearranges its neighborhood around it.
 * The layout only depends on the links, so there is no position to save.
 */
export class GroupsConfiguration extends ArrangedConfiguration {
    private layer = undefined as GroupLayer | undefined;
    private layout!: GroupLayout;
    /** Node in the middle of the view, with everything shown around it. */
    private focusedId?: number;
    private shown: Set<number> | null = null;
    private focusBox: Box = { x: 0, y: 0, width: 1, height: 1 };

    attach(graph: GraphHost, overlay: HTMLElement) {
        super.attach(graph, overlay);
        this.layer = new GroupLayer();
        overlay.append(this.layer.element);
    }

    detach() {
        this.layer?.element.remove();
        this.focusedId = undefined;
        this.shown = null;
        this.graph.setBackLabel(null);
    }

    graphChanged() {
        const { nodes, ends, levels } = this.graph;
        this.layout = new GroupLayout(nodes.length, ends, levels);
        this.layer!.setGroups(this.layout.groups, (group) => this.nameOf(group));
        this.arrange();
    }

    cardMeasured(before: CardSize, after: CardSize) {
        // The estimate was wrong: make room around the focused node.
        if (this.shown && this.isMisjudged(before, after)) this.layoutDirty = true;
    }

    linkOpacity(source: number, target: number) {
        if (this.isHidden(source) || this.isHidden(target)) return 0;
        // The links between groups would cover everything.
        return !this.shown && this.layout.groupOf[source] !== this.layout.groupOf[target] ? 0.1 : 0.4;
    }
    isHidden(index: number) { return this.shown !== null && !this.shown.has(index); }
    get textDistance() { return this.areGroupsClosed ? 0 : Infinity; }
    get arePickable() { return !this.areGroupsClosed; }

    drawOverlay() {
        const { width, height } = this.graph;
        this.layer!.update(this.shown ? null : (box) => this.camera.toScreen(box), width, height, this.areGroupsClosed);
    }

    fit() { this.showBox(this.visibleBox()); }

    goTo(_camera: unknown, index: number) {
        this.focusedId = this.graph.nodes[index].id;
        this.arrange();
        this.showAround(index, this.focusBox);
        this.graph.setBackLabel('← Tous les groupes');
    }

    click(index: number, x: number, y: number) {
        if (this.areGroupsClosed) {
            const group = this.groupAt(x, y);
            if (group) this.showBox(group);
            return true;
        }
        if (index < 0 || this.graph.nodes[index].id === this.focusedId) return false;
        this.goTo(this.camera, index);
        return true;
    }

    back() {
        if (this.focusedId === undefined) return;
        this.leaveFocus();
        this.arrange();
        this.graph.fitView();
    }

    private leaveFocus() {
        this.focusedId = undefined;
        this.graph.setBackLabel(null);
    }

    /** From afar, only the titles of the groups are shown. */
    private get areGroupsClosed() { return !this.shown && this.settings.nodeSize * this.camera.pixelScale() < MIN_CLICKABLE_HEIGHT; }

    protected arrange() {
        const { target } = this.graph;
        const sizes = this.worldSizes();
        const focused = this.focusedId === undefined ? undefined : this.graph.indexOf(this.focusedId);
        this.shown = null;
        if (focused !== undefined) {
            const { shown, box } = this.layout.focus(focused, sizes, target, (box) => this.zoomFor(box) >= GroupsConfiguration.MIN_READABLE_ZOOM);
            this.shown = shown;
            this.focusBox = box;
        } else {
            this.layout.overview(sizes, target);
            if (this.focusedId !== undefined) this.leaveFocus(); // the node was deleted
        }
        this.graph.move();
        this.graph.restyle();
    }

    private visibleBox(): Box {
        if (this.shown) return this.focusBox;
        const { groups } = this.layout;
        if (!groups.length) return { x: 0, y: 0, width: 1, height: 1 };
        const left = Math.min(...groups.map((g) => g.x - g.width / 2)), right = Math.max(...groups.map((g) => g.x + g.width / 2));
        const top = Math.min(...groups.map((g) => g.y - g.height / 2)), bottom = Math.max(...groups.map((g) => g.y + g.height / 2));
        return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
    }

    private groupAt(x: number, y: number) {
        return this.layout.groups.find((group) => {
            const box = this.camera.toScreen(group);
            return Math.abs(box.x - x) < box.width / 2 && Math.abs(box.y - y) < box.height / 2;
        });
    }

    private nameOf(group: Group) {
        if (!this.layout.isLinked(group.hub)) return 'Sans lien';
        const name = this.graph.nodes[group.hub].data?.replace(/[#*_`$]/g, '').split('\n').find((line) => line.trim())?.trim();
        return name || 'Sans nom';
    }
}
