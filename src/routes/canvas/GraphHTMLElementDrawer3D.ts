import type { Class, Node } from '$lib/server/db/schema';
import { getVirtualElementSize, htmlToSprite, getHTMLelementMaterial } from './htmlElement.ts';
import { NodeHTMLElementDrawer } from './NodeHTMLElementDrawer';
import { getNodeLvl } from '../global.svelte.js';

export class GraphHTMLElementDrawer3D {
    spriteElement = new Map<number, any>();
    detailSpriteElement = new Map<number, any>();
    simpleDistance = 20000;
    hiddenDistance = 30000;
    nodeBaseSize = 5;
    nodeLevelMultiplier = 1.6;
    THREE: any;

    constructor(private nodeHTMLElementDrawer: NodeHTMLElementDrawer) {}

    public async draw(data: { nodes: Node[]; classes: Class[] }) {
        this.THREE = await import('https://cdn.jsdelivr.net/npm/three@0.185.1/build/three.module.js');
        this.nodeHTMLElementDrawer.prepareNodes(data);
        this.spriteElement.clear();
        this.detailSpriteElement.clear();
    }

    public getNodeSprite(node: Node) {
        const element = this.nodeHTMLElementDrawer.nodeElement.get(node.id);
        if (!element) throw new Error(`Missing HTML element for node ${node.id}`);
        const detailSprite = htmlToSprite(this.THREE, element);
        const lod = new this.THREE.LOD();
        const simpleMarker = new this.THREE.Mesh(
            new this.THREE.PlaneGeometry(0.6, 0.6),
            new this.THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        lod.addLevel(detailSprite, 0);
        lod.addLevel(simpleMarker, this.simpleDistance);
        lod.addLevel(new this.THREE.Object3D(), this.hiddenDistance);
        this.spriteElement.set(node.id, lod);
        this.detailSpriteElement.set(node.id, detailSprite);
        this.updateNodeSize(node.id);
        return lod;
    }

    public setLODDistances(simpleDistance: number, hiddenDistance: number) {
        if (simpleDistance < 0 || hiddenDistance < simpleDistance)
            throw new RangeError('LOD distances must be non-negative and the hidden distance cannot be less than the simple distance');
        this.simpleDistance = simpleDistance;
        this.hiddenDistance = hiddenDistance;
        this.spriteElement.forEach((lod) => {
            lod.levels[1].distance = simpleDistance;
            lod.levels[2].distance = hiddenDistance;
        });
    }

    public updateNodeSize(nodeId: number) {
        const element = this.nodeHTMLElementDrawer.nodeElement.get(nodeId);
        const detailSprite = this.detailSpriteElement.get(nodeId);
        const lod = this.spriteElement.get(nodeId);
        if (!element || !detailSprite || !lod) return;

        const { width, height } = getVirtualElementSize(element);
        const lvlFactor = this.nodeBaseSize * Math.pow(this.nodeLevelMultiplier, getNodeLvl(nodeId)) + 1;
        const oldMaterial = detailSprite.material;
        detailSprite.material = getHTMLelementMaterial(this.THREE, element);
        oldMaterial?.map?.dispose();
        oldMaterial?.dispose();
        detailSprite.scale.set(width / Math.max(height, 1), 1, 1);
        lod.scale.set(lvlFactor, lvlFactor, lvlFactor);
    }

    public setNodeScaling(baseSize: number, levelMultiplier: number) {
        this.nodeBaseSize = baseSize;
        this.nodeLevelMultiplier = levelMultiplier;
        for (const [nodeId, lod] of this.spriteElement) {
            const levelScale = baseSize * Math.pow(levelMultiplier, getNodeLvl(nodeId)) + 1;
            lod.scale.set(levelScale, levelScale, levelScale);
        }
    }
}
