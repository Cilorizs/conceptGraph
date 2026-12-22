import type { Link, Node } from '$lib/server/db/schema';
import { onNodeClickEvent } from './eventDispacher.ts';
import { NodeHTMLElementDrawer } from './NodeHTMLElementDrawer';
import { getNodeLvl } from '../global.svelte.js';
import { throttleForce } from './throttleForce';

type PositionedNode = Node & { x: number; y: number; __bounds?: [number, number] };
type GraphApi = any;
type NodeLayout = {
    element: HTMLElement;
    data: string | null;
    type: Node['type'];
    className: string | null;
    styleVersion: number;
    nodeStyleVersion: number;
    lvl: number;
    baseSize: number;
    levelMultiplier: number;
    width: number;
    height: number;
    scale: number;
};

export class ConceptGraph2D {
    graph: GraphApi;
    ForceGraph2D: any;
    nodeHTMLElementDrawer: NodeHTMLElementDrawer;
    linkStrength: number;
    chargeStrength: number;
    alphaDecay = 0;
    chargeTicksSkipped = 2;
    nodeBaseSize = 16;
    nodeLevelMultiplier = 1.6;
    private highlightedLinks = new Set<Link>();
    private subgraphLinks = new Set<Link>();
    private overlay!: HTMLDivElement;
    private nodeLayouts = new Map<number, NodeLayout>();
    private chargeForce: any;
    private nodeCanvasObjectAccessor = (node: PositionedNode) => {
        const element = this.nodeHTMLElementDrawer.nodeElement.get(node.id);
        if (!element) return;
        const layout = this.getNodeLayout(node, element);
        node.__bounds = [layout.width * layout.scale, layout.height * layout.scale];
    };
    private linkColorAccessor = (link: Link) => this.highlightedLinks.has(link) ? 'yellow' : (this.subgraphLinks.has(link) ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0.4)');
    private linkWidthAccessor = (link: Link) =>
        this.getLinkWidth(link) * (this.highlightedLinks.has(link) ? 5 : 2) * this.graph.zoom();

    constructor(nodeHTMLElementDrawer: NodeHTMLElementDrawer) {
        this.nodeHTMLElementDrawer = nodeHTMLElementDrawer;
        this.linkStrength = 1;
        this.chargeStrength = 8;
    }

    public async draw(container: HTMLElement, data: any) {
        this.nodeHTMLElementDrawer.prepareNodes(data);
        this.ForceGraph2D = (await import('force-graph')).default;
        this.graph = new this.ForceGraph2D(container);
        const graphContainer = container.querySelector('.force-graph-container');
        if (!graphContainer) throw new Error('ForceGraph2D did not create its container');
        this.overlay = document.createElement('div');
        Object.assign(this.overlay.style, {
            position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none', zIndex: '1'
        });
        graphContainer.appendChild(this.overlay);
        this.nodeHTMLElementDrawer.nodeElement.forEach((element) => {
            element.style.position = 'absolute';
            element.style.left = '0';
            element.style.top = '0';
            element.style.pointerEvents = 'none';
            const audio = element.querySelector('audio');
            if (audio) audio.style.pointerEvents = 'auto';
            this.overlay.appendChild(element);
        });
        this.graph
            .backgroundColor('rgb(64,64,64)')
            .minZoom(0)
            .linkColor(this.linkColorAccessor)
            .linkWidth(this.linkWidthAccessor)
            .onNodeClick(onNodeClickEvent)
            .onNodeDrag((node: PositionedNode) => {
                this.positionNodeOverlay(node, this.graph.zoom());
                this.requestLinkRedraw();
            })
            .nodeCanvasObject(this.nodeCanvasObjectAccessor)
            .nodePointerAreaPaint((node: PositionedNode, color: string, ctx: CanvasRenderingContext2D) => {
                if (!node.__bounds) return;
                ctx.fillStyle = color;
                ctx.fillRect(node.x - node.__bounds[0] / 2, node.y - node.__bounds[1] / 2, ...node.__bounds);
            })
            .onEngineTick(() => this.positionNodeOverlays(this.graph.zoom()))
            .onZoom(({ k }: { k: number }) => this.positionNodeOverlays(k))
            .d3VelocityDecay(0.08);

        this.configureSimulation();
        this.update(data);
        this.positionNodeOverlays(this.graph.zoom());
    }

    public updateForce() {
        this.setLinkForce(this.linkStrength);
        this.setChargeForce(this.chargeStrength);
    }

    public update(data: any) {
        this.graph.graphData(data);
        this.positionNodeOverlays(this.graph.zoom());
    }

    public updateNode(node: Node) {
        this.nodeHTMLElementDrawer.updateNode(node);
        this.updateNodeSize(node.id);
    }

    public updateNodeSize(nodeId: number) {
        const node = this.graph.graphData().nodes.find((candidate: PositionedNode) => candidate.id === nodeId) as PositionedNode | undefined;
        if (node) this.positionNodeOverlay(node, this.graph.zoom());
        this.graph.nodeCanvasObject(this.nodeCanvasObjectAccessor);
    }

    public setNodeBaseSize(size: number) {
        this.nodeBaseSize = size;
        this.positionNodeOverlays(this.graph.zoom());
        this.graph.nodeCanvasObject(this.nodeCanvasObjectAccessor);
    }

    public setNodeLevelMultiplier(multiplier: number) {
        this.nodeLevelMultiplier = multiplier;
        this.positionNodeOverlays(this.graph.zoom());
        this.graph.nodeCanvasObject(this.nodeCanvasObjectAccessor);
    }

