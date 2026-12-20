type ForceNode = { vx?: number; vy?: number; vz?: number };
type Velocity = [number, number, number];
type Force = ((alpha: number) => void) & { initialize?: (nodes: ForceNode[], ...args: any[]) => void };

export function throttleForce(force: Force, getTicksSkipped: () => number): Force {
    let tick = 0;
    let nodes: ForceNode[] = [];
    let impulses: Velocity[] = [];
    const throttledForce = (alpha: number) => {
        const interval = Math.max(1, Math.trunc(getTicksSkipped()) + 1);
        if (interval === 1) {
            force(alpha);
            tick++;
            return;
        }

        if (tick % interval === 0) {
            const previousVelocities: Velocity[] = nodes.map((node) => [node.vx ?? 0, node.vy ?? 0, node.vz ?? 0]);
            force(alpha * interval);
            impulses = nodes.map((node, index) => {
                const [vx, vy, vz] = previousVelocities[index];
                const impulse: [number, number, number] = [
                    (node.vx ?? 0) - vx,
                    (node.vy ?? 0) - vy,
                    (node.vz ?? 0) - vz
                ];
                node.vx = vx;
                node.vy = vy;
                if (node.vz !== undefined) node.vz = vz;
                return impulse;
            });
        }

        const impulseScale = 1 / interval;
        nodes.forEach((node, index) => {
            const [vx, vy, vz] = impulses[index] ?? [0, 0, 0];
            node.vx = (node.vx ?? 0) + vx * impulseScale;
            node.vy = (node.vy ?? 0) + vy * impulseScale;
            if (node.vz !== undefined) node.vz += vz * impulseScale;
        });
        tick++;
    };
    throttledForce.initialize = (nextNodes: ForceNode[], ...args: any[]) => {
        nodes = nextNodes;
        tick = 0;
        impulses = nodes.map((): Velocity => [0, 0, 0]);
        force.initialize?.(nextNodes, ...args);
    };
    return throttledForce;
}
