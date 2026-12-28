/**
 * A place on the planet: one big thing that says what this hour is about, a creature, and very little
 * else. The same place is the view on the home page and, with the camera closer, the hour's own page,
 * where `act` moves it with whatever the visitor does.
 */
import * as THREE from 'three';
import type { CreatureId } from '../creatures/index.ts';
import type { Light } from '../light.ts';
import { ARC, grass, spot, STEP, type Blade, type Shared } from '../ground.ts';
import { turns } from '../turns.ts';
import { C } from '../color.ts';
import { seeded } from '../math.ts';
import { V3 } from '../kit.ts';
import type { Hair } from './hair.ts';

/** What the visitor's act has done so far. Each place reads the ones that are its own. */
export interface Act {
	/** Time: weeks lived, of the weeks in a life. */
	lived?: number;
	total?: number;
	/** Attention: 1 a crowded morning … 0 quiet. */
	noise?: number;
	/** Time, on Loop's site: the week at Niya's feet, and how far a seed has come down to each day (0 … 1). */
	week?: readonly number[];
	/** Health: how far up the path, how fast the legs go (below 0: back down), and whether they've had enough. */
	run?: number;
	legs?: number;
	rest?: boolean;
	/** Wealth: how full the pond is (0 … 1), how much has come to live there (0 … 5), drops a second. */
	fill?: number;
	stage?: number;
	drip?: number;
	/** Relationships: visits ahead. */
	visits?: number;
	/** On TwoHearts' site: whose window is still dark (0) until they have answered too (1). */
	answered?: number;
	/** Self: 0 a blur … 1 still, and the chosen words' lights. */
	still?: number;
	words?: number[];
	/** On Mirror's site: the hair the reflection tries on. */
	style?: Hair;
	/** Faith: how bright the lantern is. */
	light?: number;
	/** From the act (0) to the app (1). */
	progress?: number;
}

export interface Tick {
	t: number;
	dt: number;
	light: Light;
	act: Act;
	/** On the hour's own page (or stepping into it), 0 … 1; the home page shows the place at rest. */
	near: number;
	/** The camera, in the place's own frame. */
	eye: THREE.Vector3;
}

export interface Place {
	who: CreatureId;
	/** Everything standing here, in the place's own frame: the planet's middle at 0, its top at (0, R, 0). */
	group: THREE.Group;
	/** Lay the place out for a wide screen or a tall one. */
	fit(tall: boolean): void;
	tick(k: Tick): void;
	/** What the app comes out of, in the place's frame. */
	source: THREE.Object3D;
	/** The one lamp here, if any. */
	lamp?: { at: THREE.Object3D; color: THREE.Color; power: number; reach: number };
	/** Where the creature stands, if not in the middle of the path: x, height above the ground, z, turn. */
	stand?(act: Act, near: number): { x: number; z: number; y?: number; turn?: number; run?: number; pace?: number };
	/** Its behaviour here, once a frame while it's awake. */
	mind?(c: import('../creatures/index.ts').Creature, k: Tick): void;
	/** Shaders of its own to get ready (the mirror's other world). */
	compile?(gl: THREE.WebGLRenderer): Promise<unknown>;
	/** A drawing the place needs before the picture (the mirror's own). */
	before?(gl: THREE.WebGLRenderer, k: Tick): void;
	/** Shapes for the act that were not needed from afar. */
	ready?: Promise<unknown>;
}

const UP = V3(0, 1, 0);

export interface Site {
	i: number;
	group: THREE.Group;
	U: Shared;
	env: THREE.Texture;
	/** Stand something at (x, z), upright on the curve of the ground, and grow it in with the place. */
	put<T extends THREE.Object3D>(o: T, x: number, z: number, k?: { s?: number; turn?: number; lean?: number; lift?: number }): THREE.Group;
	/** Many of one thing, each at its own (x, z). */
	sown(geo: THREE.BufferGeometry, m: THREE.Material, list: Sown[], cast?: boolean): THREE.InstancedMesh;
	/** The one big thing, which a tall screen sees nearer the middle and a little smaller. */
	hero(o: THREE.Object3D, wide: [x: number, z: number, turn: number], tall: [x: number, z: number, turn: number, s: number], lift?: number): THREE.Group;
	/** Grass, planted a little at a time so the page never waits for it. */
	meadow(n: number, colors: [string, string][], height?: number, skip?: (x: number, z: number) => boolean): Promise<void>;
	/** Put on the ground at (x, z), in the place's frame. */
	at(x: number, z: number, lift?: number): THREE.Vector3;
	random: () => number;
	fit(tall: boolean): void;
}
export interface Sown {
	x: number;
	z: number;
	y?: number;
	s: number;
	sy?: number;
	rx?: number;
	ry?: number;
	rz?: number;
	c?: string;
}

