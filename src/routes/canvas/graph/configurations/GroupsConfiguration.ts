import { MIN_TEXT_KEY } from '$lib/configurations';
import { cssClassName } from '$lib/db/classStyle';
import { DATA_ADDRESS } from '../../embeddedFiles';
import { formulasToText, formulaToText } from '../../formulaText';
import type { GraphCamera } from '../cameras';
import { largestText, TEXT_SIZE } from '../cardMetrics';
import { GroupLayer } from '../GroupLayer';
import { GroupLayout, type Box, type Group } from '../groupLayout';
import { ArrangedConfiguration } from './ArrangedConfiguration';
import type { GraphHost } from './Configuration';

/** Size in pixels of the subgroups from which the titles of most of them can be read: they appear. */
const MIN_SUBGROUP_WIDTH = 110, MIN_SUBGROUP_HEIGHT = 44;

/**
 * Groups of closely linked nodes, divided into subgroups that appear when zooming.
 * The layout only depends on the links, so there is no position to save.
 */
export class GroupsConfiguration extends ArrangedConfiguration {
    private layer = undefined as GroupLayer | undefined;
    private layout!: GroupLayout;
    /** Groups the nodes again before the next frame. */
    private groupingDirty = false;
    /** Zoom from which what a group contains is large enough. */
    private contentZooms = new Map<Group, number>();
    /** The smallest text that can be read for which `contentZooms` was computed. */
    private measuredText = 0;
    private covered = new Set<Group>();
    /** The view for which `covered` was computed. */
    private coveredKey = '';

    attach(graph: GraphHost, overlay: HTMLElement) {
        super.attach(graph, overlay);
        this.layer = new GroupLayer();
        overlay.append(this.layer.element);
    }

    detach() { this.layer?.element.remove(); }

    graphChanged() {
        const { nodes, ends, levels } = this.graph;
        this.layout = new GroupLayout(nodes.length, ends, levels, { maxMembers: this.settings.groupSize, maxDepth: this.settings.groupDepth, canName: (index) => nodes[index].type !== 'plot' });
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
            this.graph.fitView(); // the groups are elsewhere now
        }
        super.beforeFrame();
        if (this.measuredText !== this.settings[MIN_TEXT_KEY]) this.measureContent();
    }

    linkOpacity(source: number, target: number) {
        // The links between groups would cover everything.
        return this.layout.groupOf[source] !== this.layout.groupOf[target] ? 0.1 : 0.4;
    }
    isCovered(index: number) { return this.coveredGroups().has(this.layout.groups[this.layout.groupOf[index]]); }

    drawOverlay() {
        const { width, height } = this.graph;
        this.layer!.update((box) => this.camera.toScreen(box), width, height, (group) => this.isClosed(group));
    }

    fit() { this.showBox(this.visibleBox()); }

    /** The groups are larger than their nodes. */
    fitNodes(camera: GraphCamera, indexes: number[], isWhole: boolean) {
        if (isWhole) this.fit();
        else super.fitNodes(camera, indexes, isWhole);
    }

    /** Only the groups that show no node answer: a click on a node selects it, as in the other views. */
    click(index: number, x: number, y: number) {
        const group = index < 0 ? this.groupAt(x, y) : undefined;
        if (!group?.members.every((member) => this.isCovered(member))) return false;
        this.open(group);
        return true;
    }

    /** Shows a group, from close enough to see what it contains. */
    private open(group: Group) {
        const zoom = this.contentZooms.get(group)!;
        if (this.zoomFor(group) > zoom) this.showBox(group);
        else this.camera.moveTo(group.x, group.y, zoom * 1.01);
    }

    /** Measures from which zoom what each group contains is large enough. */
    private measureContent() {
        const { growths } = this.graph;
        this.measuredText = this.settings[MIN_TEXT_KEY];
        this.coveredKey = '';
        // Below the size that can be read, the title of their group replaces the nodes. Larger titles in the nodes do not count, or some groups would open far too small.
        const textOf = (index: number) => {
            const size = this.graph.sizeOf(index), text = (TEXT_SIZE * size.text) / largestText(this.graph.nodes[index]);
            return (this.cardHeight(growths[index], size) * text) / size.height;
        };
        const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];
        this.contentZooms.clear();
        // The subgroups come after their group.
        for (const group of [...this.layout.groups].reverse()) {
            const { children, members } = group;
            this.contentZooms.set(group, children.length
                // The nodes of a subgroup may be large enough before its title.
                ? Math.min(Math.max(MIN_SUBGROUP_WIDTH / median(children.map(({ width }) => width)), MIN_SUBGROUP_HEIGHT / median(children.map(({ height }) => height))), ...children.map((child) => this.contentZooms.get(child)!))
                : this.measuredText / median(members.map(textOf)));
        }
    }

    /** A group can always be seen whole with what it contains, however small: it only closes further away. */
    private isClosed(group: Group) { return this.camera.pixelScale() < 0.99 * Math.min(this.contentZooms.get(group)!, this.zoomFor(group)); }

    /** The groups hidden by their own title, or by the one of a group around them. */
    private coveredGroups() {
        const { width, height } = this.graph, zoom = this.camera.pixelScale();
        const key = `${zoom} ${width} ${height}`;
        if (key !== this.coveredKey) {
            this.coveredKey = key;
            this.covered.clear();
            for (const group of this.layout.groups)
                if ((group.parent && this.covered.has(group.parent)) || this.isClosed(group)) this.covered.add(group);
        }
        return this.covered;
    }

    protected arrange() {
        this.layout.overview(this.worldSizes(), this.graph.target);
        this.measureContent();
        this.graph.move();
        this.graph.restyle();
    }

    private visibleBox(): Box {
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
        if (type === 'plot') return 'Graphe';
        if (type === 'latex') return formulaToText(data ?? '') || 'Sans nom';
        const text = data?.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(DATA_ADDRESS, '') ?? '';
        // The signs of Markdown disappear, but not the `_` that a formula keeps before an index.
        const lines = formulasToText(text).replace(/[#*`$]|(?<![^\s(])_|_(?=\s|$)/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
        // « … is equal to: » says nothing without the formula that follows.
        return (lines[0]?.endsWith(':') ? lines.slice(0, 2).join(' ') : lines[0]) || 'Sans nom';
    }
}
