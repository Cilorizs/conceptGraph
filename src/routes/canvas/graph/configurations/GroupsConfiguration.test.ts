// @vitest-environment jsdom
import * as THREE from 'three';
import { expect, test } from 'vitest';
import type { GraphHost } from './Configuration';
import { GroupsConfiguration } from './GroupsConfiguration';

/** Rings of 10 nodes around a hub, the hubs being linked together. */
function open(settings: Record<string, number>) {
    const pairs: number[] = [], levels: number[] = [];
    for (let hub = 0; hub < 80; hub += 10) {
        levels.push(8, ...Array(9).fill(4));
        for (let i = 1; i < 10; i++) pairs.push(hub, hub + i, hub + i, hub + (i % 9) + 1);
        if (hub) pairs.push(hub - 10, hub);
    }
    const configuration = new GroupsConfiguration('groups', { positions: [], settings });
    const camera = configuration.createCamera(THREE);
    camera.resize(1000, 700);
    const graph = {
        nodes: levels.map((lvl, id) => ({ id, lvl, type: 'text', data: `${id}`, class: null })), levels, growths: levels, ends: Uint32Array.from(pairs),
        target: new Float32Array(3 * levels.length), width: 1000, height: 700, sizeOf: () => ({ width: 800, height: 180, text: 100 }),
        move() {}, restyle() {}, fitView() {}, setBackLabel() {}
    } as unknown as GraphHost;
    configuration.attach(graph, document.createElement('div'));
    configuration.graphChanged();
    const { groups } = (configuration as any).layout;
    const covered = (group: any, zoom: number) => {
        Object.assign(camera, { zoom });
        return group.members.filter((index: number) => configuration.isCovered(index)).length;
    };
    const fitZoom = (group: any) => 0.94 * Math.min(1000 / group.width, 700 / group.height);
    return { configuration, camera, graph, groups, covered, fitZoom };
}

test.each([[4, 1], [16, 1.1], [40, 1.1], [40, 2.5]])('with nodes of size %i x %f per level, a group seen whole shows its nodes', (nodeSize, levelMultiplier) => {
    const { groups, covered, fitZoom } = open({ nodeSize, levelMultiplier });
    for (const group of groups.filter(({ children }: any) => !children.length)) {
        expect(covered(group, fitZoom(group))).toBe(0);
        // Much further away, only titles are left.
        expect(covered(group, Math.min(fitZoom(group), 3 / (nodeSize * levelMultiplier ** 8)) / 20)).toBe(group.members.length);
    }
});

test('a click opens a closed group, and leaves a node to be selected', () => {
    const { configuration, camera, graph, groups, covered } = open({});
    const far = 0.01;
    const leaf = groups.find(({ children }: any) => !children.length);
    expect(covered(leaf, far)).toBe(leaf.members.length);
    Object.assign(camera, { x: leaf.x, y: leaf.y });
    expect(configuration.click(-1, graph.width / 2, graph.height / 2)).toBe(true);
    expect(configuration.click(leaf.members[0], graph.width / 2, graph.height / 2)).toBe(false);
});
