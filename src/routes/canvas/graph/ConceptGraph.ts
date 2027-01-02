import type * as Three from 'three';
import { BACKGROUND_KEY, HEIGHT_KEY, configurationIds, isConfigurationId, isLight, isShared, toHexColor, MAX_WIDTH_KEY, MIN_TEXT_KEY, type ConfigurationId, type SavedConfiguration } from '$lib/configurations';
import type { Class, GraphLink, Node } from '$lib/db/schema';
import { onNodeClickEvent, onNodeDoubleClickEvent } from '../eventDispacher.ts';
import { clearSelection, selectSources } from '../nodeSelection.ts';
import type { NodeHTMLElementDrawer } from '../NodeHTMLElementDrawer';
import type { GraphCamera, Vec3 } from './cameras';
import { estimateCardSize, isReadable, type CardSize } from './cardMetrics';
import { createConfiguration } from './configurations';
import type { Configuration, GraphHost, PathEnds } from './configurations/Configuration';
import { GraphScene } from './GraphScene';
import { LabelLayer, type Projection } from './LabelLayer';
import { highestOf, levelGrowths } from './levelGrowth';
import { placeNewNodes } from './placement';

type GraphData = { nodes: Node[]; links: GraphLink[]; classes: Class[] };

/** Where the browser remembers the last configuration used. */
const LAST_CONFIGURATION_KEY = 'graphMode';
/** Of the links outside the subgraph shown: many overlap, so they must be fainter than the nodes. */
const FADED_LINK_OPACITY = 0.01;
const CLICK_TOLERANCE = 4;
/** Longest time in milliseconds, and distance in pixels, between the two clicks of a double click. */
const DOUBLE_CLICK_DELAY = 400;
const DOUBLE_CLICK_TOLERANCE = 8;
/** Share of the remaining distance covered by each frame when the nodes move. */
const SMOOTHING = 0.35;
const SMOOTHING_FRAMES = 20;
/** Around the selected nodes, which keep the style of their class. */
const HALO_COLORS = { source: [0.435, 0.659, 0.863], target: [0.925, 0.416, 0.322] };
/** How much a link takes the color of its source node. */
const LINK_TINT = 0.55;
/** The nodes are measured with the font of the page, which must be there. Longest wait for it, in milliseconds. */
const FONT_DELAY = 3000;
/** Distance in pixels from which a dot can be clicked. */
const DOT_REACH = 7;
/** In the pixels of the node before scaling, like its border. */
const HALO_WIDTH = 45;

export function isTextField(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
    return target instanceof HTMLInputElement &&
        ['text', 'search', 'email', 'password', 'tel', 'url', 'number'].includes(target.type);
}

/**
 * Draws the nodes and links, and answers the user. How they are laid out and explored belongs to
 * the active configuration. The GPU draws every card and link, and HTML is only used for the
 * nodes that can be read.
 */
export class ConceptGraph implements GraphHost {
    active: Configuration = createConfiguration('2d');
    nodes: Node[] = [];
    levels: number[] = [];
    growths: number[] = [];
    ends = new Uint32Array(0);
    target = new Float32Array(0);
    pathEnds: PathEnds = { sources: [], targets: [], avoided: [] };
    /** The nodes to leave out of the graph, as if they were deleted. Call `refilter` when the answer changes. */
    isFiltered: (node: Node) => boolean = () => false;
    /** Called with the name of what `back` does, or null when it does nothing. */
    onBackChange: (label: string | null) => void = () => {};
    onSettingChange: (id: ConfigurationId, key: string, value: number) => void = () => {};
    /** Called before another configuration takes the place of the active one, and before the layout is held: the last time it can be saved. */
    onConfigurationLeave: () => void = () => {};

    private configurations = new Map<ConfigurationId, Configuration>([[this.active.id, this.active]]);
    private THREE!: typeof Three;
    private root?: HTMLElement;
    private overlay = undefined as HTMLElement | undefined;
    private labels!: LabelLayer;
    private scene!: GraphScene;
    private view!: GraphCamera;
    private text: CanvasRenderingContext2D | null = null;
    /** Of the words already measured, by font. */
    private textWidths = new Map<string, number>();

    private data!: GraphData;
    private links: GraphLink[] = [];
    private indexes = new Map<number, number>();
    private sizes: CardSize[] = [];
    private positions = new Float32Array(0);
    private projection!: Projection;
    private version = 0;
    /** See `holdLayout`. */
    private isLayoutHeld = false;

