/**
 * The eight creatures the logo becomes, and the logo itself out for a walk (`mark`). Each is its own
 * file and its own shape, fetched only when it is needed. All of them at rest are exactly the logo.
 */
import { BufferAttribute, BufferGeometry, Data3DTexture, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, type Color, type Group, type Mesh, type Raycaster, type Texture, type Vector3 } from 'three';
import { clamp } from '../math.ts';
import { decodeMesh, decodeVolume, unpack } from '../shapes.ts';
import { SoftBody } from './body.js';
import { Liquid } from './liquid.js';
import mark from '../shapes/mark.bin?url';
import niya from '../shapes/niya.bin?url';
import gulp from '../shapes/gulp.bin?url';
import hati from '../shapes/hati.bin?url';
import peek from '../shapes/peek.bin?url';
import hush from '../shapes/hush.bin?url';
import duar from '../shapes/duar.bin?url';
import liquid from '../shapes/liquid.bin?url';

export type CreatureId = 'mark' | 'niya' | 'joma' | 'gulp' | 'hati' | 'peek' | 'kuri' | 'hush' | 'duar';

/** What the planet needs to know about a creature; the acting itself is in the creature's own file. */
export interface Creature {
	spec: { id: CreatureId; moves: Record<string, unknown> };
	root: Group;
	head: Group;
	/** Feelings and springs, by name; `glow` is Hush's light, `sq` how squashed it is. */
	val: Record<string, number>;
	fx: Record<string, number>;
	look: { x: number; y: number; near: number };
	/** Hold the logo's shape. */
	asLogo?: boolean;
	/** Reduced motion: no idle movement. */
	still?: boolean;
	/** Seconds it stays awake (its face showing) without anyone near. */
	wakeUp: number;
	action: { name: string; t: number } | null;
	viewYaw?: number;
	sunV: Vector3;
	amb?: Color;
	U: Record<string, { value: any }>;
	halo?: Mesh;
	/** The logo walking: how much, and where in its stride. */
	walk?: number;
	pace?: number;
	/** Any creature: how much it is running, 0 … 1 (its stride is `pace`). */
	run?: number;
	/** Joma: how far its drops are flung, 0 … 1. Kuri: how far it has grown, 0 … 1. */
	scatter?: number;
	grown?: number;
	/** Kuri: still a bud, whatever it does. */
	bud?: boolean;
	play(name: string): void;
	kick(v: Record<string, number>): void;
	poke(rest: Vector3, normal: Vector3): void;
	hit(ray: Raycaster): { rest: Vector3; normal: Vector3 } | null;
	light?(sun: Vector3, color: Color): void;
	update(dt: number): void;
}

const SPECS: Record<CreatureId, () => Promise<{ default: any }>> = {
	mark: () => import('./mark.js'),
	niya: () => import('./niya.js'),
	joma: () => import('./joma.js'),
	gulp: () => import('./gulp.js'),
	hati: () => import('./hati.js'),
	peek: () => import('./peek.js'),
	kuri: () => import('./kuri.js'),
	hush: () => import('./hush.js'),
	duar: () => import('./duar.js'),
};
const SHAPES: Partial<Record<CreatureId, string>> = { mark, niya, gulp, hati, peek, hush, duar };

const once = <T>(make: (key: string) => Promise<T>) => {
	const kept = new Map<string, Promise<T>>();
	return (key: string) => {
		let p = kept.get(key);
		if (!p) {
			p = make(key);
			// A dropped connection isn't kept: the next try asks again.
			p.catch(() => kept.delete(key));
			kept.set(key, p);
		}
		return p;
	};
};

const shape = once(async (url) => {
	const m = decodeMesh(await unpack(url));
	const g = new BufferGeometry();
	g.setAttribute('position', new BufferAttribute(m.position, 3));
	g.setAttribute('normal', new BufferAttribute(m.normal, 3));
	g.setAttribute('ao', new BufferAttribute(m.ao, 1));
	g.setAttribute('th', new BufferAttribute(m.th, 1));
	g.setIndex(new BufferAttribute(m.index, 1));
	return g;
});

/** Where the liquid shape's grid lies, in the logo's units (half of it: the other side is the same). */
const LOW = [-1.85, -0.25, 0];
const SIZE = [3.7, 3.7, 1.05];
const volume = once(async (url) => {
	const { dim, distance, geo } = decodeVolume(await unpack(url));
	const [nx, ny] = dim;
	const t = new Data3DTexture(Uint16Array.from(distance, (x) => DataUtils.toHalfFloat(x)), ...dim);
	const g = new DataTexture(geo, 128, 128, RedFormat);
	t.format = RedFormat;
	t.type = HalfFloatType;
	for (const x of [t, g]) {
		x.minFilter = x.magFilter = LinearFilter;
		x.unpackAlignment = 1;
		x.needsUpdate = true;
	}
	const last = dim.map((d) => d - 1);
	/** The distance to the logo's surface at a point. */
	const at = (p: Vector3) => {
		const f = [p.x, p.y, Math.abs(p.z)].map((v, k) => ((v - LOW[k]) / SIZE[k]) * last[k]);
		const c = f.map((v, k) => clamp(v, 0, last[k] - 0.001));
		const i = c.map(Math.floor);
		const u = c.map((v, k) => v - i[k]);
		let r = 0;
		for (let k = 0; k < 8; k++) {
			const [a, b, d] = [k & 1, (k >> 1) & 1, k >> 2];
			r += (a ? u[0] : 1 - u[0]) * (b ? u[1] : 1 - u[1]) * (d ? u[2] : 1 - u[2]) * distance[(i[2] + d) * nx * ny + (i[1] + b) * nx + i[0] + a];
		}
		return r + Math.hypot(...f.map((v, k) => ((v - c[k]) * SIZE[k]) / last[k]));
	};
	const cell = (v: number, k: number) => clamp(Math.round(((v - LOW[k]) / SIZE[k]) * 127), 0, 127);
	return { t, g, at, geo: (x: number, y: number) => geo[cell(y, 1) * 128 + cell(x, 0)] / 255, dim };
});

/** Fetch a creature's code and shape without building it. */
export const fetchCreature = (id: CreatureId) => Promise.all([SPECS[id](), SHAPES[id] ? shape(SHAPES[id]) : volume(liquid)]);

export async function make(id: CreatureId, env: Texture): Promise<Creature> {
	const [{ default: spec }, body] = await fetchCreature(id);
	const c = spec.liquid ? new Liquid(spec, body, env) : new SoftBody(spec, body, env);
	if (spec.liquid) c.head.visible = !!(c as { hasHead?: boolean }).hasHead;
	return c as unknown as Creature;
}

export { HEAD, HR } from './body.js';
