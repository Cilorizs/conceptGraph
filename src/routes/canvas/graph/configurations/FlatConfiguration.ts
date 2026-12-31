import type * as Three from 'three';
import { PanZoomCamera } from '../cameras';
import { SimulatedConfiguration } from './SimulatedConfiguration';

export class FlatConfiguration extends SimulatedConfiguration {
    createCamera(THREE: typeof Three) { return new PanZoomCamera(THREE); }
}
