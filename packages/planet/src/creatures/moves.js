// Timing helpers, and the acting every creature shares; each one overrides what it does its own way.
import * as THREE from 'three';
import { ss, mix } from '../math.ts';
import { Eye } from './face.js';

export const PI = Math.PI,
	sin = Math.sin,
	cos = Math.cos,
	abs = Math.abs,
	max = Math.max,
	V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Walking or running: `w` how much, `p` where in the stride. */
export const stride = (T, w, p) => {
	const s = sin(p) * w,
		k = cos(p) * w;
	T.stepL += 0.46 * s;
	T.stepR -= 0.46 * s;
	T.up0 += 0.2 * max(0, k);
	T.up2 += 0.2 * max(0, k);
	T.up1 += 0.2 * max(0, -k);
	T.up3 += 0.2 * max(0, -k);
	T.y += 0.1 * abs(k);
	T.sq += 0.035 * cos(p * 2) * w;
	T.leanZ += 0.07 * w;
	T.leanX += 0.03 * k;
	T.hy += 0.07 * abs(sin(p + 0.5)) * w;
};
/** A soft bump, 1 at x = 0. */
export const exp2 = (x) => Math.exp(-x * x);
/** Eased keyframes: kf(t, 0,1, .4,.8) = 1 at 0 s, .8 at .4 s. */
export const kf = (t, ...k) => {
	if (t <= k[0]) return k[1];
	for (let i = 2; i < k.length; i += 2) if (t < k[i]) return mix(k[i - 1], k[i + 1], ss(k[i - 2], k[i], t));
	return k[k.length - 1];
};
/** In over a, hold, out over b, all done at d. */
export const env = (t, a, d, b = a) => ss(0, a, t) * (1 - ss(d - b, d, t));
export const hop = (t, a, d, h) => {
	const u = (t - a) / d;
	return u > 0 && u < 1 ? 4 * h * u * (1 - u) : 0;
};
export const phys = (o) => new THREE.MeshPhysicalMaterial(o);
export const eyeOn = (c, r, st, x, y, side, sink, lidC) => {
	const lid = c.spec.skin(null, true);
	lid.color.set(lidC ?? '#0fa6f2');
	const e = new Eye(r, st, lid, side);
	e.r0 = r;
	c.pin(e.g, x, y, st.z ?? 1, sink, st.up);
	c.eyes.push(e);
	return e;
};
export const swell = (c, v) =>
	c.eyes.forEach((e) => {
		e.r = e.r0 * v.eye;
	});

