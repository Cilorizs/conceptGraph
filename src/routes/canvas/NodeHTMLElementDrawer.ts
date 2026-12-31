import { cssClassName } from '$lib/db/classStyle';
import type { Class, Node } from '$lib/db/schema';
import { addNodeElementData, addStyleElement, createNodeHtmlElement, makeCssFromClassArray } from './htmlElement.ts';

export type Selection = 'source' | 'target';
/** More than the texts that can be displayed at once. */
const MAX_CACHED_ELEMENTS = 1500;

/**
 * Owns the HTML of the nodes. Elements are only built when a node becomes readable
 * on screen, so a node may have no element: `onChange` tells the graph what to redraw.
 */
export class NodeHTMLElementDrawer {
    /** Called with a node id, or null when every node is affected. */
    onChange: (nodeId: number | null) => void = () => {};
    /** Called with the id of a node that was selected or unselected. */
    onSelectionChange: (nodeId: number) => void = () => {};
    private elements = new Map<number, HTMLElement>(); // least recently used first
    private selection = new Map<number, Selection>();
    private visibleIds: Set<number> | null = null;
    private styleElement?: HTMLStyleElement;

    public getElement(node: Node): HTMLElement {
        let element = this.elements.get(node.id);
        if (element) this.elements.delete(node.id);
        else {
            element = createNodeHtmlElement(node);
            this.applyState(node, element);
        }
        this.elements.set(node.id, element);
        if (this.elements.size > MAX_CACHED_ELEMENTS) this.evict();
        return element;
    }

    public hasElement(nodeId: number) { return this.elements.has(nodeId); }

    public getClassName(node: Node) {
        return `node ${node.type} ${node.class ? cssClassName(node.class) : ''}`.trim();
    }

    public getOpacity(nodeId: number) {
        return !this.visibleIds || this.visibleIds.has(nodeId) ? 1 : 0.1;
    }

    public removeHTMLElement(nodeId: number) {
        this.elements.get(nodeId)?.remove();
        this.elements.delete(nodeId);
        this.selection.delete(nodeId);
    }

    /** The last source node selected. */
    public getSelectedSource() { return [...this.selection].findLast(([, name]) => name === 'source')?.[0]; }

    public getSelection(nodeId: number) { return this.selection.get(nodeId); }

    public highlightSourceNode(node: Node) { this.select(node, 'source'); }
    public nonHighlightSourceNode(node: Node) { this.unselect(node, 'source'); }
    public highlightTargetNode(node: Node) { this.select(node, 'target'); }
    public nonHighlightTargetNode(node: Node) { this.unselect(node, 'target'); }

    public updateNode(node: Node) {
        const element = this.elements.get(node.id);
        if (element) addNodeElementData(node, element as HTMLDivElement);
        this.refresh(node);
    }

    /** To call after the class of a node changed. */
    public refresh(node: Node) {
        const element = this.elements.get(node.id);
        if (element) this.applyState(node, element);
        this.onChange(node.id);
    }

    public updateClassesStyle(classes: Class[]) {
        this.styleElement ??= addStyleElement();
        this.styleElement.textContent = makeCssFromClassArray(classes);
        this.onChange(null);
    }

    public setOpacityOfEveryNodeNotIn(nodes: Node[]) {
        this.visibleIds = new Set(nodes.map((node) => node.id));
        this.applyOpacity();
    }

    public resetOpacityOfEveryNode() {
        this.visibleIds = null;
        this.applyOpacity();
    }

    private applyOpacity() {
        for (const [id, element] of this.elements) element.style.opacity = String(this.getOpacity(id));
        this.onChange(null);
    }

    private applyState(node: Node, element: HTMLElement) {
        element.className = this.getClassName(node);
        element.style.opacity = String(this.getOpacity(node.id));
    }

    private select(node: Node, selection: Selection) {
        this.selection.set(node.id, selection);
        this.onSelectionChange(node.id);
    }

    private unselect(node: Node, selection: Selection) {
        if (this.selection.get(node.id) !== selection) return;
        this.selection.delete(node.id);
        this.onSelectionChange(node.id);
    }

    private evict() {
        for (const [id, element] of this.elements) {
            if (element.isConnected) continue;
            this.elements.delete(id);
            return;
        }
    }
}
