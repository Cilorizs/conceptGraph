/** Number of levels up to which each one makes its nodes larger by the full step. */
const FULL_STEP_LEVELS = 12;

/**
 * The level of each node, as seen by the sizes and the forces, which are all powers of it. In a graph with
 * more levels the steps are smaller, so that its highest nodes are not immense, however many levels there are.
 */
export function levelGrowths(levels: number[]): number[] {
    const highest = levels.reduce((highest, level) => Math.max(highest, level), 0);
    return highest <= FULL_STEP_LEVELS ? [...levels] : levels.map((level) => (level / highest) * FULL_STEP_LEVELS);
}
