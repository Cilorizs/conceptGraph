import type * as Three from 'three';
import type { Settings } from '$lib/configurations';

export type Vec3 = [number, number, number];

/** What the renderer needs from a point of view, whatever the number of dimensions. */
export interface GraphCamera {
    readonly camera: Three.Camera;
    enabled: boolean;
    /** Pixels covered by one world unit at clip w = 1. */
    pixelScale(): number;
    resize(width: number, height: number): void;
    /** Advances animations and held keys. Returns true when the view changed. */
    update(seconds: number): boolean;
    drag(dx: number, dy: number): void;
    wheel(delta: number, x: number, y: number): void;
    key(code: string, pressed: boolean): void;
    releaseKeys(): void;
    fit(positions: Float32Array): void;
    /** Shows these nodes entirely. `sizes` holds width, height pairs. */
    fitNodes(positions: Float32Array, sizes: Float32Array, indexes: number[]): void;
    /** Shows a node of the given world size, entirely. */
    focus(position: Vec3, width: number, height: number): void;
    /** Where a node without position should appear. */
    spawnPoint(): Vec3;
}

/** Center and radius of the bulk of the graph, ignoring the outermost 4% on each axis. */
export function bulkBounds(positions: Float32Array, dims: 2 | 3) {
    const center: Vec3 = [0, 0, 0];
    let radius = 200;
    const count = positions.length / 3;
    if (!count) return { center, radius };
    for (let axis = 0; axis < dims; axis++) {
        const values = new Float32Array(count);
        for (let i = 0; i < count; i++) values[i] = positions[3 * i + axis];
        values.sort();
        const low = values[Math.floor((count - 1) * 0.02)], high = values[Math.ceil((count - 1) * 0.98)];
        center[axis] = (low + high) / 2;
        radius = Math.max(radius, (high - low) / 2);
    }
    return { center, radius };
}

/** The box around these nodes, with their cards. `sizes` holds width, height pairs. */
export function boundsOf(positions: Float32Array, sizes: Float32Array, indexes: number[]) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const i of indexes) {
        const x = positions[3 * i], y = positions[3 * i + 1], halfWidth = sizes[2 * i] / 2, halfHeight = sizes[2 * i + 1] / 2;
        left = Math.min(left, x - halfWidth);
        right = Math.max(right, x + halfWidth);
        top = Math.min(top, y - halfHeight);
        bottom = Math.max(bottom, y + halfHeight);
    }
    return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

/** Share of the view filled by the nodes to show, which leaves a small margin. */
const FIT_SHARE = 0.94;
const MAX_FIT_ZOOM = 2;

/** Largest share of the screen taken by the node the camera moves to. */
const FOCUS_SHARE = 0.4;

export class PanZoomCamera implements GraphCamera {
    readonly camera: Three.OrthographicCamera;
    enabled = true;
    private x = 0;
    private y = 0;
    private zoom = 1;
    private width = 1;
    private height = 1;
    private changed = true;
    private animation?: { from: Vec3; to: Vec3; elapsed: number };

    constructor(THREE: typeof Three) {
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    }

    pixelScale() { return this.zoom; }

    resize(width: number, height: number) {
        this.width = width;
        this.height = height;
        this.changed = true;
    }

    update(seconds: number) {
        if (this.animation) {
            const a = this.animation;
            a.elapsed = Math.min(1, a.elapsed + seconds / 0.5);
            const t = 1 - Math.pow(1 - a.elapsed, 3);
            this.x = a.from[0] + (a.to[0] - a.from[0]) * t;
            this.y = a.from[1] + (a.to[1] - a.from[1]) * t;
            this.zoom = a.from[2] * Math.pow(a.to[2] / a.from[2], t);
            if (a.elapsed === 1) this.animation = undefined;
            this.changed = true;
        }
        if (!this.changed) return false;
        this.changed = false;
        const c = this.camera, w = this.width / 2 / this.zoom, h = this.height / 2 / this.zoom;
        // Screen y points down in the saved 2D layouts.
        c.left = -w; c.right = w; c.top = -h; c.bottom = h;
        c.position.set(this.x, this.y, 0);
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        return true;
    }

