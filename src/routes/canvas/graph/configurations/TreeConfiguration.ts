import type { CardSize } from '../cardMetrics';
import { buildAdjacency } from '../communities';
import type { Box } from '../groupLayout';
import { layoutTree } from '../treeLayout';
import { ArrangedConfiguration } from './ArrangedConfiguration';
import type { GraphHost } from './Configuration';

/** Only the surroundings of the selected node, as a tree growing from it. */
export class TreeConfiguration extends ArrangedConfiguration {
    private neighbors: number[][] = [];
    private centerId?: number;
    /** Nodes that were in the middle before. */
    private history: number[] = [];
    private parents = new Map<number, number>();
    private box: Box = { x: 0, y: 0, width: 1, height: 1 };

    attach(graph: GraphHost, overlay: HTMLElement) {
        super.attach(graph, overlay);
        this.centerId = graph.selectedId ?? this.centerId;
    }

    detach() {
        this.history = [];
        this.graph.setBackLabel(null);
    }

    graphChanged() {
        const { nodes, ends } = this.graph;
        this.neighbors = buildAdjacency(nodes.length, ends);
        this.history = this.history.filter((id) => this.graph.indexOf(id) !== undefined);
        this.arrange();
        this.updateBack();
    }

    settingChanged(key: string) {
        super.settingChanged(key);
        this.beforeFrame();
        this.graph.fitView();
    }

    cardMeasured(before: CardSize, after: CardSize) {
        if (this.isMisjudged(before, after)) this.layoutDirty = true;
    }

    isHidden(index: number) { return !this.parents.has(index); }

    linkOpacity(source: number, target: number) {
        if (this.isHidden(source) || this.isHidden(target)) return 0;
        // The links outside the tree stay visible, without hiding its shape.
        return this.parents.get(source) === target || this.parents.get(target) === source ? 0.7 : 0.12;
    }

    fit() {
        const center = this.centerIndex();
        if (center !== undefined) this.showAround(center, this.box, true);
    }

    goTo(_camera: unknown, index: number) {
        const { id } = this.graph.nodes[index];
        if (id !== this.centerId && this.centerId !== undefined) this.history.push(this.centerId);
        this.moveTo(id);
    }

    click(index: number) {
        if (index < 0 || this.graph.nodes[index].id === this.centerId) return false;
        this.goTo(this.camera, index);
        return true;
    }

    back() {
        const previous = this.history.pop();
        if (previous !== undefined) this.moveTo(previous);
    }

    private moveTo(id: number) {
        this.centerId = id;
        this.arrange();
        this.graph.fitView();
        this.updateBack();
    }

    private updateBack() { this.graph.setBackLabel(this.history.length ? '← Nœud précédent' : null); }

    private centerIndex() { return this.centerId === undefined ? undefined : this.graph.indexOf(this.centerId); }

    /** Without any selection, starts from the most general node. */
    private defaultCenter() {
        const { nodes, levels } = this.graph;
        const importance = (index: number) => levels[index] * 1000 + this.neighbors[index].length;
        return nodes.length ? nodes.reduce((best, _, i) => (importance(i) > importance(best) ? i : best), 0) : undefined;
    }

    protected arrange() {
        const { nodes, target } = this.graph;
        // The node in the middle may have been deleted.
        const center = this.centerIndex() ?? this.defaultCenter();
        this.parents = new Map();
        if (center === undefined) return;
        this.centerId = nodes[center].id;

        const { parents, positions, box } = layoutTree(center, this.neighbors, this.worldSizes(), this.graph.levels, this.settings.depth, this.settings.shape);
        const x = target[3 * center], y = target[3 * center + 1];
        this.parents = parents;
        this.box = { ...box, x: x + box.x, y: y + box.y };
        nodes.forEach((_, i) => {
            // The hidden nodes wait in the middle, and spread from there when they appear.
            const [dx, dy] = positions.get(i) ?? [0, 0];
            target[3 * i] = x + dx;
            target[3 * i + 1] = y + dy;
        });
        this.graph.move();
        this.graph.restyle();
    }
}
