type MovingNode = { x: number; y: number; z?: number; vx?: number; vy?: number; vz?: number };
type Vector = [number, number, number];

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * Takes away from the velocities of the nodes the rotation they all share, around their middle. The forces do not
 * push two nodes equally in opposite directions: what remains would make the whole graph turn forever.
 * The nodes still move relative to each other, so the layout is the same. It must be the last force.
 */
export function removeRotation(nodes: MovingNode[]) {
    const middle: Vector = [0, 0, 0], drift: Vector = [0, 0, 0];
    for (const { x, y, z = 0, vx = 0, vy = 0, vz = 0 } of nodes) {
        middle[0] += x / nodes.length; middle[1] += y / nodes.length; middle[2] += z / nodes.length;
        drift[0] += vx / nodes.length; drift[1] += vy / nodes.length; drift[2] += vz / nodes.length;
    }

    // As for a solid whose nodes weigh the same: its inertia, times its speed of rotation, is its angular momentum.
    const momentum: Vector = [0, 0, 0];
    let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
    for (const { x: nodeX, y: nodeY, z: nodeZ = 0, vx = 0, vy = 0, vz = 0 } of nodes) {
        const x = nodeX - middle[0], y = nodeY - middle[1], z = nodeZ - middle[2];
        const turn = cross([x, y, z], [vx - drift[0], vy - drift[1], vz - drift[2]]);
        for (let axis = 0; axis < 3; axis++) momentum[axis] += turn[axis];
        xx += x * x; yy += y * y; zz += z * z;
        xy += x * y; xz += x * z; yz += y * z;
    }
    const total = xx + yy + zz;
    if (!total) return;
    // Nodes on a line cannot turn around it: a trace of inertia avoids a division by zero.
    const least = 1e-9 * total;
    const rows: Vector[] = [[yy + zz + least, -xy, -xz], [-xy, xx + zz + least, -yz], [-xz, -yz, xx + yy + least]];
    // The inertia is symmetric, and so is its inverse.
    const inverse = [cross(rows[1], rows[2]), cross(rows[2], rows[0]), cross(rows[0], rows[1])];
    const determinant = dot(rows[0], inverse[0]);
    const rotation = inverse.map((row) => dot(row, momentum) / determinant) as Vector;

    for (const node of nodes) {
        const [vx, vy, vz] = cross(rotation, [node.x - middle[0], node.y - middle[1], (node.z ?? 0) - middle[2]]);
        node.vx = (node.vx ?? 0) - vx;
        node.vy = (node.vy ?? 0) - vy;
        if (node.z !== undefined) node.vz = (node.vz ?? 0) - vz;
    }
}