    drag(dx: number, dy: number) {
        this.animation = undefined;
        this.x -= dx / this.zoom;
        this.y -= dy / this.zoom;
        this.changed = true;
    }

    wheel(delta: number, x: number, y: number) {
        this.animation = undefined;
        const zoom = Math.min(50, Math.max(1e-5, this.zoom * Math.pow(2, -delta * 0.002)));
        const ox = x - this.width / 2, oy = y - this.height / 2;
        this.x += ox / this.zoom - ox / zoom;
        this.y += oy / this.zoom - oy / zoom;
        this.zoom = zoom;
        this.changed = true;
    }

    key() {}
    releaseKeys() {}

    fit(positions: Float32Array) {
        const { center, radius } = bulkBounds(positions, 2);
        [this.x, this.y] = center;
        this.zoom = Math.min(1, Math.min(this.width, this.height) / (2.1 * radius));
        this.changed = true;
    }

    fitNodes(positions: Float32Array, sizes: Float32Array, indexes: number[]) {
        const box = boundsOf(positions, sizes, indexes);
        this.moveTo(box.x, box.y, Math.min(MAX_FIT_ZOOM, (FIT_SHARE * this.width) / box.width, (FIT_SHARE * this.height) / box.height));
    }

    focus([x, y]: Vec3, width: number, height: number) {
        const zoom = Math.min(2, (FOCUS_SHARE * this.width) / width, (FOCUS_SHARE * this.height) / height);
        this.animation = { from: [this.x, this.y, this.zoom], to: [x, y, zoom], elapsed: 0 };
    }

    moveTo(x: number, y: number, zoom: number) {
        this.animation = { from: [this.x, this.y, this.zoom], to: [x, y, zoom], elapsed: 0 };
    }

    /** The middle of the view, or what it will be once the camera has moved. */
    get destination(): [number, number] { return this.animation ? [this.animation.to[0], this.animation.to[1]] : [this.x, this.y]; }

    toScreen(box: { x: number; y: number; width: number; height: number }) {
        return {
            x: this.width / 2 + (box.x - this.x) * this.zoom, y: this.height / 2 + (box.y - this.y) * this.zoom,
            width: box.width * this.zoom, height: box.height * this.zoom
        };
    }

    spawnPoint(): Vec3 { return [this.x, this.y, 0]; }
}

