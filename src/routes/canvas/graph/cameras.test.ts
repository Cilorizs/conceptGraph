import * as THREE from 'three';
import { expect, test } from 'vitest';
import { FlyCamera } from './cameras';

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
