import * as THREE from 'three';
import { expect, test } from 'vitest';
import { FlyCamera, PanZoomCamera, type GraphCamera } from './cameras';

test('the keys move the camera at the chosen speeds', () => {
    const settings = { flySpeed: 500, flyBoost: 4, turnSpeed: 90 };
    const view = new FlyCamera(THREE, settings);
    const { position, quaternion } = view.camera;
    view.key('KeyW', true);
    view.update(0.1);
    expect(position.z).toBeCloseTo(-50);
    view.key('ShiftLeft', true);
    view.update(0.1);
    expect(position.z).toBeCloseTo(-250);
    settings.flySpeed = 1000; // while the key is held
    view.update(0.1);
    expect(position.z).toBeCloseTo(-650);

    view.releaseKeys();
    view.key('ArrowLeft', true);
    for (let i = 0; i < 100; i++) view.update(0.01);
    expect(THREE.MathUtils.radToDeg(quaternion.angleTo(new THREE.Quaternion()))).toBeCloseTo(90, 1);
});

test.each<[string, () => GraphCamera]>([
    ['flat', () => new PanZoomCamera(THREE)],
    ['space', () => new FlyCamera(THREE, {})]
])('%s: shows the chosen nodes entirely, and as large as possible', (_name, create) => {
    const view = create();
    view.resize(1600, 900);
    const positions = new Float32Array([-3000, 200, 500, 4000, -900, -2000, 100, 2500, 1500, 90000, 0, 0]);
    const sizes = new Float32Array([400, 100, 900, 300, 200, 200, 100, 100]);
    view.fitNodes(positions, sizes, [0, 1, 2]); // the last one is far away
    for (let i = 0; i < 20; i++) view.update(0.1);

    const edges = [0, 1, 2].flatMap((i) => [-1, 1].flatMap((side) => {
        const corner = new THREE.Vector3(
            positions[3 * i] + (side * sizes[2 * i]) / 2, positions[3 * i + 1] + (side * sizes[2 * i + 1]) / 2,
            view instanceof FlyCamera ? positions[3 * i + 2] : 0).project(view.camera);
        return [Math.abs(corner.x), Math.abs(corner.y)];
    }));
    expect(Math.max(...edges)).toBeCloseTo(0.94, 2);
});

test('space: glides to a node, until the user moves the camera', () => {
    const view = new FlyCamera(THREE, {});
    view.resize(1600, 900);
    const { position } = view.camera;
    view.focus([0, 0, -9000], 100, 100);
    view.update(0.1);
    expect(position.z).toBeLessThan(0);
    expect(position.z).toBeGreaterThan(-8000);

    view.wheel(0);
    const { z } = position;
    view.update(0.1);
    expect(position.z).toBe(z);

    view.focus([0, 0, -9000], 100, 100);
    for (let i = 0; i < 6; i++) view.update(0.1);
    expect(position.z).toBeCloseTo(-8000);
});
