import type * as Three from 'three';
import { getDefinition, pickSettings, type ConfigurationDefinition, type ConfigurationId, type SavedConfiguration, type SavedPosition, type Settings } from '$lib/configurations';
import type { Node } from '$lib/db/schema';
import type { GraphCamera, Vec3 } from '../cameras';
import { LINE_CARD_HEIGHT, linkWidth, type CardSize } from '../cardMetrics';

/** Ids of the nodes between which the paths are shown, and of those to go around. */
export type PathEnds = { sources: number[]; targets: number[]; avoided: number[] };

/** What a configuration may use of the graph it is attached to. */
export interface GraphHost {
    readonly nodes: Node[];
    readonly levels: number[];
    /** What the sizes and the forces use instead of the levels. */
    readonly growths: number[];
    /** Indexes of the two nodes of each link. */
    readonly ends: Uint32Array;
    /** Where the nodes go, as x, y, z triplets. Call `move` after writing to it. */
    readonly target: Float32Array;
    /** Size of the cards in the world, as width, height pairs. */
    readonly cardSizes: Float32Array;
    /** Last node selected by the user. */
    readonly selectedId: number | undefined;
    readonly pathEnds: Readonly<PathEnds>;
    readonly width: number;
    readonly height: number;
    sizeOf(index: number): CardSize;
    indexOf(nodeId: number): number | undefined;
    /** Brings the nodes to their target, progressively unless `atOnce`. */
    move(atOnce?: boolean): void;
    /** Draws every card and link again: their size, color or visibility changed. */
    restyle(): void;
    fitView(): void;
    /** Names what `back` does for the user, or null when there is nothing to leave. */
    setBackLabel(label: string | null): void;
}

/**
 * A way to lay out, draw and explore the graph, with its own positions and settings.
 * The default behavior is a flat drawing of the saved positions.
 */
export abstract class Configuration {
    readonly definition: ConfigurationDefinition;
    readonly settings: Settings;
    /** Whether the third axis is used. */
    readonly hasDepth: boolean = false;
    /** Whether the nodes move by themselves, which the user can stop. */
    readonly isSimulated: boolean = false;
    protected graph!: GraphHost;
    private positions: Map<number, number[]>;
    /** The positions to come back to, while only a part of the graph is arranged. */
    private heldPositions?: Map<number, number[]>;

    constructor(readonly id: ConfigurationId, saved?: SavedConfiguration) {
        this.definition = getDefinition(id);
        const defaults = Object.fromEntries(this.definition.settings.map((setting) => [setting.key, setting.default]));
        this.settings = { ...defaults, ...pickSettings(this.definition, saved?.settings) };
        this.positions = new Map(saved?.positions.map(([node, ...position]) => [node, position]));
    }

    abstract createCamera(THREE: typeof Three): GraphCamera;

    /** Starts to drive the graph. `overlay` receives HTML displayed between the cards and their text. */
    attach(graph: GraphHost, _overlay: HTMLElement) { this.graph = graph; }
    detach() {}

    /** Nodes or links were added or removed, or this configuration was just attached. */
    graphChanged() {}
    levelsChanged() {}
    settingChanged(_key: string) { this.graph.restyle(); }
    setRunning(_running: boolean) {}
    nodeDragged(_index: number, _position: Vec3) {}
    nodeReleased(_index: number) {}
    /** The exact size of a card replaced its estimate. */
    cardMeasured(_before: CardSize, _after: CardSize) {}
    /** Called for each frame, before drawing. */
    beforeFrame() {}
    /** Called after the camera or the nodes moved. */
    drawOverlay() {}

    /** Height of a card in the world. Its scale, hence its largest width, only depends on the growth of its level: the height follows the text. */
    cardHeight(growth: number, size: CardSize) {
        return (this.settings.nodeSize * Math.pow(this.settings.levelMultiplier, growth) * size.height) / LINE_CARD_HEIGHT;
    }
    linkWidth(sourceGrowth: number, targetGrowth: number) { return linkWidth(sourceGrowth, targetGrowth); }
    linkOpacity(_source: number, _target: number) { return 0.4; }
    isHidden(_index: number) { return false; }
    /** Distances to the camera beyond which the text, then the whole card, disappear. */
    get textDistance() { return Infinity; }
    get visibleDistance() { return Infinity; }
    /** Whether something is drawn over a node: it has no text and cannot be pointed at. */
    isCovered(_index: number) { return false; }

    fit(camera: GraphCamera, positions: Float32Array) { camera.fit(positions); }
    /** Shows these nodes entirely. `isWhole`: they are all the nodes that are not hidden. */
    fitNodes(camera: GraphCamera, indexes: number[], _isWhole: boolean) {
        camera.fitNodes(this.graph.target, this.graph.cardSizes, indexes);
    }
    goTo(camera: GraphCamera, index: number) {
        const { target, cardSizes } = this.graph;
        camera.focus([target[3 * index], target[3 * index + 1], target[3 * index + 2]], cardSizes[2 * index], cardSizes[2 * index + 1]);
    }
    /**
     * A click at a point of the view, on a node or not (-1).
     * Returns true when the configuration answered it by moving to what was clicked.
     */
    click(_index: number, _x: number, _y: number) { return false; }
    back() {}
    /** The node under the pointer, or -1, is not the same. */
    hover(_index: number) {}
    /** `pathEnds` is not the same. */
    pathsChanged() {}

    /** Saved position of a node, completed with zeros. */
    getPosition(nodeId: number): Vec3 | undefined {
        const position = this.positions.get(nodeId);
        if (!position) return undefined;
        const result: Vec3 = [0, 0, 0];
        this.definition.axes.forEach((axis, i) => (result['xyz'.indexOf(axis)] = position[i]));
        return result;
    }

    holdPositions() { this.heldPositions ??= new Map(this.positions); }
    releasePositions() {
        this.positions = this.heldPositions ?? this.positions;
        this.heldPositions = undefined;
    }

    /** Keeps the layout for the next time, and returns it as saved in the database. */
    storePositions(): SavedPosition[] {
        const { axes } = this.definition;
        if (!axes.length) return [];
        const { nodes, target } = this.graph;
        // Those of the deleted nodes are kept, for them to come back at the same place.
        return nodes.map((node, i) => {
            const position = axes.map((axis) => target[3 * i + 'xyz'.indexOf(axis)]);
            this.positions.set(node.id, position);
            return [node.id, ...position];
        });
    }
}
