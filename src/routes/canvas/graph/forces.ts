/** Force formulas shared by the 2D and 3D layouts. */
export type SimulationParams = {
    linkStrength: number;
    /** From 0 to 1: how much the nodes of a theme stay together. */
    grouping: number;
    chargeStrength: number;
    theta: number;
    alphaDecay: number;
    chargeTicksSkipped: number;
};

/** Used until the configuration sends its own. */
export const defaultSimulationParams: SimulationParams = {
    linkStrength: 1,
    grouping: 0.35,
    chargeStrength: 8,
    theta: 0.9,
    alphaDecay: 0,
    chargeTicksSkipped: 2
};

export function linkDistance(linkStrength: number, sourceLvl: number, targetLvl: number) {
    return 200 + linkStrength * Math.pow(2.3, Math.max(sourceLvl, targetLvl));
}

export function nodeCharge(chargeStrength: number, lvl: number) {
    return -200 * chargeStrength * Math.pow(1.8, lvl);
}
