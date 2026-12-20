import type { Link, Node } from '$lib/server/db/schema';
import { onNodeClickEvent } from './eventDispacher.ts';
import { NodeHTMLElementDrawer } from './NodeHTMLElementDrawer';
import { getNodeLvl } from '../global.svelte.js';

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
    nodeBaseSize = 16;
    nodeLevelMultiplier = 1.6;
    private highlightedLinks: Link[] = [];
    private overlay!: HTMLDivElement;
    private nodeLayouts = new Map<number, NodeLayout>();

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
            .linkCanvasObject((link: Link, ctx: CanvasRenderingContext2D) => {
                const source = link.source as any;
                const target = link.target as any;
                if (typeof source !== 'object' || typeof target !== 'object' || source.x == null || target.x == null) return;
                ctx.beginPath();
                ctx.moveTo(source.x, source.y);
                ctx.lineTo(target.x, target.y);
                ctx.strokeStyle = this.highlightedLinks.includes(link) ? 'yellow' : 'rgba(255,255,255,0.4)';
                ctx.lineWidth = this.getLinkWidth(link) * (this.highlightedLinks.includes(link) ? 5 : 2);
                ctx.stroke();
            })
            .linkCanvasObjectMode('replace')
            .onNodeClick(onNodeClickEvent)
            .nodeCanvasObject((node: PositionedNode) => {
                const element = this.nodeHTMLElementDrawer.nodeElement.get(node.id);
                if (!element) return;
                const layout = this.getNodeLayout(node, element);
                node.__bounds = [layout.width * layout.scale, layout.height * layout.scale];
            })
            .nodePointerAreaPaint((node: PositionedNode, color: string, ctx: CanvasRenderingContext2D) => {
                if (!node.__bounds) return;
                ctx.fillStyle = color;
                ctx.fillRect(node.x - node.__bounds[0] / 2, node.y - node.__bounds[1] / 2, ...node.__bounds);
            })
            .onRenderFramePost((_ctx: CanvasRenderingContext2D, globalScale: number) => this.positionNodeOverlays(globalScale))
            .d3VelocityDecay(0.08);

        this.configureSimulation();
        this.update(data);
    }

    public updateForce() {
        this.setLinkForce(this.linkStrength);
        this.setChargeForce(this.chargeStrength);
    }

    public update(data: any) { this.graph.graphData(data); }

    public updateNode(node: Node) {
        this.nodeHTMLElementDrawer.updateNode(node);
        this.requestRender();
    }

    public updateNodeSize(_nodeId: number) {
        this.requestRender();
    }

    public setNodeBaseSize(size: number) {
        this.nodeBaseSize = size;
        this.requestRender();
    }

    public setNodeLevelMultiplier(multiplier: number) {
        this.nodeLevelMultiplier = multiplier;
        this.requestRender();
    }

    public hightlightLinks(links: Link[]) {
        this.highlightedLinks = links;
        this.requestRender();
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
        this.graph.d3Force('charge').strength((node: Node) => -200 * this.chargeStrength * Math.pow(1.8, node.lvl));
    }

    public setTheta(theta: number) { this.graph.d3Force('charge').theta(theta); }

    public moveCameraToNode(node: Node) {
        this.graph.centerAt(node.x ?? 0, node.y ?? 0, 500);
        this.graph.zoom(2, 500);
    }

    private configureSimulation() {
        this.updateForce();
        this.graph.cooldownTime(Infinity);
        this.graph.d3AlphaDecay(0.0001);
    }

    private setLinkStrengthBasedOnLevel(sourceLvl: number, targetLvl: number) {
        return 200 + this.linkStrength * Math.pow(2.3, Math.max(sourceLvl, targetLvl));
    }

    private idOf(endpoint: any): number { return typeof endpoint === 'object' ? endpoint.id : endpoint; }

    private getLinkWidth(link: Link) {
        return Math.min(getNodeLvl(this.idOf(link.source)), getNodeLvl(this.idOf(link.target)));
    }

    private requestRender() {
        // force-graph has no refresh method; resetting graphData requests a canvas redraw.
        this.graph.graphData(this.graph.graphData());
    }

    private positionNodeOverlays(globalScale: number) {
        if (!this.overlay) return;
        for (const node of this.graph.graphData().nodes as PositionedNode[]) {
            const element = this.nodeHTMLElementDrawer.nodeElement.get(node.id);
            if (!element || node.x == null || node.y == null) continue;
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
            const audio = element.querySelector('audio');
            if (audio) audio.style.pointerEvents = 'auto';
            const { x, y } = this.graph.graph2ScreenCoords(node.x, node.y);
            const layout = this.getNodeLayout(node, element);
            node.__bounds = [layout.width * layout.scale, layout.height * layout.scale];
            element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${layout.scale * globalScale})`;
        }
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
