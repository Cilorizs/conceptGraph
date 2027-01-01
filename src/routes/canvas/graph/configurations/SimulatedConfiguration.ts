import type { Vec3 } from '../cameras';
import type { SimulationParams } from '../forces';
import type { SimulationFrame, SimulationMessage } from '../simulation.worker';
import { Configuration, type GraphHost } from './Configuration';

/** A layout driven by forces, computed in a worker. */
export abstract class SimulatedConfiguration extends Configuration {
    readonly isSimulated = true;
    private worker?: Worker;
    private version = 0;
    /** The first step recenters the layout around the origin: jump to it, then frame it. */
    private awaitingFirstStep = false;

    attach(graph: GraphHost, overlay: HTMLElement) {
        super.attach(graph, overlay);
        this.awaitingFirstStep = true;
        this.worker = new Worker(new URL('../simulation.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = ({ data }: MessageEvent<SimulationFrame>) => this.receive(data);
        this.sendParams();
    }

    detach() {
        this.worker?.terminate();
        this.worker = undefined;
    }

    graphChanged() {
        const { nodes, growths, target, ends } = this.graph;
        this.send({
            type: 'data', version: ++this.version, dims: this.hasDepth ? 3 : 2,
            ids: nodes.map((node) => node.id), levels: growths, positions: target, links: ends
        });
    }

    levelsChanged() { this.send({ type: 'levels', levels: this.graph.growths }); }
    setRunning(running: boolean) { this.send({ type: 'running', running }); }
    nodeDragged(index: number, position: Vec3) { this.send({ type: 'drag', index, position }); }
    nodeReleased(index: number) { this.send({ type: 'release', index }); }

    settingChanged(key: string) {
        super.settingChanged(key);
        this.sendParams();
    }

    private sendParams() { this.send({ type: 'params', params: { ...this.settings } as SimulationParams }); }
    private send(message: SimulationMessage, transfer: Transferable[] = []) { this.worker?.postMessage(message, transfer); }

    private receive({ version, positions }: SimulationFrame) {
        // A frame computed before the last change describes other nodes.
        if (version === this.version) {
            this.graph.target.set(positions);
            this.graph.move(this.awaitingFirstStep);
            if (this.awaitingFirstStep) this.graph.fitView();
            this.awaitingFirstStep = false;
        }
        this.send({ type: 'buffer', buffer: positions.buffer as ArrayBuffer }, [positions.buffer]);
    }
}
