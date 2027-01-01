/// <reference lib="webworker" />
import { forceCenter, forceLink, forceManyBody, forceSimulation } from 'd3-force-3d';
import { throttleForce } from '../throttleForce';
import { createCenterForce } from './centerForce';
import { createGroupForce } from './groupForce';
import { removeRotation } from './removeRotation';
import { defaultSimulationParams, linkDistance, nodeCharge, type SimulationParams } from './forces';

export type SimulationMessage =
    | { type: 'data'; version: number; dims: 2 | 3; ids: number[]; levels: number[]; positions: Float32Array; links: Uint32Array }
    | { type: 'levels'; levels: number[] }
    | { type: 'params'; params: SimulationParams }
    | { type: 'running'; running: boolean }
    | { type: 'drag'; index: number; position: [number, number, number] }
    | { type: 'release'; index: number }
    | { type: 'buffer'; buffer: ArrayBuffer };
export type SimulationFrame = { version: number; positions: Float32Array };

type SimNode = {
    id: number; lvl: number;
    x: number; y: number; z: number;
    vx?: number; vy?: number; vz?: number;
    fx?: number | null; fy?: number | null; fz?: number | null;
};

const TICK_MS = 16;
const scope = self as unknown as DedicatedWorkerGlobalScope;

let params = defaultSimulationParams;
let nodes: SimNode[] = [];
let dims: 2 | 3 = 2;
let version = 0;
let running = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let freeBuffers: ArrayBuffer[] = [];
let simulation: any, link: any, charge: any, group: ReturnType<typeof createGroupForce>;

function applyForces() {
    if (!simulation) return;
    link.distance((l: { source: SimNode; target: SimNode }) => linkDistance(params.linkStrength, l.source.lvl, l.target.lvl)).strength(group.strength);
    charge.strength((n: SimNode) => nodeCharge(params.chargeStrength, n.lvl)).theta(params.theta);
    simulation.alphaDecay(params.alphaDecay);
}

function setData(message: Extract<SimulationMessage, { type: 'data' }>) {
    // Nodes that already exist keep their object, hence their velocity.
    const previous = dims === message.dims ? new Map(nodes.map((n) => [n.id, n])) : new Map<number, SimNode>();
    dims = message.dims;
    version = message.version;
    const p = message.positions;
    nodes = message.ids.map((id, i) => {
        const node = previous.get(id) ?? { id, lvl: 1, x: p[3 * i], y: p[3 * i + 1], z: p[3 * i + 2] };
        node.lvl = message.levels[i];
        return node;
    });
    const links = [];
    for (let i = 0; i < message.links.length; i += 2)
        links.push({ source: nodes[message.links[i]], target: nodes[message.links[i + 1]] });

    group = createGroupForce(nodes, links, message.links, () => params);
    link = forceLink(links);
    charge = forceManyBody();
    simulation?.stop();
    simulation = forceSimulation(nodes, dims).stop().alphaMin(0).velocityDecay(dims === 3 ? 0.4 : 0.08);
    applyForces();
    simulation
        .force('link', link)
        .force('group', group.force)
        .force('parts', createCenterForce(nodes, message.links, dims, () => params))
        .force('charge', throttleForce(charge, () => params.chargeTicksSkipped))
        .force('center', forceCenter())
        .force('rotation', () => removeRotation(nodes));
    freeBuffers = [new ArrayBuffer(nodes.length * 12), new ArrayBuffer(nodes.length * 12)];
}

function sendPositions() {
    // Without a free buffer the page is late: skip this frame rather than queue it.
    const buffer = freeBuffers.pop();
    if (!buffer) return;
    const positions = new Float32Array(buffer);
    for (let i = 0; i < nodes.length; i++) {
        positions[3 * i] = nodes[i].x;
        positions[3 * i + 1] = nodes[i].y;
        positions[3 * i + 2] = nodes[i].z;
    }
    scope.postMessage({ version, positions } satisfies SimulationFrame, [buffer]);
}

function loop() {
    timer = undefined;
    if (!running || !simulation) return;
    const start = performance.now();
    simulation.tick();
    sendPositions();
    timer = setTimeout(loop, Math.max(0, TICK_MS - (performance.now() - start)));
}

scope.onmessage = ({ data: message }: MessageEvent<SimulationMessage>) => {
    switch (message.type) {
        case 'data': setData(message); break;
        case 'levels':
            message.levels.forEach((lvl, i) => { if (nodes[i]) nodes[i].lvl = lvl; });
            applyForces();
            break;
        case 'params': params = message.params; applyForces(); break;
        case 'running':
            if (message.running && !running) simulation?.alpha(1);
            running = message.running;
            break;
        case 'drag': {
            const node = nodes[message.index];
            if (!node) break;
            [node.x, node.y] = [node.fx, node.fy] = message.position;
            if (dims === 3) node.z = node.fz = message.position[2];
            break;
        }
        case 'release': {
            const node = nodes[message.index];
            if (node) node.fx = node.fy = node.fz = null;
            break;
        }
        case 'buffer':
            if (message.buffer.byteLength === nodes.length * 12 && freeBuffers.length < 2) freeBuffers.push(message.buffer);
            break;
    }
    if (running && timer === undefined) timer = setTimeout(loop, 0);
};