/** Everything is placed here in the frame of its own place, with the planet's top turned up. */
export function site(i: number, U: Shared, env: THREE.Texture): Site {
	const group = new THREE.Group();
	group.rotation.z = -i * STEP;
	const random = seeded(77 + i * 13);
	const back = new THREE.Matrix4().makeRotationZ(i * STEP);
	const at = (x: number, z: number, lift = 0) => spot(i + x / ARC, z, lift).applyMatrix4(back);
	const upright = new THREE.Quaternion();
	const heroes: { o: THREE.Group; wide: [number, number, number]; tall: [number, number, number, number]; lift: number }[] = [];
	const seat = (o: THREE.Object3D, x: number, z: number, turn: number, lift: number) => {
		o.position.copy(at(x, z, lift));
		o.quaternion.setFromUnitVectors(UP, o.position.clone().normalize()).multiply(upright.setFromAxisAngle(UP, turn));
	};
	return {
		i, group, U, env, random, at,
		put(o, x, z, { s = 1, turn = 0, lean = 0, lift = 0 } = {}) {
			const k = new THREE.Group();
			seat(k, x, z, turn, lift);
			k.scale.setScalar(s);
			o.rotation.z += lean;
			k.add(o);
			group.add(k);
			return k;
		},
		sown(geo, m, list, cast = false) {
			const o = new THREE.InstancedMesh(geo, m, list.length);
			const M = new THREE.Matrix4();
			const Q = new THREE.Quaternion();
			const q = new THREE.Quaternion();
			const E = new THREE.Euler();
			const c = C('#fff');
			list.forEach((a, j) => {
				const p = at(a.x, a.z, a.y ?? 0);
				Q.setFromUnitVectors(UP, p.clone().normalize()).multiply(q.setFromEuler(E.set(a.rx ?? 0, a.ry ?? 0, a.rz ?? 0)));
				o.setMatrixAt(j, M.compose(p, Q, V3(a.s, a.sy ?? a.s, a.s)));
				if (a.c) o.setColorAt(j, c.set(a.c));
			});
			o.castShadow = cast;
			o.receiveShadow = true;
			o.computeBoundingSphere();
			group.add(o);
			return o;
		},
		hero(o, wide, tall, lift = 0) {
			const k = new THREE.Group();
			k.add(o);
			group.add(k);
			heroes.push({ o: k, wide, tall, lift });
			return k;
		},
		async meadow(n, colors, height = 0.34, skip = () => false) {
			const blades: Blade[] = [];
			const cs = colors.map(([a, b]) => [C(a), C(b)] as const);
			const turn = turns();
			for (let tries = 0; blades.length < n && tries < n * 3; tries++) {
				if (tries % 100 === 0) await turn();
				// Thick near the visitor, thinner towards the horizon and out to the sides.
				const z = 11 - 21 * random() ** 0.9;
				const x = (random() + random() - 1) * 14;
				if (Math.hypot(x * 0.8, z) < 1.25 || skip(x, z)) continue;
				const [root, tip] = cs[(random() * cs.length) | 0];
				const clump = 0.75 + 0.35 * Math.sin(x * 1.3 + z * 0.7) * Math.sin(z * 1.1 - x * 0.4);
				blades.push({ x, z, h: height * clump * (0.6 + random() * 0.7), w: 0.014 + random() * 0.013, root, tip });
			}
			const g = await grass(U, i, blades);
			// Blades are laid out in the planet's frame; undo this place's own turn.
			g.rotation.z = i * STEP;
			group.add(g);
		},
		fit(tall) {
			for (const h of heroes) {
				const [x, z, turn] = tall ? h.tall : h.wide;
				seat(h.o, x, z, turn, h.lift);
				h.o.scale.setScalar(tall ? h.tall[3] : 1);
			}
		},
	};
}