    private highlightedLinks = new Set<GraphLink>();
    /** When a subgraph is shown, the links that keep their opacity. */
    private subgraphLinks: Set<GraphLink> | null = null;
    private linkColor = [1, 1, 1];
    private highlightColor = [1, 1, 0];
    private dirtyCards = new Set<number>();
    private linksDirty = false;
    private levelsDirty = false;
    private redraw = false;
    private smoothingFrames = 0;
    private simulating = true;
    private controlsEnabled = true;
    private hovered = -1;
    private dragged: { index: number; position: Vec3 } | null = null;
    /** The last click on a node, that another one can turn into a double click. */
    private lastClick: { nodeId: number; time: number; x: number; y: number } | null = null;
    private frameRequest = 0;
    private lastFrame = 0;
    private cleanup = new AbortController();

    constructor(private drawer: NodeHTMLElementDrawer) {}

    /** Loads what the database holds for each configuration. To call before draw(). */
    public loadConfigurations(saved: Record<ConfigurationId, SavedConfiguration>) {
        this.configurations = new Map(configurationIds.map((id) => [id, createConfiguration(id, saved[id])]));
        this.active = this.configurations.get(this.active.id)!;
    }

    public async draw(container: HTMLElement, data: GraphData) {
        const font = document.fonts?.load(`600 100px ${getComputedStyle(container).fontFamily}`).catch(() => {});
        this.THREE = await import('three');
        await Promise.race([font, new Promise((resolve) => setTimeout(resolve, FONT_DELAY))]);
        this.root = container;
        this.measure(container);
        this.cleanup = new AbortController();
        this.text = document.createElement('canvas').getContext('2d');
        this.labels = new LabelLayer(this.drawer, () => { this.redraw = true; });
        this.drawer.onChange = (nodeId) => this.styleChanged(nodeId);
        this.drawer.onSelectionChange = (nodeId) => {
            const index = this.indexes.get(nodeId);
            if (index !== undefined) this.dirtyCards.add(index);
        };
        this.drawer.updateClassesStyle(data.classes);

        this.overlay = document.createElement('div');
        container.append(this.overlay, this.labels.element);
        this.listen(container);
        this.data = data;
        this.activate();
        this.frameRequest = requestAnimationFrame(this.frame);
    }

    public destroy() {
        if (!this.root) return;
        cancelAnimationFrame(this.frameRequest);
        this.cleanup.abort();
        this.deactivate();
        this.labels.element.remove();
        this.overlay?.remove();
        this.drawer.onChange = () => {};
        this.drawer.onSelectionChange = () => {};
        this.root = undefined;
    }

    /** The last configuration used in this browser. */
    public static getLastConfiguration(): ConfigurationId | undefined {
        const id = localStorage.getItem(LAST_CONFIGURATION_KEY);
        return isConfigurationId(id) ? id : undefined;
    }

    public isSimulated(id: ConfigurationId) { return this.configurations.get(id)?.isSimulated ?? false; }

    public setConfiguration(id: ConfigurationId) {
        if (id === this.active.id) return;
        this.onConfigurationLeave();
        localStorage.setItem(LAST_CONFIGURATION_KEY, id);
        if (this.root) this.deactivate();
        this.active = this.configurations.get(id)!;
        if (this.root) this.activate(); // otherwise still loading: draw() will use it
    }

    public setSetting(key: string, value: number) {
        const changed = isShared(key) ? [...this.configurations.values()] : [this.active];
        for (const { settings } of changed) settings[key] = value;
        if (key === BACKGROUND_KEY) this.applyBackground();
        else if (key === MIN_TEXT_KEY) this.redraw = true; // changes nothing in the layout
        else if (this.root) {
            if (key === MAX_WIDTH_KEY || key === HEIGHT_KEY) {
                this.labels.setCardSize(this.active.settings[MAX_WIDTH_KEY], this.active.settings[HEIGHT_KEY]);
                this.labels.invalidate(null);
                this.sizes = [];
            }
            this.active.settingChanged(key);
        }
        for (const { id } of changed) this.onSettingChange(id, key, value);
    }

