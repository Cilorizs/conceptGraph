import type { Class, Link, Node } from '$lib/server/db/schema';
import { addNodeElementData, createNodeHtmlElement, createNodesHtmlElement, makeCssFromClassArray, addStyleElement } from './htmlElement.ts';

export class NodeHTMLElementDrawer {
    nodeElement = new Map<number, HTMLElement>();
    styleElement!: HTMLStyleElement;
    styleVersion = 0;
    private nodeStyleVersions = new Map<number, number>();

    public prepareNodes(data: { nodes: Node[]; classes: Class[] }) {
        this.styleElement ??= addStyleElement();
        this.updateClassesStyle(data.classes);
        this.nodeElement = createNodesHtmlElement(data.nodes);
        this.nodeStyleVersions = new Map(data.nodes.map((node) => [node.id, 0]));
    }

    public addHTMLElement(node: Node) {
        this.nodeElement.set(node.id, createNodeHtmlElement(node));
        this.nodeStyleVersions.set(node.id, 0);
    }

    public removeHTMLElement(nodeId: number) {
        this.nodeElement.get(nodeId)?.remove();
        this.nodeElement.delete(nodeId);
        this.nodeStyleVersions.delete(nodeId);
    }

    public highlightSourceNode(node: Node) { this.setSelectionClass(node, 'sourceSelected'); }
    public nonHighlightSourceNode(node: Node) { this.removeSelectionClass(node, 'sourceSelected'); }
    public highlightTargetNode(node: Node) { this.setSelectionClass(node, 'targetSelected'); }
    public nonHighlightTargetNode(node: Node) { this.removeSelectionClass(node, 'targetSelected'); }

    public updateNode(node: Node) {
        const element = this.nodeElement.get(node.id);
        if (!element) return;
        for (const type of ['md', 'text', 'latex', 'img', 'audio', '3dgs']) element.classList.remove(type);
        element.classList.add(node.type);
        addNodeElementData(node, element as HTMLDivElement);
        this.bumpNodeStyleVersion(node.id);
    }

    public updateNodesElementClasses(data: { classes: Class[] }, selectedNode: { sources: Iterable<Node> }, newClass: string) {
        for (const node of selectedNode.sources) {
            const element = this.nodeElement.get(node.id);
            if (!element) continue;
            for (const cls of data.classes) element.classList.remove(cls.name);
            element.classList.add(newClass);
            this.bumpNodeStyleVersion(node.id);
        }
    }

    public renameNodeClass(nodeId: number, formerName: string, newName: string) {
        const element = this.nodeElement.get(nodeId);
        element?.classList.remove(formerName);
        element?.classList.add(newName);
        this.bumpNodeStyleVersion(nodeId);
    }

    public updateClassesStyle(classes: Class[]) {
        this.styleElement.textContent = makeCssFromClassArray(classes);
        this.styleVersion++;
    }

    public getNodeStyleVersion(nodeId: number) {
        return this.nodeStyleVersions.get(nodeId) ?? 0;
    }

    public setOpacityOfEveryNodeNotIn(nodes: Node[]) {
        for (const [id, element] of this.nodeElement) {
            element.style.opacity = nodes.some((node) => node.id === id) ? '1' : '0.1';
        }
    }

    public resetOpacityOfEveryNode() {
        this.nodeElement.forEach((element) => element.style.opacity = '1');
    }

    private setSelectionClass(node: Node, selectionClass: string) {
        const element = this.nodeElement.get(node.id);
        if (!element) return;
        if (node.class) element.classList.remove(node.class);
        element.classList.add(selectionClass);
        this.bumpNodeStyleVersion(node.id);
    }

    private removeSelectionClass(node: Node, selectionClass: string) {
        const element = this.nodeElement.get(node.id);
        if (!element) return;
        element.classList.remove(selectionClass);
        if (node.class) element.classList.add(node.class);
        this.bumpNodeStyleVersion(node.id);
    }

    private bumpNodeStyleVersion(nodeId: number) {
        this.nodeStyleVersions.set(nodeId, this.getNodeStyleVersion(nodeId) + 1);
    }
}
