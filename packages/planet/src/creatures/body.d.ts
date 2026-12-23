import type { Vector3 } from 'three';
/** The logo's dot: its centre and radius, in the logo's own units. */
export const HEAD: Vector3;
export const HR: number;
/** GLSL: value noise and `bump` (a normal nudged by it). */
export const NOISE: string;
export class SoftBody {
	constructor(spec: any, geo: any, env: any);
	head: { visible: boolean };
}
