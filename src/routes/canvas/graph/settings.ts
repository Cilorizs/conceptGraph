/** Replaces the numbers of `defaults` by the saved ones. Anything unknown or invalid is ignored. */
export function mergeSettings<T extends object>(defaults: T, saved: unknown): T {
    const merged: any = { ...defaults };
    if (typeof saved !== 'object' || saved === null) return merged;
    for (const [key, value] of Object.entries(defaults)) {
        const candidate = (saved as Record<string, unknown>)[key];
        if (typeof value === 'object') merged[key] = mergeSettings(value, candidate);
        else if (Number.isFinite(candidate)) merged[key] = candidate;
    }
    return merged;
}