    /** What is drawn on the background is light or dark, to be seen on it. */
    private applyBackground() {
        const color = this.active.settings[BACKGROUND_KEY], light = isLight(color);
        const { style } = document.documentElement;
        style.setProperty('--graph-background', toHexColor(color));
        style.setProperty('--graph-ink', light ? '#33261d' : '#f6ecdf');
        style.setProperty('--graph-halo', light ? '#fffaf2' : '#16110e');
        if (!this.root) return;
        this.scene.setBackground(color);
        this.linkColor = light ? [0.35, 0.25, 0.17] : [0.91, 0.84, 0.74];
        this.highlightColor = light ? [0.77, 0.38, 0.1] : [0.96, 0.74, 0.34];
        this.linksDirty = true;
    }

    /** The settings of every configuration. */
    public getSettings() {
        return [...this.configurations.values()].flatMap(({ id, settings }) => Object.entries(settings).map(([key, value]) => ({ id, key, value })));
    }

    /** The layout of the active configuration, as saved in the database. Nothing while it is held. */
    public getPositions() { return this.root && !this.isLayoutHeld ? this.active.storePositions() : []; }

    /** Keeps the layouts as they are now: from then on, the nodes move for a time, until `releaseLayout`. */
    public holdLayout() {
        if (this.isLayoutHeld) return;
        this.onConfigurationLeave();
        if (this.root && this.indexes.size) this.active.storePositions();
        for (const configuration of this.configurations.values()) configuration.holdPositions();
        this.isLayoutHeld = true;
    }

    /** Puts the nodes back where they were. Those added since then go near their neighbors. */
    public releaseLayout() {
        if (!this.isLayoutHeld) return;
        this.isLayoutHeld = false;
        for (const configuration of this.configurations.values()) configuration.releasePositions();
        this.indexes.clear(); // start from these positions
        this.update(this.data);
    }

    /** Moves the camera to the whole graph, where the configuration has just arranged it. */
    public reframe() {
        if (!this.root) return;
        this.active.beforeFrame();
        this.fitView();
    }

    /** Must be called when nodes or links were added or removed. */
    public update(data: GraphData) {
        if (!this.root) return;
        this.data = data;
        // A deleted node may come back: its place is remembered. Empty when the configuration just changed.
        if (this.indexes.size) this.active.storePositions();
        const oldIndexes = this.indexes, oldPositions = this.positions, oldSizes = this.sizes;
        this.nodes = data.nodes.filter((node) => !this.isFiltered(node));
        this.indexes = new Map(this.nodes.map((node, i) => [node.id, i]));
        this.levels = this.nodes.map((node) => node.lvl ?? 1);
        this.growths = this.computeGrowths();

        // The database stores ids; the rest of the application follows references, even to the nodes left out.
        const byId = new Map(data.nodes.map((node) => [node.id, node]));
        for (const link of data.links) {
            if (typeof link.source !== 'object') link.source = byId.get(link.source) ?? link.source;
            if (typeof link.target !== 'object') link.target = byId.get(link.target) ?? link.target;
        }
        this.links = data.links.filter((link) => this.indexes.has(this.idOf(link.source)) && this.indexes.has(this.idOf(link.target)));
        this.ends = new Uint32Array(this.links.length * 2);
        this.links.forEach((link, i) => {
            const source = this.indexes.get(this.idOf(link.source))!, target = this.indexes.get(this.idOf(link.target))!;
            this.ends[2 * i] = source;
            this.ends[2 * i + 1] = target;
        });

        const count = this.nodes.length;
        this.positions = new Float32Array(count * 3);
        this.sizes = [];
        const known = this.nodes.map((node, i) => {
            const old = oldIndexes.get(node.id);
            if (old !== undefined) this.sizes[i] = oldSizes[old];
            const position = old !== undefined ? oldPositions.subarray(3 * old, 3 * old + 3) : this.active.getPosition(node.id);
            if (position) this.positions.set(position, 3 * i);
            return position !== undefined;
        });
        placeNewNodes(this.positions, known, this.ends, this.view.spawnPoint());
        this.target = this.positions.slice();
        this.projection = {
            x: new Float32Array(count), y: new Float32Array(count), depth: new Float32Array(count),
            width: new Float32Array(count), height: new Float32Array(count)
        };

        this.version++;
        this.hovered = -1;
        this.labels.clear();
        this.dragged = null;
        this.dirtyCards.clear(); // they had other indexes
        this.scene.setGraph(count, this.ends);
        this.scene.setPositions(this.positions);
        this.styleChanged(null);
        this.restyle();
        this.levelsDirty = false;
        this.active.graphChanged();
    }

