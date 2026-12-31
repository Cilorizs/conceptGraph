import type { LevelBand } from './levelLayout';

/** A strip behind each level, across the view, with its name on the left. */
export class LevelLayer {
    readonly element = document.createElement('div');
    private strips: { band: LevelBand; strip: HTMLElement; name: HTMLElement }[] = [];

    constructor() {
        Object.assign(this.element.style, { position: 'absolute', inset: '0', overflow: 'hidden', pointerEvents: 'none' });
    }

    setBands(bands: LevelBand[]) {
        this.strips = bands.map((band) => {
            const strip = document.createElement('div'), name = document.createElement('div');
            Object.assign(strip.style, { position: 'absolute', left: '0', right: '0', top: '0', background: 'color-mix(in srgb, var(--graph-ink) 5%, transparent)' });
            Object.assign(name.style, {
                position: 'absolute', left: '8px', color: 'var(--graph-ink)', fontSize: '12px', lineHeight: '16px', fontWeight: '600',
                textShadow: '0 0 4px var(--graph-halo), 0 0 4px var(--graph-halo)'
            });
            name.textContent = `Niveau ${band.level}`;
            strip.append(name);
            return { band, strip, name };
        });
        this.element.replaceChildren(...this.strips.map(({ strip }) => strip));
    }

    /** `toScreen` gives the vertical pixel of a height in the world. */
    update(toScreen: (y: number) => number, viewHeight: number, margin: number) {
        for (const { band, strip, name } of this.strips) {
            const top = toScreen(band.top - margin), bottom = toScreen(band.bottom + margin);
            const visible = bottom > 0 && top < viewHeight;
            strip.style.display = visible ? 'block' : 'none';
            if (!visible) continue;
            strip.style.transform = `translateY(${top}px)`;
            strip.style.height = `${bottom - top}px`;
            // Stays in view while any part of the level is.
            name.style.top = `${Math.max(0, Math.min(-top + 4, bottom - top - 16))}px`;
        }
    }
}