const FOV = 60;
const MOVES: Record<string, Vec3> = {
    KeyW: [0, 0, -1], KeyS: [0, 0, 1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyR: [0, 1, 0], KeyF: [0, -1, 0]
};
const TURNS: Record<string, Vec3> = {
    ArrowUp: [1, 0, 0], ArrowDown: [-1, 0, 0], ArrowLeft: [0, 1, 0], ArrowRight: [0, -1, 0], KeyQ: [0, 0, 1], KeyE: [0, 0, -1]
};

export class FlyCamera implements GraphCamera {
    readonly camera: Three.PerspectiveCamera;
    enabled = true;
    private height = 1;
    private changed = true;
    private speedScale = 1;
    private keys = new Set<string>();
    private animation?: { from: Three.Vector3; to: Three.Vector3; turnFrom: Three.Quaternion; turnTo: Three.Quaternion; elapsed: number };

    /** `settings` may change at any time: see `flight` in $lib/configurations. */
    constructor(private THREE: typeof Three, private settings: Settings) {
        this.camera = new THREE.PerspectiveCamera(FOV, 1, 5, 5e6);
    }

    pixelScale() { return this.height / 2 / Math.tan((FOV * Math.PI) / 360); }

    resize(width: number, height: number) {
        this.height = height;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.changed = true;
    }

    update(seconds: number) {
        if (this.enabled) {
            const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? this.settings.flyBoost : 1;
            const step = this.settings.flySpeed * boost * seconds, angle = (this.settings.turnSpeed * Math.PI / 180) * seconds;
            for (const code of this.keys) {
                const move = MOVES[code], turn = TURNS[code];
                if (move) this.translate(move[0] * step, move[1] * step, move[2] * step);
                if (turn) this.rotate(turn[0] * angle, turn[1] * angle, turn[2] * angle);
            }
        }
        if (this.animation) {
            const a = this.animation;
            a.elapsed = Math.min(1, a.elapsed + seconds / 0.5);
            const t = 1 - Math.pow(1 - a.elapsed, 3);
            this.camera.position.lerpVectors(a.from, a.to, t);
            this.camera.quaternion.slerpQuaternions(a.turnFrom, a.turnTo, t);
            if (a.elapsed === 1) this.animation = undefined;
            this.changed = true;
        }
        if (!this.changed) return false;
        this.changed = false;
        this.camera.updateMatrixWorld();
        return true;
    }

    drag(dx: number, dy: number) {
        const radians = (FOV * Math.PI) / 180 / this.height;
        this.rotate(dy * radians, dx * radians, 0);
    }

    wheel(delta: number) { this.translate(0, 0, delta * this.speedScale); }

    key(code: string, pressed: boolean) {
        if (pressed) this.keys.add(code);
        else this.keys.delete(code);
    }

    releaseKeys() { this.keys.clear(); }

    fit(positions: Float32Array) {
        const { center, radius } = bulkBounds(positions, 3);
        const distance = radius / Math.tan((FOV * Math.PI) / 360) + radius;
        this.speedScale = Math.max(1, radius / 2000);
        this.animation = undefined;
        this.camera.position.set(center[0], center[1], center[2] + distance);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(...center);
        this.changed = true;
    }

    fitNodes(positions: Float32Array, sizes: Float32Array, indexes: number[]) {
        const { x, y } = boundsOf(positions, sizes, indexes);
        const slopeY = FIT_SHARE * Math.tan((FOV * Math.PI) / 360), slopeX = slopeY * this.camera.aspect;
        let distance = -Infinity;
        for (const i of indexes) {
            const z = positions[3 * i + 2];
            // From where this card touches the edge of the view, but never too close to it.
            distance = Math.max(distance, z + 1000,
                z + (Math.abs(positions[3 * i] - x) + sizes[2 * i] / 2) / slopeX,
                z + (Math.abs(positions[3 * i + 1] - y) + sizes[2 * i + 1] / 2) / slopeY);
        }
        this.moveTo(new this.THREE.Vector3(x, y, distance), new this.THREE.Quaternion());
    }

    focus(position: Vec3, width: number, height: number) {
        const visibleHeight = Math.max(height, width / this.camera.aspect) / FOCUS_SHARE;
        const distance = Math.max(1000, visibleHeight / 2 / Math.tan((FOV * Math.PI) / 360));
        // The camera may still be turning.
        const turn = this.animation?.turnTo ?? this.camera.quaternion.clone();
        const back = new this.THREE.Vector3(0, 0, 1).applyQuaternion(turn);
        this.moveTo(new this.THREE.Vector3(...position).addScaledVector(back, distance), turn);
    }

    spawnPoint(): Vec3 {
        const v = new this.THREE.Vector3(0, 0, -1000).applyQuaternion(this.camera.quaternion).add(this.camera.position);
        return [v.x, v.y, v.z];
    }

    private moveTo(to: Three.Vector3, turnTo: Three.Quaternion) {
        this.animation = { from: this.camera.position.clone(), to, turnFrom: this.camera.quaternion.clone(), turnTo, elapsed: 0 };
    }

    // The user takes over from the animation.
    private translate(x: number, y: number, z: number) {
        this.animation = undefined;
        this.camera.position.add(new this.THREE.Vector3(x, y, z).applyQuaternion(this.camera.quaternion));
        this.changed = true;
    }

    private rotate(x: number, y: number, z: number) {
        this.animation = undefined;
        this.camera.quaternion.multiply(new this.THREE.Quaternion(x / 2, y / 2, z / 2, 1).normalize()).normalize();
        this.changed = true;
    }
}