    /** The nodes left out count too: the others must not change size when the filter does. */
    private computeGrowths() {
        return levelGrowths(this.levels, highestOf(this.data.nodes.map((node) => node.lvl ?? 1)));
    }

    /** Draws the graph again if other nodes are now left out. */
    public refilter() {
        if (!this.root) return;
        const kept = this.data.nodes.filter((node) => !this.isFiltered(node));
        if (kept.length !== this.nodes.length || kept.some(({ id }, i) => id !== this.nodes[i].id)) this.update(this.data);
    }

    public updateNode(node: Node) { this.drawer.updateNode(node); }

    /** To call after the level of a node changed. */
    public updateNodeLevel(nodeId: number) {
        const index = this.indexes.get(nodeId);
        if (index === undefined) return;
        this.levels[index] = this.nodes[index].lvl ?? 1;
        this.dirtyCards.add(index);
        this.linksDirty = true;
        // Given to the configuration on the next frame, so that many nodes can change at once.
        this.levelsDirty = true;
    }

    public hightlightLinks(links: GraphLink[]) {
        this.highlightedLinks = new Set(links);
        this.linksDirty = true;
    }

    /** Fades every link but these ones, or none with null. */
    public fadeLinksNotIn(links: GraphLink[] | null) {
        this.subgraphLinks = links && new Set(links);
        this.linksDirty = true;
    }

    public toggleSimulation(toggle: boolean) {
        this.simulating = toggle;
        this.updateRunning();
    }

    public toggleControls(toggle: boolean) {
        this.controlsEnabled = toggle;
        if (!this.root) return;
        this.view.enabled = toggle;
        if (!toggle) this.view.releaseKeys();
    }

    public moveCameraToNode(node: Node) {
        const index = this.indexes.get(node.id);
        if (index !== undefined && this.root) this.active.goTo(this.view, index);
    }

    public setPathEnds(ends: PathEnds) {
        this.pathEnds = ends;
        if (this.root) this.active.pathsChanged();
    }

    public back() { if (this.root) this.active.back(); }

    // What the configurations use, see GraphHost.

    /** Size of the view. Kept, because reading it from the page in the middle of a frame computes the whole layout again. */
    width = 0;
    height = 0;
    get selectedId() { return this.drawer.getSelectedSource(); }
    get cardSizes() { return this.scene.sizes; }

    public indexOf(nodeId: number) { return this.indexes.get(nodeId); }

    public sizeOf(index: number): CardSize {
        const style = this.labels.getStyle(this.drawer.getClassName(this.nodes[index]));
        return this.sizes[index] ??= estimateCardSize(this.nodes[index], style, (text) => this.measureText(text, style.font));
    }

    private measureText(text: string, font: string) {
        const key = `${font} ${text}`;
        let width = this.textWidths.get(key);
        if (width === undefined) {
            this.text!.font = font;
            width = this.text!.measureText(text).width;
            this.textWidths.set(key, width);
        }
        return width;
    }

    public move(atOnce = false) {
        if (atOnce) this.positions.set(this.target);
        this.smoothingFrames = SMOOTHING_FRAMES;
    }

    public restyle() {
        for (let i = 0; i < this.nodes.length; i++) this.dirtyCards.add(i);
        this.linksDirty = true;
    }

    public fitView() {
        if (!this.root) return;
        this.active.fit(this.view, this.positions);
        this.redraw = true;
    }

    /** Moves the camera to see the whole subgraph when one is shown, or else the whole graph. */
    public showAll() {
        if (!this.root) return;
        const drawn = this.nodes.map((_, i) => i).filter((i) => !this.active.isHidden(i));
        const subgraph = drawn.filter((i) => this.drawer.getOpacity(this.nodes[i].id) === 1);
        // The nodes of the subgraph may all be deleted, or hidden by the configuration.
        const indexes = subgraph.length ? subgraph : drawn;
        if (indexes.length) this.active.fitNodes(this.view, indexes, indexes.length === drawn.length);
    }

    public setBackLabel(label: string | null) { this.onBackChange(label); }

    private activate() {
        const { active } = this;
        this.scene = new GraphScene(this.THREE, active.hasDepth);
        this.scene.canvas.style.display = 'block';
        this.applyBackground();
        this.root!.prepend(this.scene.canvas);
        this.view = active.createCamera(this.THREE);
        this.view.enabled = this.controlsEnabled;
        this.resize();
        active.attach(this, this.overlay!);
        this.labels.setCardSize(active.settings[MAX_WIDTH_KEY], active.settings[HEIGHT_KEY]);
        this.indexes.clear(); // start from the positions of this configuration
        this.update(this.data);
        this.move(true);
        this.updateRunning();
        this.fitView();
    }

