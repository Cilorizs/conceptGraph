import type * as Three from 'three';
import { FlyCamera } from '../cameras';
import type { CardSize } from '../cardMetrics';
import { SimulatedConfiguration } from './SimulatedConfiguration';

export class SpaceConfiguration extends SimulatedConfiguration {
    readonly hasDepth = true;
    readonly usesLetterKeys = true;

    createCamera(THREE: typeof Three) { return new FlyCamera(THREE); }
    cardHeight(level: number, size: CardSize) { return super.cardHeight(level, size) + 1; }
    get textDistance() { return Math.min(this.settings.textDistance, this.settings.visibleDistance); }
    get visibleDistance() { return this.settings.visibleDistance; }
}
