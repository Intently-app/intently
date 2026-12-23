/**
 * What every page that runs the live world needs first: whether it may run at all, the mark the
 * figure is drawn from, and the points that are stars, weeks and the mark in turn.
 */
import logo from '../brand/intently-logo.svg?raw';
import { canAnimate, deviceSignals } from '@intently/world/capability';
import { seeded } from '../lib/random.ts';
import { markPoints } from './atlas.ts';
import { MAX_POINTS, type PointCloud } from './renderer.ts';

export const markInner = logo.replace(/^[\s\S]*?<\/title>/, '').replace(/<\/svg>\s*$/, '').replace(/id="/g, 'id="w-');

/** Reduced motion, Save-Data, ?world=static or no WebGL2 keep the static landscapes (@intently/world capability). */
export function canRun(): boolean {
	return canAnimate(deviceSignals());
}

export async function pointCloud(mark: string): Promise<PointCloud> {
	const rand = seeded(4160);
	const star = new Float32Array(MAX_POINTS * 2);
	const seed = new Float32Array(MAX_POINTS);
	for (let i = 0; i < MAX_POINTS; i++) {
		star[i * 2] = rand();
		star[i * 2 + 1] = rand() ** 1.25;
		seed[i] = rand();
	}
	return { star, seed, mark: await markPoints(mark, MAX_POINTS, rand) };
}