    private deactivate() {
        this.active.storePositions();
        this.active.detach();
        this.labels.clear();
        this.scene.dispose();
    }

    private frame = (now: number) => {
        this.frameRequest = requestAnimationFrame(this.frame);
        const seconds = Math.min(0.1, (now - this.lastFrame) / 1000);
        this.lastFrame = now;

        if (this.levelsDirty) {
            this.levelsDirty = false;
            this.growths = this.computeGrowths();
            this.restyle(); // a new highest level changes the size of every node
            this.active.levelsChanged();
        }
        this.active.beforeFrame();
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
        let toggled = false;
        const waiting = this.labels.update(this.nodes, this.sizes, this.projection, this.width, this.height, this.active.textDistance, this.active.settings[MIN_TEXT_KEY], (index) => this.active.isCovered(index), (index, size) => {
            this.active.cardMeasured(this.sizes[index], size);
            this.sizes[index] = size;
            this.dirtyCards.add(index);
        }, (index) => {
            if (!this.isTransparent(index)) return;
            this.writeCard(index);
            toggled = true;
        });
        if (toggled) this.scene.cardsChanged();
        if (waiting) this.redraw = true;
        this.active.drawOverlay();
        this.scene.render(this.view.camera, this.view.pixelScale(), Math.min(1e30, this.active.visibleDistance), Math.min(1e30, this.active.textDistance), this.active.settings[MIN_TEXT_KEY]);
    };

    private measure({ clientWidth, clientHeight }: HTMLElement) {
        this.width = clientWidth;
        this.height = clientHeight;
    }

    private resize() {
        this.measure(this.root!);
        this.scene.resize(this.width, this.height);
        this.view.resize(this.width, this.height);
    }

