import type * as Three from 'three';
import type { Class, Link, Node } from '$lib/server/db/schema';
import { onNodeClickEvent } from '../eventDispacher.ts';
import type { NodeHTMLElementDrawer } from '../NodeHTMLElementDrawer';
import { FlyCamera, PanZoomCamera, type GraphCamera, type Vec3 } from './cameras';
import { estimateCardSize, linkWidth, type CardSize } from './cardMetrics';
import { defaultSimulationParams, type SimulationParams } from './forces';
import { GraphScene } from './GraphScene';
import { GroupLayer } from './GroupLayer';
import { GroupLayout, type Box, type Group, type Size } from './groupLayout';
import { LabelLayer, type Projection } from './LabelLayer';
import { mergeSettings } from './settings';
import type { SimulationFrame, SimulationMessage } from './simulation.worker';

export type GraphMode = '2d' | '3d' | 'groups';
type GraphData = { nodes: Node[]; links: Link[]; classes: Class[] };

export const MODE_KEY = 'graphMode';
const CLICK_TOLERANCE = 4;
/** Share of the remaining distance covered by each frame between two simulation steps. */
const SMOOTHING = 0.35;
const SMOOTHING_FRAMES = 20;
/** Height of a line of text in a node, before scaling: 1.5 x 100px, plus the padding and a border. */
const LINE_HEIGHT = 180;
/** World width of every link in the group view, where all the cards have similar sizes. */
const GROUP_LINK_WIDTH = 1.5;
const MIN_FOCUS_ZOOM = 0.7;
const MAX_FOCUS_ZOOM = 1.8;
/** Below this height the cards of the group view cannot be aimed at: a click zooms on the group. */
const MIN_CLICKABLE_HEIGHT = 6;

export function isTextField(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
    return target instanceof HTMLInputElement &&
        ['text', 'search', 'email', 'password', 'tel', 'url', 'number'].includes(target.type);
}

/**
 * The graph, in 2D, in 3D or by groups. All modes read the same nodes. 2D leaves z untouched,
 * and the group view has a layout of its own, which never replaces the saved positions.
 * The layout runs in a worker, the GPU draws every card and link, and HTML is only
 * used for the nodes that can be read.
 */
export class ConceptGraph {
    mode: GraphMode = '2d';
    simpleDistance = 20000;
    hiddenDistance = 1_000_000;
    private scaling = {
        '2d': { baseSize: 16, levelMultiplier: 1.6 },
        '3d': { baseSize: 5, levelMultiplier: 1.6 },
        groups: { baseSize: 16, levelMultiplier: 1.12 }
    };
    private params: SimulationParams = { ...defaultSimulationParams };

    private THREE!: typeof Three;
    private root?: HTMLElement;
    private worker?: Worker;
    private labels!: LabelLayer;
    private scene!: GraphScene;
    private view!: GraphCamera;
    private text: CanvasRenderingContext2D | null = null;

    private data!: GraphData;
    private nodes: Node[] = [];
    private links: Link[] = [];
    private ends = new Uint32Array(0);
    private indexes = new Map<number, number>();
    private levels: number[] = [];
    private sizes: CardSize[] = [];
    private positions = new Float32Array(0);
    private target = new Float32Array(0);
    private projection!: Projection;
    private version = 0;

    private groupLayer = undefined as GroupLayer | undefined;
    private layout?: GroupLayout;
    /** Node in the middle of the group view, with everything shown around it. */
    private focusedId?: number;
    private shown: Set<number> | null = null;
    private layoutDirty = false;
    private focusBox: Box = { x: 0, y: 0, width: 1, height: 1 };
    /** Called when the group view focuses on a node, or goes back to the overview. */
    onFocusChange: (focused: boolean) => void = () => {};

    private highlightedLinks = new Set<Link>();
    private subgraphLinks = new Set<Link>();
    private dirtyCards = new Set<number>();
    private linksDirty = false;
    private levelsDirty = false;
    private redraw = false;
    private smoothingFrames = 0;
    /** The first step recenters the layout around the origin: jump to it, then frame it. */
    private awaitingFirstStep = false;
    private simulating = true;
    private controlsEnabled = true;
    private dragged: { index: number; position: Vec3 } | null = null;
    private frameRequest = 0;
    private lastFrame = 0;
    private cleanup = new AbortController();

