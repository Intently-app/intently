// Joma: scatterbrained; a body of drops that has to gather itself.
import * as THREE from 'three';
import { clamp, ss, mix } from '../math.ts';
import { HEAD, HR } from './body.js';
import { DROPS } from './liquid.js';
import { Eye } from './face.js';
import { PI, sin, cos, abs, max, V3, env, hop, phys, swell, act, exp2 } from './moves.js';

const HOME = [
	[-1.05, 1.5, 0.52],
	[-1.0, 0.85, 0.42],
	[-0.62, 0.38, 0.3],
	[-0.95, 2.3, 0.34],
	[-0.4, 2.8, 0.24],
	[0.0, 1.86, 0.2],
	[0.6, 1.72, 0.25],
	[1.18, 1.62, 0.42],
	[1.0, 0.75, 0.42],
];
export const joma = {
	id: 'joma',
	liquid: 1,
	feel: { f: 2.3, z: 0.22 },
	gF: 0.9,
	gloss: 0.04,
	light: '#05a9f5',
	dark: '#1a83ea',
	box: [
		[-3.5, -0.02, -2.1],
		[3.5, 4.4, 2.5],
	],
	tickled: 'giggle',
	faces: 0,
	skin: () => phys({ color: '#0fa6f2', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04 }),
	build(c) {
		const st = { iris: 0.84, pupil: 0.56, color: '#0f8492', w: 0.92, h: 1.06, d: 0.62, brow: '#0b57a8', browS: 0.7 };
		for (const s of [-1, 1]) {
			const lid = joma.skin(),
				e = new Eye(0.3, st, lid, s);
			e.r0 = 0.3;
			const g = new THREE.Group();
			g.add(e.g);
			c.skin.add(g);
			e.holder = g;
			c.eyes.push(e);
		}
		c.where = HOME.map(() => V3());
		c.U.uBlushAt.value.set(0.6, -0.22, 0.14, 0.5);
		c.U.uMouthAt.value.set(0, -0.3, 1, 0);
	},
	/** Where every drop wants to be: home in the logo, inside one round blob, or off on its own errand. */
	drops(c) {
		const v = c.val,
			w = c.form ?? 0,
			sc = c.scatter ?? 0,
			t = c.t;
		c.U.uK.value = mix(0.5, 0.3, sc);
		HOME.forEach((h, i) => {
			const q = c.drops[i],
				blob = i === 0 ? [0, 0.98 * v.sq, 0, 0.98] : [0.5 * cos(i * 2.4 + t * 0.5), 0.85 + 0.45 * sin(i * 1.7 + t * 0.7), 0.35 * sin(i * 2.4), 0.42],
				a = i * 2.399 + 0.6,
				R = 1.2 + 1.55 * ((i * 0.618) % 1),
				far = i === 0 ? [0, 0.72, 0, 0.72] : [R * cos(a) * 1.35, 0.22 + 0.55 * abs(sin(t * (3 + i * 0.3) + i)) * sc, R * sin(a) * 0.75, 0.17 + 0.05 * (i % 3)];
			for (let k = 0; k < 3; k++) q.to.setComponent(k, mix(mix(blob[k], far[k], sc), k < 2 ? h[k] : 0, w));
			q.rt = mix(mix(blob[3], far[3], sc), h[2], w);
			q.k = i === 0 ? 90 : mix(70, 34, sc);
			q.z = i === 0 ? 8 : 6.5;
			const fl = i === 0 ? 1 : (1 - sc) * (1 - w) * 0.85;
			q.to.x += v.leanX * 1.4 * fl;
			q.to.z += v.leanZ * fl;
		});
		const d = c.drops[DROPS - 1],
			hp = v.hp ?? 0;
		d.k = 80;
		d.z = 7;
		d.rt = HR * v.hs;
		d.to.set(mix(0.25 + 0.2 * sin(t * 1.3), HEAD.x, w) + v.hx, mix(2.55 + 0.1 * sin(t * 2.2), HEAD.y, w) + v.hy + v.y * 0, v.hz);
		c.headPos.copy(d.p);
	},
	pose(c, v) {
		swell(c, v);
		const w = clamp(v.g),
			b = c.drops[0].p,
			cx = mix(b.x, -0.96, w),
			cy = mix(b.y + 0.16, 1.96, w),
			sp = mix(0.36, 0.235, w),
			k = mix(1, 0.56, w) * (c.asLogo ? 0 : max(ss(0.02, 0.6, v.wake), 0));
		c.eyes.forEach((e, i) => {
			const x = cx + (i ? sp : -sp),
				y = cy,
				z = c.front(x, y) ?? 0.5;
			e.holder.position.set(x, y, z - 0.06 * k);
			e.holder.rotation.set(0, (i ? 0.22 : -0.22) * (1 - w), 0);
			e.holder.scale.setScalar(max(0.001, k));
			e.holder.visible = k > 0.02;
		});
		c.setFace(c.U, mix(1, 0.8, w));
		c.U.uFc.value.set(cx, cy, mix(1, 0.68, w), 0);
		c.U.uFaceOn.value = k > 0.1 ? Math.min(1, k * 1.8) : 0;
		c.head.position.copy(c.headPos);
	},
	idle(c, T, t) {
		const w = T.wake;
		c.form = 1 - w;
		c.scatter = 0;
		T.g = 1 - w;
		T.wob = 0.01 + 0.02 * w;
		T.sq = 1 + 0.03 * sin(t * 3) * w;
		T.leanX = c.look.x * 0.22 * c.look.near * w;
		T.hy = 0.04 * sin(t * 1.6);
		T.breath = sin(t * 1.4);
	},
	purr(c, T, t) {
		T.wob = 0.06;
	},
	moves: act({
		poke(c, T, t) {
			const k = 1 - ss(0.2, 1.2, t);
			c.form = 0;
			T.g = 0;
			c.scatter = 0.25 * k;
			T.wob = 0.1 * k;
			c.f = t < 0.4 ? 'surprised' : 'joy';
			T.sq = 1 - 0.1 * k * cos(t * 18);
			return t < 1.3;
		},
		happy(c, T, t) {
			const k = env(t, 0.2, 2.9, 0.4);
			c.form = 0;
			T.g = 0;
			c.f = 'joy';
			T.y = hop(t, 0.25, 0.55, 0.7) + hop(t, 0.95, 0.55, 0.95) + hop(t, 1.65, 0.5, 0.5);
			T.sq = 1 + 0.2 * sin(clamp((t - 0.15) / 0.7) * PI) - 0.25 * exp2((t - 0.82) * 7) - 0.3 * exp2((t - 1.52) * 7) - 0.22 * exp2((t - 2.17) * 7);
			T.leanX = 0.3 * sin(t * 6) * k;
			T.hy = T.y * 0.4 + 0.2 * k;
			T.wob = 0.06 * k;
			[0.8, 1.5, 2.15].forEach((a, i) =>
				c.once('l' + i, a, () => {
					c.thud = 0.7;
				}),
			);
			return t < 3;
		},
		curious(c, T, t) {
			const k = env(t, 0.7, 3.6, 0.7);
			c.form = 0;
			T.g = 0;
			c.f = 'curious';
			T.leanX = 0.55 * sin(t * 1.7) * k;
			T.leanZ = 0.5 * k;
			T.sq = 1 + 0.16 * k;
			T.hx = 0.9 * sin(t * 1.7) * k;
			T.hz = 0.5 * k;
			T.eye = 1 + 0.15 * k;
			c.g = [sin(t * 1.7), 0.3];
			return t < 3.7;
		},
		sad(c, T, t) {
			const k = env(t, 1, 4.6, 0.8);
			c.form = 0;
			T.g = 0;
			c.f = 'sad';
			c.g = [0, -0.6];
			T.sq = 1 - 0.32 * k;
			T.hy = -0.8 * k;
			T.hx = 0.8 * k;
			T.wob = 0.01;
			return t < 4.7;
		},
		grumpy(c, T, t) {
			const k = env(t, 0.3, 3.2, 0.5);
			c.form = 0;
			T.g = 0;
			c.f = 'grumpy';
			T.sq = 1 - 0.08 * k;
			T.wob = 0.14 * k;
			T.leanX = 0.03 * sin(t * 40) * k;
			T.hy = 0.3 * k;
			return t < 3.3;
		},
		silly(c, T, t) {
			const k = env(t, 0.3, 3.6, 0.5);
			c.form = 0;
			T.g = 0;
			c.f = 'silly';
			c.scatter = 0.32 * k;
			T.leanX = 0.4 * sin(t * 7) * k;
			T.sq = 1 + 0.15 * sin(t * 14) * k;
			T.wob = 0.08 * k;
			T.hx = 0.9 * cos(t * 7) * k;
			T.hz = 0.9 * sin(t * 7) * k;
			return t < 3.7;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.6, 6.6, 0.4),
				b = sin(t * 1.6);
			c.form = 0;
			T.g = 0;
			c.f = t < 1.1 ? 'sleepy' : t < 6.2 ? 'asleep' : 'surprised';
			T.sq = 1 - (0.45 - 0.05 * b) * k;
			T.hy = -1.5 * k;
			T.hx = 0.9 * k;
			T.wob = 0.005;
			c.fx.sleep = k;
			c.once('up', 6.2, () => c.kick({ sq: 8 }));
			return t < 6.9;
		},
		trick(c, T, t) {
			// loses itself, stops, means it
			const out = env(t, 0.5, 3.6, 0.7),
				g = ss(3.4, 4.6, t) * (1 - ss(7.4, 8.2, t));
			c.scatter = out;
			c.form = g;
			T.g = ss(3.9, 5, t) * (1 - ss(7.4, 8.1, t));
			T.wob = 0.05 * out + 0.1 * env(t - 3.2, 0.3, 1.7, 0.6);
			T.sq = 1 - 0.12 * out + 0.1 * exp2((t - 4.7) * 3);
			T.hx = 1.7 * sin(t * 1.9) * out;
			T.hy = (-0.9 + 0.6 * abs(sin(t * 3.3))) * out;
			T.hz = 0.9 * cos(t * 1.9) * out;
			c.f = t < 0.4 ? 'neutral' : t < 2.6 ? 'dizzy' : t < 3.4 ? 'surprised' : t < 4.4 ? 'grumpy' : t < 7.4 ? 'proud' : 'joy';
			c.g = t < 2.6 ? [cos(t * 5), sin(t * 3.1)] : t < 3.4 ? [0, 0.1] : [0, 0];
			c.once('snap', 4.75, () => {
				c.thud = 0.8;
				c.kick({ sq: 4 });
			});
			return t < 8.4;
		},
		flung(c, T, t) {
			c.form = 0;
			T.g = 0;
			c.scatter = c.fall ? 0.2 : 0;
			return SHARED.flung(c, T, t);
		},
		giggle(c, T, t) {
			c.form = 0;
			T.g = 0;
			return SHARED.giggle(c, T, t);
		},
		dizzy(c, T, t) {
			c.form = 0;
			T.g = 0;
			return SHARED.dizzy(c, T, t);
		},
	}),
};

export default joma;