    private updateRunning() { if (this.root) this.active.setRunning(this.simulating && !document.hidden); }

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
            this.restyle();
            return;
        }
        const index = this.indexes.get(nodeId);
        if (index === undefined) return;
        this.labels.invalidate(this.nodes[index]);
        delete this.sizes[index];
        this.dirtyCards.add(index);
        this.linksDirty = true; // they have the color of their source
    }

    private isTransparent(index: number) {
        return this.labels.getStyle(this.drawer.getClassName(this.nodes[index])).fill[3] < 1;
    }

    private writeCard(index: number) {
        const node = this.nodes[index];
        const style = this.labels.getStyle(this.drawer.getClassName(node));
        const size = this.sizeOf(index);
        const height = this.active.isHidden(index) ? 0 : this.active.cardHeight(this.growths[index], size);
        const { sizes, fills, borders, corners, halos, opacities } = this.scene;
        sizes[2 * index] = (height * size.width) / size.height;
        sizes[2 * index + 1] = height;
        fills.set(style.fill, 4 * index);
        // The HTML of a transparent card shows what is behind it, which must not be the same card.
        const isReplaced = this.isTransparent(index) && this.labels.isShown(index);
        opacities[index] = height && !isReplaced ? this.drawer.getOpacity(node.id) : 0;
        borders.set(style.border, 4 * index);
        borders[4 * index + 3] = style.borderWidth / size.height;
        corners.set([style.borderRadius / size.height, 1 / size.height, size.text / size.height], 3 * index);
        const selection = this.drawer.getSelection(node.id);
        halos.set(selection && height ? [...HALO_COLORS[selection], HALO_WIDTH / size.height] : [0, 0, 0, 0], 4 * index);
    }

    private writeLinks() {
        const { linkWidths, linkColors } = this.scene;
        this.links.forEach((link, i) => {
            const source = this.ends[2 * i], target = this.ends[2 * i + 1];
            const highlighted = this.highlightedLinks.has(link);
            let opacity = this.active.linkOpacity(source, target);
            if (opacity && highlighted) opacity = 1;
            else if (this.subgraphLinks && !this.subgraphLinks.has(link)) opacity = Math.min(opacity, FADED_LINK_OPACITY);
            linkWidths[i] = this.active.linkWidth(this.growths[source], this.growths[target]) * (highlighted ? 2.5 : 1);
            linkColors.set([...(highlighted ? this.highlightColor : this.tint(source)), opacity], 4 * i);
        });
        this.scene.linksChanged();
    }

    private tint(source: number) {
        const { border, borderWidth, fill } = this.labels.getStyle(this.drawer.getClassName(this.nodes[source]));
        // The fills are light: on a light background, the borders are easier to see.
        const color = borderWidth && (fill[3] < 0.5 || isLight(this.active.settings[BACKGROUND_KEY])) ? border : fill;
        return this.linkColor.map((value, i) => value + (color[i] - value) * LINK_TINT);
    }

    private project() {
        const { camera } = this.view;
        const m = new this.THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()).elements;
        const { x, y, depth, width, height } = this.projection;
        const { positions } = this, { sizes } = this.scene;
        const halfWidth = this.width / 2, halfHeight = this.height / 2, scale = this.view.pixelScale();
        const flat = !this.active.hasDepth;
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

    /** Whether a dot takes the place of a card, as the shader decides it. */
    private isDot(index: number) {
        const { height, depth } = this.projection;
        const minText = this.active.settings[MIN_TEXT_KEY];
        return !isReadable(height[index], this.sizeOf(index), minText) || depth[index] > this.active.textDistance;
    }

    private pick(x: number, y: number): number {
        const p = this.projection;
        let found = -1, foundAway = 0;
        const maxDepth = this.active.visibleDistance;
        for (let i = 0; i < p.x.length; i++) {
            if (p.depth[i] <= 0 || p.depth[i] > maxDepth || this.active.isHidden(i) || this.active.isCovered(i)) continue;
            // A dot has a clickable area a little larger than itself, but not as large as its card.
            const isDot = this.isDot(i);
            if (Math.abs(p.x[i] - x) > (isDot ? DOT_REACH : p.width[i] / 2) || Math.abs(p.y[i] - y) > (isDot ? DOT_REACH : p.height[i] / 2)) continue;
            const away = isDot ? Math.hypot(p.x[i] - x, p.y[i] - y) : 0;
            // Between several dots, the closest to the pointer. HTML is displayed above the cards.
            const above = isDot && found >= 0 && this.isDot(found) ? away < foundAway : found < 0 || (this.labels.isShown(i) !== this.labels.isShown(found)
                ? this.labels.isShown(i) : p.depth[i] <= p.depth[found]);
            if (above) {
                found = i;
                foundAway = away;
            }
        }
        return found;
    }

    private positionOf(index: number): Vec3 {
        return [this.positions[3 * index], this.positions[3 * index + 1], this.positions[3 * index + 2]];
    }

    private dragNode(index: number, dx: number, dy: number) {
        const m = this.view.camera.matrixWorld.elements;
        const world = this.projection.depth[index] / this.view.pixelScale();
        const down = this.active.hasDepth ? -world : world;
        const position = this.dragged?.position ?? this.positionOf(index);
        for (let axis = 0; axis < 3; axis++) position[axis] += m[axis] * dx * world + m[4 + axis] * dy * down;
        this.dragged = { index, position };
        this.smoothingFrames = SMOOTHING_FRAMES;
        this.active.nodeDragged(index, position);
    }

    private hover(index: number) {
        if (index === this.hovered) return;
        this.hovered = index;
        this.active.hover(index);
    }

    private click(index: number, event: PointerEvent, x: number, y: number) {
        // With these keys, the user is building a selection: a missed node must not lose it.
        const isExtending = event.ctrlKey || event.shiftKey;
        const last = this.lastClick;
        this.lastClick = null;
        if (last && !isExtending && event.timeStamp - last.time < DOUBLE_CLICK_DELAY && Math.hypot(x - last.x, y - last.y) < DOUBLE_CLICK_TOLERANCE) {
            // The first click may have moved the view: what is under the pointer now does not matter.
            const clicked = this.indexes.get(last.nodeId);
            if (clicked !== undefined) return onNodeDoubleClickEvent(this.nodes[clicked]);
        }
        if (index >= 0 && !isExtending) this.lastClick = { nodeId: this.nodes[index].id, time: event.timeStamp, x, y };
        const moved = !isExtending && this.active.click(index, x, y);
        if (index >= 0) onNodeClickEvent(this.nodes[index], event, moved);
        else if (!isExtending && !moved) clearSelection();
    }

    /** Selects the nodes that touch a rectangle of the view, except those faded by a subgraph. */
    private selectIn(left: number, top: number, right: number, bottom: number, isExtending: boolean) {
        const { x, y, width, height } = this.projection;
        const half = (size: Float32Array, index: number) => this.isDot(index) ? 0 : size[index] / 2;
        selectSources(this.nodes.filter((node, i) => !this.active.isHidden(i) && !this.active.isCovered(i) && this.drawer.getOpacity(node.id) === 1
            && x[i] + half(width, i) >= left && x[i] - half(width, i) <= right
            && y[i] + half(height, i) >= top && y[i] - half(height, i) <= bottom), isExtending);
    }

    private listen(root: HTMLElement) {
        const { signal } = this.cleanup;
        let pointer: { id: number; x: number; y: number; node: number; version: number; moved: boolean; rectangleFrom: readonly [number, number] | null } | null = null;
        const rectangle = document.createElement('div');
        Object.assign(rectangle.style, {
            position: 'absolute', display: 'none', zIndex: '2147483647', pointerEvents: 'none',
            border: '1px solid var(--ui-accent)', background: 'color-mix(in srgb, var(--ui-accent) 20%, transparent)'
        });
        root.append(rectangle);
        signal.addEventListener('abort', () => rectangle.remove());
        const boundsTo = ([fromX, fromY]: readonly [number, number], x: number, y: number) =>
            [Math.min(fromX, x), Math.min(fromY, y), Math.max(fromX, x), Math.max(fromY, y)] as const;
        const local = (event: MouseEvent) => {
            const box = root.getBoundingClientRect();
            return [event.clientX - box.left, event.clientY - box.top] as const;
        };
        const release = () => {
            if (this.dragged) this.active.nodeReleased(this.dragged.index);
            this.dragged = null;
            pointer = null;
            rectangle.style.display = 'none';
        };

        root.addEventListener('pointerdown', (event) => {
            if (!this.controlsEnabled || event.button !== 0) return;
            // The graph would take their click. A handler of Svelte on them could not prevent it: it is only called after this one.
            if ((event.target as HTMLElement).closest('audio, .media')) return;
            const [x, y] = local(event);
            const canSelect = event.shiftKey && !this.active.hasDepth && this.nodes.some((_, i) => !this.active.isCovered(i));
            pointer = { id: event.pointerId, x, y, node: this.pick(x, y), version: this.version, moved: false, rectangleFrom: canSelect ? [x, y] : null };
            root.setPointerCapture(event.pointerId);
        }, { signal });
        root.addEventListener('pointermove', (event) => {
            const [x, y] = local(event);
            if (!pointer) {
                const index = this.controlsEnabled ? this.pick(x, y) : -1;
                root.style.cursor = index >= 0 ? 'pointer' : 'grab';
                this.hover(index);
                return;
            }
            if (event.pointerId !== pointer.id) return;
            if (pointer.version !== this.version) return release();
            const dx = x - pointer.x, dy = y - pointer.y;
            if (!pointer.moved && Math.hypot(dx, dy) < CLICK_TOLERANCE) return;
            pointer.moved = true;
            pointer.x = x;
            pointer.y = y;
            if (pointer.rectangleFrom) {
                const [left, top, right, bottom] = boundsTo(pointer.rectangleFrom, x, y);
                Object.assign(rectangle.style, { display: 'block', left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
            }
            else if (pointer.node >= 0) this.dragNode(pointer.node, dx, dy);
            else this.view.drag(dx, dy);
        }, { signal });
        root.addEventListener('pointerup', (event) => {
            const pressed = pointer;
            release();
            if (pressed?.moved && pressed.rectangleFrom && pressed.version === this.version)
                this.selectIn(...boundsTo(pressed.rectangleFrom, ...local(event)), event.ctrlKey);
            if (!pressed || pressed.moved) return;
            if (pressed.node >= 0 && pressed.version !== this.version) return; // the index is now of another node
            this.click(pressed.node, event, ...local(event));
        }, { signal });
        root.addEventListener('pointercancel', release, { signal });
        root.addEventListener('pointerleave', () => this.hover(-1), { signal });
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
        document.addEventListener('visibilitychange', () => this.updateRunning(), { signal });
        const observer = new ResizeObserver(() => this.resize());
        observer.observe(root);
        signal.addEventListener('abort', () => observer.disconnect());
    }

    private idOf(endpoint: any): number { return typeof endpoint === 'object' ? endpoint.id : endpoint; }
}
