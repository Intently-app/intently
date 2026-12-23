/** Small numbers used everywhere in the planet. */
import { Color, type ColorRepresentation } from 'three';

export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
/** A smooth step from 0 at `a` to 1 at `b` (either order). */
export const ss = (a: number, b: number, x: number): number => {
	const t = clamp((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The share of the way to go in `dt` seconds, for easing at `rate` whatever the frame rate. */
export const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
export const C = (c: ColorRepresentation): Color => new Color(c);
/** A small repeatable random stream, so every place is laid out the same way each time. */
export const seeded = (seed: number) => {
	let s = seed;
	return (): number => {
		s = (s + 0x6d2b79f5) | 0;
		let t = Math.imul(s ^ (s >>> 15), 1 | s);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};