    public hightlightLinks(links: Link[]) {
        this.highlightedLinks = new Set(links);
        this.graph.linkColor(this.linkColorAccessor);
    }

    public hightlightSubgraphLinks(links: Link[]) {
        this.subgraphLinks = new Set(links);
        this.graph.linkColor(this.linkColorAccessor);
    }

    public toggleSimulation(toggle: boolean) {
        this.graph.cooldownTicks(toggle ? Infinity : 0);
        if (toggle) this.graph.d3ReheatSimulation();
    }

    public toggleControls(toggle: boolean) {
        this.graph.enableZoomPanInteraction(toggle);
        this.graph.enableNodeDrag(toggle);
        this.graph.enablePointerInteraction(toggle);
    }

    public setLinkForce(strength: number) {
        this.linkStrength = strength;
        this.graph.d3Force('link').distance((link: Link) =>
            this.setLinkStrengthBasedOnLevel(getNodeLvl(this.idOf(link.source)), getNodeLvl(this.idOf(link.target))));
    }

    public setChargeForce(strength: number) {
        this.chargeStrength = strength;
        this.chargeForce ??= this.graph.d3Force('charge');
        this.chargeForce.strength((node: Node) => -200 * this.chargeStrength * Math.pow(1.8, node.lvl ?? 1));
    }

    public setTheta(theta: number) { this.chargeForce.theta(theta); }

    public setAlphaDecay(alphaDecay: number) {
        this.alphaDecay = alphaDecay;
        this.graph.d3AlphaDecay(alphaDecay);
    }

    public setChargeTicksSkipped(ticksSkipped: number) {
        this.chargeTicksSkipped = Math.max(0, Math.trunc(ticksSkipped));
    }

    public moveCameraToNode(node: Node) {
        this.graph.centerAt(node.x ?? 0, node.y ?? 0, 500);
        this.graph.zoom(2, 500);
    }

    private configureSimulation() {
        this.updateForce();
        this.graph.d3Force('charge', throttleForce(this.chargeForce, () => this.chargeTicksSkipped));
        this.graph.cooldownTime(Infinity);
        this.graph.d3AlphaMin(0);
        this.graph.d3AlphaDecay(this.alphaDecay);
    }

    private setLinkStrengthBasedOnLevel(sourceLvl: number, targetLvl: number) {
        return 200 + this.linkStrength * Math.pow(2.3, Math.max(sourceLvl, targetLvl));
    }

    private idOf(endpoint: any): number { return typeof endpoint === 'object' ? endpoint.id : endpoint; }

    private getLinkWidth(link: Link) {
        return Math.min(getNodeLvl(this.idOf(link.source)), getNodeLvl(this.idOf(link.target)));
    }

    private requestLinkRedraw() {
        this.graph.linkWidth(this.linkWidthAccessor);
    }

    private positionNodeOverlays(globalScale: number) {
        if (!this.overlay) return;
        for (const node of this.graph.graphData().nodes as PositionedNode[]) {
            this.positionNodeOverlay(node, globalScale);
        }
    }

    private positionNodeOverlay(node: PositionedNode, globalScale: number) {
        const element = this.nodeHTMLElementDrawer.nodeElement.get(node.id);
        if (!element || node.x == null || node.y == null) return;
        if (element.parentElement !== this.overlay) {
            element.style.position = 'absolute';
            element.style.left = '0';
            element.style.top = '0';
            element.style.pointerEvents = 'none';
            const audio = element.querySelector('audio');
            if (audio) audio.style.pointerEvents = 'auto';
            this.overlay.appendChild(element);
            this.nodeLayouts.delete(node.id);
        }
        const { x, y } = this.graph.graph2ScreenCoords(node.x, node.y);
        const layout = this.getNodeLayout(node, element);
        node.__bounds = [layout.width * layout.scale, layout.height * layout.scale];
        element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${layout.scale * globalScale})`;
    }

    private getNodeLayout(node: PositionedNode, element: HTMLElement): NodeLayout {
        const styleVersion = this.nodeHTMLElementDrawer.styleVersion;
        const nodeStyleVersion = this.nodeHTMLElementDrawer.getNodeStyleVersion(node.id);
        const cached = this.nodeLayouts.get(node.id);
        const lvl = node.lvl ?? 1;
        if (cached && cached.element === element && cached.data === node.data && cached.type === node.type &&
            cached.className === node.class && cached.styleVersion === styleVersion && cached.nodeStyleVersion === nodeStyleVersion) {
            if (cached.lvl !== lvl || cached.baseSize !== this.nodeBaseSize || cached.levelMultiplier !== this.nodeLevelMultiplier) {
                cached.lvl = lvl;
                cached.baseSize = this.nodeBaseSize;
                cached.levelMultiplier = this.nodeLevelMultiplier;
                cached.scale = this.nodeBaseSize * Math.pow(this.nodeLevelMultiplier, lvl) / Math.max(cached.height, 1);
            }
            return cached;
        }

        const width = element.offsetWidth;
        const height = element.offsetHeight;
        const layout: NodeLayout = {
            element,
            data: node.data,
            type: node.type,
            className: node.class,
            styleVersion,
            nodeStyleVersion,
            lvl,
            baseSize: this.nodeBaseSize,
            levelMultiplier: this.nodeLevelMultiplier,
            width,
            height,
            scale: this.nodeBaseSize * Math.pow(this.nodeLevelMultiplier, lvl) / Math.max(height, 1)
        };
        this.nodeLayouts.set(node.id, layout);
        return layout;
    }
}