// ------------------------------------------------------------ acting everyone shares; each character overrides what it does its own way
const SHARED = {
	poke(c, T, t) {
		const k = 1 - ss(0.2, 1, t);
		c.f = t < 0.45 ? 'surprised' : 'happy';
		T.hroll = 0.2 * sin(t * 15) * k;
		T.hy = 0.14 * k;
		T.wob = 0.05 * k;
		return t < 1.2;
	},
	fedup(c, T, t) {
		const k = env(t, 0.2, 2.6, 0.5);
		c.f = 'grumpy';
		T.puff = 0.05 * k;
		T.armL = -0.16 * k;
		T.armR = 0.22 * k;
		T.yaw = -0.35 * k + 0.05 * sin(t * 26) * k * (t < 0.7);
		T.sq = 1 - 0.05 * k;
		c.once('a', 0.5, () => {
			c.kick({ sq: -5 });
			c.thud = 0.5;
		});
		c.once('b', 0.95, () => {
			c.kick({ sq: -5 });
			c.thud = 0.5;
		});
		c.g = [-0.8, 0.1];
		return t < 2.7;
	},
	/** Hello, or see you: an arm up, side to side. */
	wave(c, T, t) {
		const k = env(t, 0.4, 3.1, 0.45),
			w = sin((t - 0.4) * 9.5) * env(t - 0.3, 0.25, 2.6, 0.3);
		c.f = t < 2.6 ? 'joy' : 'happy';
		T.armR = -0.95 * k + 0.32 * w;
		T.strR = 0.1 * k;
		T.armL = 0.12 * k;
		T.leanX = -0.05 * k + 0.02 * w;
		T.hroll = 0.16 * k + 0.06 * w;
		T.y = hop(t, 0.3, 0.42, 0.22);
		T.sq = kf(t, 0, 1, 0.24, 0.86, 0.4, 1.06, 0.74, 0.94, 1, 1);
		c.once('down', 0.72, () => {
			c.thud = 0.35;
		});
		return t < 3.2;
	},
	/** Turning a little this way and that, pleased with what it sees. */
	proud(c, T, t) {
		const k = env(t, 0.3, 2.5, 0.5);
		c.f = 'happy';
		T.hyaw = 0.5 * sin(t * 2.6) * k;
		T.hroll = 0.14 * sin(t * 2.6 + 0.6) * k;
		T.hy = 0.05 * k;
		T.leanX = 0.05 * sin(t * 2.6) * k;
		return t < 2.6;
	},
	giggle(c, T, t) {
		const k = env(t, 0.15, 2.1, 0.5);
		c.f = 'joy';
		T.sq = 1 - 0.07 * k + 0.07 * sin(t * 34) * k;
		T.wob = 0.06 * k;
		T.leanX = 0.1 * sin(t * 9) * k;
		T.hroll = 0.2 * sin(t * 11) * k;
		T.armL = 0.12 * sin(t * 17) * k;
		T.armR = -0.2 * sin(t * 15) * k;
		T.puff = 0.02 * k;
		return t < 2.2;
	},
	flung(c, T, t) {
		const up = !!c.fall;
		c.f = up && c.fall.n < 1 ? 'surprised' : up ? 'joy' : t < 3 ? 'dizzy' : 'joy';
		if (up) {
			T.armL = 0.3;
			T.armR = -0.5;
			T.wob = 0.06;
			c.mem.land = t;
		}
		const u = t - (c.mem.land ?? 0);
		T.hroll = 0.25 * sin(u * 8) * (1 - ss(0, 1.3, u));
		T.leanX = 0.1 * sin(u * 6) * (1 - ss(0, 1.3, u));
		return u < 1.5;
	},
	dizzy(c, T, t) {
		const k = env(t, 0.1, 2.6, 1);
		c.f = 'dizzy';
		c.g = [cos(t * 9) * k, sin(t * 9) * k];
		T.leanX = 0.22 * sin(t * 4.5) * k;
		T.leanZ = 0.14 * cos(t * 4.5) * k;
		T.hroll = 0.35 * sin(t * 4.5 + 1) * k;
		T.hx = 0.16 * cos(t * 6) * k;
		T.wob = 0.05 * k;
		return t < 2.7;
	},
	sad(c, T, t) {
		const k = env(t, 0.9, 4.4, 0.8),
			b = sin(t * 2.2);
		c.f = 'sad';
		c.g = [-0.25, -0.65 + 0.5 * ss(2.6, 2.9, t)];
		T.sq = 1 - 0.1 * k + 0.02 * b * k;
		T.armL = -0.32 * k;
		T.armLf = 0.18 * k;
		T.armR = 0.4 * k;
		T.armRf = 0.2 * k;
		T.leanZ = 0.09 * k;
		T.hy = -0.2 * k;
		T.hz = 0.25 * k;
		T.hpitch = 0.3 * k;
		T.hroll = 0.14 * k;
		T.breath = -0.8 * k + 0.5 * b;
		T.eye = 1 + 0.12 * k;
		return t < 4.5;
	},
	grumpy(c, T, t) {
		const k = env(t, 0.3, 3.4, 0.5);
		c.f = 'grumpy';
		c.g = [-0.55, -0.05];
		T.puff = 0.05 * k;
		T.armL = -0.12 * k;
		T.armR = 0.3 * k;
		T.yaw = -0.28 * k;
		T.leanX = -0.05 * k;
		T.hroll = -0.1 * k;
		[0.55, 1.05, 1.55].forEach((a, i) => {
			T.up1 += 0.3 * kf(t, a - 0.2, 0, a - 0.07, 1, a, 0);
			T.up3 = T.up1;
			c.once('s' + i, a, () => {
				c.kick({ sq: -3.5 });
				c.thud = 0.55;
			});
		});
		if (t > 2.5) {
			c.g = [0.8, 0.15];
		}
		return t < 3.5;
	},
	silly(c, T, t) {
		const k = env(t, 0.25, 3, 0.4),
			b = t * 8.6;
		c.f = 'silly';
		T.leanX = 0.17 * sin(b) * k;
		T.twist = 0.28 * sin(b * 0.5) * k;
		T.hroll = -0.34 * sin(b) * k;
		T.hx = -0.1 * sin(b) * k;
		T.armL = 0.24 * sin(b + 1) * k;
		T.armR = -0.42 * sin(b) * k;
		T.sq = 1 + 0.06 * sin(b * 2) * k;
		T.y = 0.12 * abs(sin(b)) * k;
		T.sw0 = T.sw2 = 0.1 * sin(b) * k;
		T.sw1 = T.sw3 = 0.1 * sin(b) * k;
		T.eye = 1 + 0.12 * k;
		return t < 3.1;
	},
};

export const act = (m) => ({ ...SHARED, ...m });
