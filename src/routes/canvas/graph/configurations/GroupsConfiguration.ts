import { cssClassName } from '$lib/db/classStyle';
import { DATA_ADDRESS } from '../../embeddedFiles';
import type { CardSize } from '../cardMetrics';
import type { GraphCamera } from '../cameras';
import { GroupLayer } from '../GroupLayer';
import { GroupLayout, type Box, type Group } from '../groupLayout';
import { ArrangedConfiguration } from './ArrangedConfiguration';
import type { GraphHost } from './Configuration';

/** Below this height the cards cannot be aimed at: the title of the groups replaces them. */
const MIN_CLICKABLE_HEIGHT = 6;
/** Height in pixels of the subgroups from which most of them can be read: they appear. */
const MIN_SUBGROUP_HEIGHT = 32;

/**
 * Groups of closely linked nodes, divided into subgroups that appear when zooming. A click on a node rearranges its neighborhood around it.
 * The layout only depends on the links, so there is no position to save.
 */
export class GroupsConfiguration extends ArrangedConfiguration {
    private layer = undefined as GroupLayer | undefined;
    private layout!: GroupLayout;
    /** Node in the middle of the view, with everything shown around it. */
    private focusedId?: number;
    private shown: Set<number> | null = null;
    /** Groups the nodes again before the next frame. */
    private groupingDirty = false;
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
        this.layout = new GroupLayout(nodes.length, ends, levels, { maxMembers: this.settings.groupSize, maxDepth: this.settings.groupDepth });
        this.layer!.setGroups(this.layout.groups, (group) => this.nameOf(group), (group) => this.classNameOf(group));
        this.arrange();
    }

    settingChanged(key: string) {
        if (key === 'groupSize' || key === 'groupDepth') this.groupingDirty = true;
        else super.settingChanged(key);
    }

    beforeFrame() {
        if (this.groupingDirty) {
            this.groupingDirty = false;
            this.graphChanged();
            if (!this.shown) this.graph.fitView(); // the groups are elsewhere now
        }
        super.beforeFrame();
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
    get textDistance() { return this.areNodesHidden ? 0 : Infinity; }
    get arePickable() { return !this.areNodesHidden; }

    drawOverlay() {
        const { width, height } = this.graph;
        this.layer!.update(this.shown ? null : (box) => this.camera.toScreen(box), width, height, (group) => this.isClosed(group));
    }

    fit() { this.showBox(this.visibleBox()); }

    /** The groups are larger than their nodes. */
    fitNodes(camera: GraphCamera, indexes: number[], isWhole: boolean) {
        if (isWhole) this.fit();
        else super.fitNodes(camera, indexes, isWhole);
    }

    goTo(_camera: unknown, index: number) {
        this.focusedId = this.graph.nodes[index].id;
        this.arrange();
        this.showAround(index, this.focusBox);
        this.graph.setBackLabel('← Tous les groupes');
    }

    click(index: number, x: number, y: number) {
        if (this.areNodesHidden) {
            const group = this.groupAt(x, y);
            if (group) this.open(group);
            return group !== undefined;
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
    private get areNodesHidden() { return !this.shown && this.settings.nodeSize * this.camera.pixelScale() < MIN_CLICKABLE_HEIGHT; }

    /** Shows a group, from close enough to see what it contains. */
    private open(group: Group) {
        const zoom = this.openingZoom(group);
        if (this.zoomFor(group) > zoom) this.showBox(group);
        else this.camera.moveTo(group.x, group.y, zoom * 1.01);
    }

    /** Zoom from which a group shows what it contains. */
    private openingZoom({ children }: Group) {
        if (!children.length) return (1.3 * MIN_CLICKABLE_HEIGHT) / this.settings.nodeSize;
        const heights = children.map((child) => child.height).sort((a, b) => a - b);
        return MIN_SUBGROUP_HEIGHT / heights[heights.length >> 1];
    }

    private isClosed(group: Group) {
        return this.areNodesHidden && (!group.children.length || this.camera.pixelScale() < this.openingZoom(group));
    }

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

    /** The smallest group displayed at a point of the view. */
    private groupAt(x: number, y: number) {
        const contains = (group: Group) => {
            const box = this.camera.toScreen(group);
            return Math.abs(box.x - x) < box.width / 2 && Math.abs(box.y - y) < box.height / 2;
        };
        let found: Group | undefined;
        for (const group of this.layout.groups)
            if (group.parent === (found ?? null) && (!found || !this.isClosed(found)) && contains(group)) found = group;
        return found;
    }

    /** The style of the node that names the group. */
    private classNameOf({ hub }: Group) {
        const name = this.graph.nodes[hub]?.class;
        return name ? cssClassName(name) : '';
    }

    private nameOf(group: Group) {
        if (group.hub < 0) return 'Peu reliés';
        const { type, data } = this.graph.nodes[group.hub];
        if (type === 'img') return 'Image';
        if (type === 'audio') return 'Son';
        const name = data?.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(DATA_ADDRESS, '').replace(/[#*_`$]/g, '').split('\n').find((line) => line.trim())?.trim();
        return name || 'Sans nom';
    }
}
