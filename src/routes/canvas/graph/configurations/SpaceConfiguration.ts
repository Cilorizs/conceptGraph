import type * as Three from 'three';
import { flightKeys } from '$lib/configurations';
import { FlyCamera } from '../cameras';
import type { CardSize } from '../cardMetrics';
import { SimulatedConfiguration } from './SimulatedConfiguration';

export class SpaceConfiguration extends SimulatedConfiguration {
    readonly hasDepth = true;
    readonly usesLetterKeys = true;

    createCamera(THREE: typeof Three) { return new FlyCamera(THREE, this.settings); }
    settingChanged(key: string) { if (!flightKeys.includes(key)) super.settingChanged(key); }
    cardHeight(level: number, size: CardSize) { return super.cardHeight(level, size) + 1; }
    get textDistance() { return Math.min(this.settings.textDistance, this.settings.visibleDistance); }
    get visibleDistance() { return this.settings.visibleDistance; }
}