    constructor(private drawer: NodeHTMLElementDrawer) {}

    /** Everything the sliders control, as saved in the database. */
    public getSettings() {
        const { scaling, params, simpleDistance, hiddenDistance } = this;
        return structuredClone({ scaling, params, simpleDistance, hiddenDistance });
    }

    /** To call before draw(). */
    public applySettings(saved: unknown) { Object.assign(this, mergeSettings(this.getSettings(), saved)); }

    get simulationParams(): Readonly<SimulationParams> { return this.params; }
    get nodeBaseSize() { return this.scaling[this.mode].baseSize; }
    get nodeLevelMultiplier() { return this.scaling[this.mode].levelMultiplier; }

    public async draw(container: HTMLElement, data: GraphData) {
        this.THREE = await import('three');
        this.root = container;
        this.cleanup = new AbortController();
        this.text = document.createElement('canvas').getContext('2d');
        this.labels = new LabelLayer(this.drawer, () => { this.redraw = true; });
        this.drawer.onChange = (nodeId) => this.styleChanged(nodeId);
        this.drawer.updateClassesStyle(data.classes);

        const worker = this.worker = new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data: frame }: MessageEvent<SimulationFrame>) => this.receive(frame);
        this.send({ type: 'params', params: this.params });

        this.groupLayer = new GroupLayer();
        container.append(this.groupLayer.element, this.labels.element);
        this.listen(container);
        this.createView();
        this.update(data);
        this.fitView();
        this.sendRunning();
        this.frameRequest = requestAnimationFrame(this.frame);
    }

    public destroy() {
        if (!this.root) return;
        cancelAnimationFrame(this.frameRequest);
        this.cleanup.abort();
        this.worker?.terminate();
        this.labels.clear();
        this.labels.element.remove();
        this.groupLayer?.element.remove();
        this.scene.dispose();
        this.drawer.onChange = () => {};
        this.root = undefined;
    }

    public setMode(mode: GraphMode) {
        if (mode === this.mode) return;
        if (this.root) this.syncPositions();
        this.mode = mode;
        this.focusedId = undefined;
        this.shown = null;
        this.onFocusChange(false);
        localStorage.setItem(MODE_KEY, mode);
        if (!this.root) return; // still loading: draw() will use the new mode
        this.scene.dispose();
        this.createView();
        this.indexes.clear(); // start again from the positions of the nodes
        this.update(this.data);
        this.positions.set(this.target);
        this.scene.setPositions(this.positions);
        this.sendRunning();
        this.fitView();
    }

    /** Must be called when nodes or links were added or removed. */
    public update(data: GraphData) {
        if (!this.root) return;
        this.data = data;
        const oldIndexes = this.indexes, oldPositions = this.positions, oldSizes = this.sizes;
        this.nodes = [...data.nodes];
        this.links = [...data.links];
        this.indexes = new Map(this.nodes.map((node, i) => [node.id, i]));
        this.levels = this.nodes.map((node) => node.lvl ?? 1);

        // The database stores ids; the rest of the application follows references.
        this.links = this.links.filter((link) => this.indexes.has(this.idOf(link.source)) && this.indexes.has(this.idOf(link.target)));
        this.ends = new Uint32Array(this.links.length * 2);
        this.links.forEach((link: any, i) => {
            const source = this.indexes.get(this.idOf(link.source))!, target = this.indexes.get(this.idOf(link.target))!;
            this.ends[2 * i] = source;
            this.ends[2 * i + 1] = target;
            if (typeof link.source !== 'object') link.source = this.nodes[source];
            if (typeof link.target !== 'object') link.target = this.nodes[target];
        });

        const count = this.nodes.length;
        this.positions = new Float32Array(count * 3);
        this.sizes = [];
        const spawn = this.view.spawnPoint();
        this.nodes.forEach((node, i) => {
            const old = oldIndexes.get(node.id);
            if (old !== undefined) this.sizes[i] = oldSizes[old];
            const known = old !== undefined ? oldPositions.subarray(3 * old, 3 * old + 3) : [node.x, node.y, node.z];
            for (let axis = 0; axis < 3; axis++) this.positions[3 * i + axis] = known[axis] ?? spawn[axis];
        });
        this.target = this.positions.slice();
        this.projection = {
            x: new Float32Array(count), y: new Float32Array(count), depth: new Float32Array(count),
            width: new Float32Array(count), height: new Float32Array(count)
        };

        this.labels.clear();
        this.dragged = null;
        this.scene.setGraph(count, this.ends);
        this.scene.setPositions(this.positions);
        this.styleChanged(null);
        this.linksDirty = true;
        this.levelsDirty = false;
        this.version++;
        this.layout = undefined;
        if (this.mode === 'groups') {
            this.layout = new GroupLayout(count, this.ends, this.levels);
            this.groupLayer!.setGroups(this.layout.groups, (group) => this.nameOf(group));
            this.arrange();
            return;
        }
        this.send({
            type: 'data', version: this.version, dims: this.mode === '3d' ? 3 : 2, ids: this.nodes.map((node) => node.id),
            levels: this.levels, positions: this.positions, links: this.ends
        });
    }

    public updateNode(node: Node) { this.drawer.updateNode(node); }

    public updateNodeSize(nodeId: number) {
        const index = this.indexes.get(nodeId);
        if (index === undefined) return;
        this.levels[index] = this.nodes[index].lvl ?? 1;
        this.dirtyCards.add(index);
        this.linksDirty = true;
        this.layoutDirty = true;
    }

    /** Applied on the next frame, so that many nodes can change at once. */
    public updateForce() { this.levelsDirty = true; }

    public setNodeBaseSize(size: number) {
        this.scaling[this.mode].baseSize = size;
        this.allCardsDirty();
        this.layoutDirty = true;
    }

    public setNodeLevelMultiplier(multiplier: number) {
        this.scaling[this.mode].levelMultiplier = multiplier;
        this.allCardsDirty();
        this.layoutDirty = true;
    }

    public setLODDistances(simpleDistance: number, hiddenDistance: number) {
        this.simpleDistance = simpleDistance;
        this.hiddenDistance = hiddenDistance;
        this.redraw = true;
    }

    public hightlightLinks(links: Link[]) {
        this.highlightedLinks = new Set(links);
        this.linksDirty = true;
    }

    public hightlightSubgraphLinks(links: Link[]) {
        this.subgraphLinks = new Set(links);
        this.linksDirty = true;
    }

    public toggleSimulation(toggle: boolean) {
        this.simulating = toggle;
        this.sendRunning();
    }

    public toggleControls(toggle: boolean) {
        this.controlsEnabled = toggle;
        if (!this.root) return;
        this.view.enabled = toggle;
        if (!toggle) this.view.releaseKeys();
    }

    public setLinkForce(linkStrength: number) { this.setParams({ linkStrength }); }
    public setChargeForce(chargeStrength: number) { this.setParams({ chargeStrength }); }
    public setTheta(theta: number) { this.setParams({ theta }); }
    public setAlphaDecay(alphaDecay: number) { this.setParams({ alphaDecay }); }
    public setChargeTicksSkipped(ticks: number) { this.setParams({ chargeTicksSkipped: Math.max(0, Math.trunc(ticks)) }); }

    public moveCameraToNode(node: Node) {
        const index = this.indexes.get(node.id);
        if (index === undefined || !this.root) return;
        if (this.mode === 'groups') return this.focusNode(index);
        this.view.focus(this.positionOf(index), this.scene.sizes[2 * index], this.scene.sizes[2 * index + 1]);
    }

    public fitView() {
        if (!this.root) return;
        if (this.layout) this.showBox(this.visibleBox());
        else this.view.fit(this.positions);
        this.redraw = true;
    }

    /** Group view: leaves the focused node and shows every group again. */
    public showOverview() {
        if (this.focusedId === undefined) return;
        this.focusedId = undefined;
        this.arrange();
        this.fitView();
        this.onFocusChange(false);
    }

    /** Copies the current layout into the nodes. Needed before reading node.x, y or z. */
    public syncPositions() { for (const node of this.nodes) this.syncPosition(node); }

    public syncPosition(node: Node) {
        const index = this.indexes.get(node.id);
        // The group view does not move the nodes of the other views.
        if (index === undefined || this.mode === 'groups') return;
        node.x = this.target[3 * index];
        node.y = this.target[3 * index + 1];
        if (this.mode === '3d' || node.z == null) node.z = this.target[3 * index + 2];
    }

    private frame = (now: number) => {
        this.frameRequest = requestAnimationFrame(this.frame);
        const seconds = Math.min(0.1, (now - this.lastFrame) / 1000);
        this.lastFrame = now;

        if (this.levelsDirty) {
            this.levelsDirty = false;
            this.send({ type: 'levels', levels: this.levels });
        }
        if (this.layoutDirty) {
            this.layoutDirty = false;
            if (this.layout) this.arrange();
        }
        let changed = this.view.update(seconds) || this.redraw;
        this.redraw = false;
        if (this.smoothingFrames > 0) {
            this.smooth();
            changed = true;
        }
        if (this.dirtyCards.size) {
            for (const index of this.dirtyCards) this.writeCard(index);
            this.dirtyCards.clear();
            this.scene.cardsChanged();
            changed = true;
        }
        if (this.linksDirty) {
            this.linksDirty = false;
            this.writeLinks();
            changed = true;
        }
        if (!changed) return;

        this.project();
        let maxDepth = this.mode === '3d' ? Math.min(this.simpleDistance, this.hiddenDistance) : Infinity;
        if (this.areGroupsClosed()) maxDepth = 0; // their title replaces their content
        const waiting = this.labels.update(this.nodes, this.levels, this.projection, this.width, this.height, maxDepth, (index, size) => {
            const { width, height } = this.sizes[index];
            // The estimated size was wrong: make room around the focused node.
            if (this.shown && Math.abs(size.width / size.height - width / height) + Math.abs(size.height / height - 1) > 0.05) this.layoutDirty = true;
            this.sizes[index] = size;
            this.dirtyCards.add(index);
        });
        if (waiting) this.redraw = true;
        this.updateGroupLayer();
        this.scene.render(this.view.camera, this.view.pixelScale(), this.mode === '3d' ? this.hiddenDistance : 1e30);
    };

    private get width() { return this.root!.clientWidth; }
    private get height() { return this.root!.clientHeight; }

    private createView() {
        this.scene = new GraphScene(this.THREE, this.mode === '3d');
        this.scene.canvas.style.display = 'block';
        this.root!.prepend(this.scene.canvas);
        this.awaitingFirstStep = this.mode !== 'groups';
        this.view = this.mode === '3d' ? new FlyCamera(this.THREE) : new PanZoomCamera(this.THREE);
        this.view.enabled = this.controlsEnabled;
        this.resize();
    }

    private resize() {
        this.scene.resize(this.width, this.height);
        this.view.resize(this.width, this.height);
    }

    private send(message: SimulationMessage, transfer: Transferable[] = []) { this.worker?.postMessage(message, transfer); }
    private sendRunning() { this.send({ type: 'running', running: this.simulating && !document.hidden && this.mode !== 'groups' }); }

    private setParams(params: Partial<SimulationParams>) {
        Object.assign(this.params, params);
        this.send({ type: 'params', params: this.params });
    }

    private receive({ version, positions }: SimulationFrame) {
        // A frame computed before the last update describes other nodes.
        if (version === this.version) {
            this.target.set(positions);
            this.smoothingFrames = SMOOTHING_FRAMES;
            if (this.awaitingFirstStep) {
                this.awaitingFirstStep = false;
                this.positions.set(positions);
                this.fitView();
            }
        }
        this.send({ type: 'buffer', buffer: positions.buffer as ArrayBuffer }, [positions.buffer]);
    }

    private smooth() {
        const last = --this.smoothingFrames === 0;
        const { positions, target } = this;
        if (this.dragged) target.set(this.dragged.position, 3 * this.dragged.index);
        for (let i = 0; i < positions.length; i++)
            positions[i] = last ? target[i] : positions[i] + (target[i] - positions[i]) * SMOOTHING;
        if (this.dragged) positions.set(this.dragged.position, 3 * this.dragged.index);
        this.scene.setPositions(positions);
    }

    private styleChanged(nodeId: number | null) {
        if (nodeId === null) {
            this.labels.invalidate(null);
            this.allCardsDirty();
            return;
        }
        const index = this.indexes.get(nodeId);
        if (index === undefined) return;
        this.labels.invalidate(this.nodes[index]);
        delete this.sizes[index];
        this.dirtyCards.add(index);
    }

    private allCardsDirty() { for (let i = 0; i < this.nodes.length; i++) this.dirtyCards.add(i); }

    private worldHeight(index: number, size: CardSize) {
        const line = this.nodeBaseSize * Math.pow(this.nodeLevelMultiplier, this.levels[index]);
        // By groups, the text keeps its size and the card grows with the number of lines.
        if (this.mode === 'groups') return (line * size.height) / LINE_HEIGHT;
        return this.mode === '3d' ? line + 1 : line;
    }

    private sizeOf(index: number): CardSize {
        const style = this.labels.getStyle(this.drawer.getClassName(this.nodes[index]));
        return this.sizes[index] ??= estimateCardSize(this.nodes[index], style, (text) => {
            this.text!.font = style.font;
            return this.text!.measureText(text).width;
        });
    }

    private isHidden(index: number) { return this.shown !== null && !this.shown.has(index); }

    private nameOf(group: Group) {
        if (!this.layout!.isLinked(group.hub)) return 'Sans lien';
        const name = this.nodes[group.hub].data?.replace(/[#*_`$]/g, '').split('\n').find((line) => line.trim())?.trim();
        return name || 'Sans nom';
    }

    /** Computes the layout of the group view. The nodes then move to their new place. */
    private arrange() {
        const sizes: Size[] = this.nodes.map((_, i) => {
            const size = this.sizeOf(i), height = this.worldHeight(i, size);
            return { width: (height * size.width) / size.height, height };
        });
        const focused = this.focusedId === undefined ? undefined : this.indexes.get(this.focusedId);
        this.shown = null;
        if (focused !== undefined) {
            // The other nodes move around it.
            const { shown, box } = this.layout!.focus(focused, sizes, this.target, (box) => this.zoomFor(box) >= MIN_FOCUS_ZOOM);
            this.shown = shown;
            this.focusBox = box;
        } else {
            this.layout!.overview(sizes, this.target);
            if (this.focusedId !== undefined) {
                this.focusedId = undefined; // the node was deleted
                this.onFocusChange(false);
            }
        }
        this.smoothingFrames = SMOOTHING_FRAMES;
        this.allCardsDirty();
        this.linksDirty = true;
    }

    private focusNode(index: number) {
        this.focusedId = this.nodes[index].id;
        this.arrange();
        // Never so far that the text cannot be read: the node then stays in the middle.
        const { focusBox: box } = this;
        if (this.zoomFor(box) >= MIN_FOCUS_ZOOM) this.showBox(box);
        else (this.view as PanZoomCamera).moveTo(this.target[3 * index], this.target[3 * index + 1], MIN_FOCUS_ZOOM);
        this.onFocusChange(true);
    }

    /** Zoom at which the box fills the view, with a small margin. */
    private zoomFor(box: Box) { return 0.94 * Math.min(this.width / box.width, this.height / box.height); }

    private showBox(box: Box) {
        (this.view as PanZoomCamera).moveTo(box.x, box.y, Math.min(MAX_FOCUS_ZOOM, this.zoomFor(box)));
    }

    private visibleBox(): Box {
        if (this.shown) return this.focusBox;
        const groups = this.layout!.groups;
        const left = Math.min(...groups.map((g) => g.x - g.width / 2)), right = Math.max(...groups.map((g) => g.x + g.width / 2));
        const top = Math.min(...groups.map((g) => g.y - g.height / 2)), bottom = Math.max(...groups.map((g) => g.y + g.height / 2));
        if (!groups.length) return { x: 0, y: 0, width: 1, height: 1 };
        return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
    }

    private updateGroupLayer() {
        const view = this.view;
        const toScreen = this.layout && !this.shown && view instanceof PanZoomCamera ? (box: Box) => view.toScreen(box) : null;
        this.groupLayer!.update(toScreen, this.width, this.height, this.areGroupsClosed());
    }

    /** From afar, the group view only shows the titles of the groups. */
    private areGroupsClosed() {
        return this.layout !== undefined && !this.shown && this.nodeBaseSize * this.view.pixelScale() < MIN_CLICKABLE_HEIGHT;
    }

    private groupAt(x: number, y: number) {
        const view = this.view as PanZoomCamera;
        return this.layout?.groups.find((group) => {
            const box = view.toScreen(group);
            return Math.abs(box.x - x) < box.width / 2 && Math.abs(box.y - y) < box.height / 2;
        });
    }

    private writeCard(index: number) {
        const node = this.nodes[index];
        const style = this.labels.getStyle(this.drawer.getClassName(node));
        const size = this.sizeOf(index);
        const height = this.isHidden(index) ? 0 : this.worldHeight(index, size);
        const { sizes, fills, borders } = this.scene;
        sizes[2 * index] = (height * size.width) / size.height;
        sizes[2 * index + 1] = height;
        fills.set(style.fill, 4 * index);
        fills[4 * index + 3] *= height ? this.drawer.getOpacity(node.id) : 0;
        borders.set(style.border, 4 * index);
        borders[4 * index + 3] = style.borderWidth / size.height;
    }

    private writeLinks() {
        const { linkWidths, linkColors } = this.scene;
        this.links.forEach((link, i) => {
            const highlighted = this.highlightedLinks.has(link);
            const source = this.ends[2 * i], target = this.ends[2 * i + 1];
            const width = this.layout ? GROUP_LINK_WIDTH : linkWidth(this.levels[source], this.levels[target]);
            let opacity = this.subgraphLinks.has(link) ? 1 : 0.4;
            if (this.isHidden(source) || this.isHidden(target)) opacity = 0;
            // The links between groups would cover everything.
            else if (this.layout && !this.shown && this.layout.groupOf[source] !== this.layout.groupOf[target]) opacity = 0.1;
            linkWidths[i] = width * (highlighted ? 2.5 : 1);
            linkColors.set(highlighted && opacity ? [1, 1, 0, 1] : [1, 1, 1, opacity], 4 * i);
        });
        this.scene.linksChanged();
    }

    private project() {
        const { camera } = this.view;
        const m = new this.THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()).elements;
        const { x, y, depth, width, height } = this.projection;
        const { positions } = this, { sizes } = this.scene;
        const halfWidth = this.width / 2, halfHeight = this.height / 2, scale = this.view.pixelScale();
        const flat = this.mode !== '3d';
        for (let i = 0; i < x.length; i++) {
            const px = positions[3 * i], py = positions[3 * i + 1], pz = flat ? 0 : positions[3 * i + 2];
            const w = m[3] * px + m[7] * py + m[11] * pz + m[15];
            x[i] = halfWidth + (halfWidth * (m[0] * px + m[4] * py + m[8] * pz + m[12])) / w;
            y[i] = halfHeight - (halfHeight * (m[1] * px + m[5] * py + m[9] * pz + m[13])) / w;
            depth[i] = w;
            width[i] = (sizes[2 * i] * scale) / w;
            height[i] = (sizes[2 * i + 1] * scale) / w;
        }
    }

    private pick(x: number, y: number): number {
        const p = this.projection;
        let found = -1;
        if (this.areGroupsClosed()) return found;
        for (let i = 0; i < p.x.length; i++) {
            const maxDepth = this.mode === '3d' ? this.hiddenDistance : Infinity;
            if (p.depth[i] <= 0 || p.depth[i] > maxDepth || this.isHidden(i)) continue;
            // Tiny nodes keep a clickable area of a few pixels.
            if (Math.abs(p.x[i] - x) > Math.max(4, p.width[i] / 2) || Math.abs(p.y[i] - y) > Math.max(4, p.height[i] / 2)) continue;
            // HTML is displayed above the cards.
            const above = found < 0 || (this.labels.isShown(i) !== this.labels.isShown(found)
                ? this.labels.isShown(i) : p.depth[i] <= p.depth[found]);
            if (above) found = i;
        }
        return found;
    }

    private positionOf(index: number): Vec3 {
        return [this.positions[3 * index], this.positions[3 * index + 1], this.positions[3 * index + 2]];
    }

    private dragNode(index: number, dx: number, dy: number) {
        const m = this.view.camera.matrixWorld.elements;
        const world = this.projection.depth[index] / this.view.pixelScale();
        const down = this.mode === '3d' ? -world : world;
        const position = this.dragged?.position ?? this.positionOf(index);
        for (let axis = 0; axis < 3; axis++) position[axis] += m[axis] * dx * world + m[4 + axis] * dy * down;
        this.dragged = { index, position };
        this.smoothingFrames = SMOOTHING_FRAMES;
        if (this.mode !== 'groups') this.send({ type: 'drag', index, position });
    }

    private click(index: number, event: PointerEvent, x: number, y: number) {
        if (this.areGroupsClosed()) {
            const group = this.groupAt(x, y);
            if (group) this.showBox(group);
            return;
        }
        if (index < 0) return;
        const node = this.nodes[index];
        const refocus = this.layout !== undefined && !event.ctrlKey && !event.shiftKey && this.focusedId !== node.id;
        if (refocus) this.focusNode(index);
        onNodeClickEvent(node as any, event, refocus);
    }

    private listen(root: HTMLElement) {
        const { signal } = this.cleanup;
        let pointer: { id: number; x: number; y: number; node: number; version: number; moved: boolean } | null = null;
        const local = (event: MouseEvent) => {
            const box = root.getBoundingClientRect();
            return [event.clientX - box.left, event.clientY - box.top] as const;
        };
        const release = () => {
            if (this.dragged) this.send({ type: 'release', index: this.dragged.index });
            this.dragged = null;
            pointer = null;
        };

        root.addEventListener('pointerdown', (event) => {
            if (!this.controlsEnabled || event.button !== 0 || (event.target as HTMLElement).closest('audio')) return;
            const [x, y] = local(event);
            pointer = { id: event.pointerId, x, y, node: this.pick(x, y), version: this.version, moved: false };
            root.setPointerCapture(event.pointerId);
        }, { signal });
        root.addEventListener('pointermove', (event) => {
            const [x, y] = local(event);
            if (!pointer) {
                root.style.cursor = this.controlsEnabled && this.pick(x, y) >= 0 ? 'pointer' : 'grab';
                return;
            }
            if (event.pointerId !== pointer.id) return;
            if (pointer.version !== this.version) return release();
            const dx = x - pointer.x, dy = y - pointer.y;
            if (!pointer.moved && Math.hypot(dx, dy) < CLICK_TOLERANCE) return;
            pointer.moved = true;
            pointer.x = x;
            pointer.y = y;
            if (pointer.node >= 0) this.dragNode(pointer.node, dx, dy);
            else this.view.drag(dx, dy);
        }, { signal });
        root.addEventListener('pointerup', (event) => {
            const isClick = pointer !== null && !pointer.moved;
            const clicked = pointer && !pointer.moved && pointer.version === this.version ? pointer.node : -1;
            release();
            if (isClick) this.click(clicked, event, ...local(event));
        }, { signal });
        root.addEventListener('pointercancel', release, { signal });
        root.addEventListener('wheel', (event) => {
            event.preventDefault();
            if (!this.controlsEnabled) return;
            const unit = event.deltaMode === 1 ? 25 : event.deltaMode === 2 ? 500 : 1;
            this.view.wheel(event.deltaY * unit, ...local(event));
        }, { signal, passive: false });

        window.addEventListener('keydown', (event) => {
            if (!this.controlsEnabled || event.ctrlKey || event.metaKey || event.altKey || isTextField(event.target)) return;
            if (event.target instanceof HTMLInputElement && event.code.startsWith('Arrow')) return;
            this.view.key(event.code, true);
        }, { signal });
        window.addEventListener('keyup', (event) => this.view.key(event.code, false), { signal });
        window.addEventListener('blur', () => this.view.releaseKeys(), { signal });
        document.addEventListener('visibilitychange', () => this.sendRunning(), { signal });
        const observer = new ResizeObserver(() => this.resize());
        observer.observe(root);
        signal.addEventListener('abort', () => observer.disconnect());
    }

    private idOf(endpoint: any): number { return typeof endpoint === 'object' ? endpoint.id : endpoint; }
}
