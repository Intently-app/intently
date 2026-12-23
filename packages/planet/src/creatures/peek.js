// Peek: shy; hides its face behind its own arm.
import { clamp, ss, mix } from '../math.ts';
import { sin, kf, env, hop, phys, act } from './moves.js';

export const peek = {
	id: 'peek',
	mesh: 'peek',
	feel: { f: 1.9, z: 0.6 },
	headLag: 11,
	headF: 2.6,
	headZ: 0.6,
	faces: 0.9,
	soft: 0.05,
	sss: 0.5,
	light: '#22b4ff',
	dark: '#1a7cf2',
	fur: 0.13,
	sssC: '#8fdcff',
	headC: '#2a90f7',
	lid: '#2b8df0',
	skin: () => phys({ color: '#fff', roughness: 0.92, sheen: 0.5, sheenRoughness: 0.45, sheenColor: '#7fd2ff' }),
	headEyes: {
		r: 0.385,
		yaw: 0.49,
		pitch: -0.02,
		out: 0.84,
		flat: 0.08,
		iris: 1.02,
		pupil: 0.62,
		color: '#6a50c8',
		w: 0.88,
		h: 1,
		d: 0.62,
		brow: '#0d4fa6',
		browS: 0.72,
	},
	mouthAt: [0, -0.48, 0.9],
	blushAt: [0.74, -0.36, 0.22],
	blushC: '#ff7fae',
	awake: { hs: 2.1, hy: 0.24, hz: 0.05, armL: 0.16 },
	idle(c, T, t) {
		const L = c.look,
			w = T.wake;
		c.brave = (c.brave ?? 0.3) + ((L.near ? 1 : 0.55 + 0.4 * sin(t * 0.5)) - (c.brave ?? 0.3)) * 0.012;
		const hide = w * (1 - clamp(c.brave));
		T.breath = 0.8 * sin(t * 1.5);
		T.hx = -0.62 * hide;
		T.hy = -0.62 * hide + 0.015 * sin(t * 1.5);
		T.hz = 0.1 * w;
		T.hroll = 0.24 * hide - L.near * L.x * 0.15;
		T.hyaw = mix(0.3 * sin(t * 0.7) * hide, L.x * 0.4, L.near);
		T.armL = -0.1 * hide;
		T.armLf = 0.12 * hide;
		T.sq = 1 - 0.04 * hide;
		T.sw0 = T.sw2 = 0.05 * hide;
		T.sw1 = T.sw3 = -0.09 * hide;
		if (hide > 0.4) c.shyNow = 1;
	},
	purr(c, T, t) {
		T.hy = -0.12;
		T.hroll = 0.25 * sin(t * 2);
		T.puff = 0.03;
		c.brave = 1;
	},
	moves: act({
		poke(c, T, t) {
			c.brave = 0;
			const k = env(t, 0.06, 2.2, 0.6);
			c.f = t < 0.3 ? 'surprised' : 'shy';
			T.hx = -0.68 * k;
			T.hy = -0.72 * k;
			T.sq = 1 - 0.13 * k;
			T.armLf = 0.22 * k;
			T.leanX = 0.02 * sin(t * 30) * (1 - ss(0.3, 1, t));
			T.puff = 0.05 * (1 - ss(0.1, 0.8, t));
			return t < 2.3;
		},
		happy(c, T, t) {
			const k = env(t, 0.5, 2.3, 0.4),
				w = sin(t * 15) * env(t - 0.3, 0.3, 1.6, 0.2);
			c.f = t < 2.1 ? 'joy' : 'shy';
			T.hy = 0.1 * k;
			T.hroll = 0.16 * w;
			T.twist = 0.2 * w;
			T.armL = 0.2 * k;
			T.armLf = -0.25 * k;
			T.armR = -0.5 * k;
			T.y = hop(t, 0.5, 0.3, 0.18) + hop(t, 0.85, 0.3, 0.18) + hop(t, 1.2, 0.3, 0.24);
			T.puff = 0.04 * k;
			if (t > 2.2) {
				T.hx = -0.6;
				T.hy = -0.62;
				T.armLf = 0.2;
			}
			[0.8, 1.15, 1.5].forEach((a, i) =>
				c.once('l' + i, a, () => {
					c.thud = 0.3;
				}),
			);
			return t < 3.4;
		},
		curious(c, T, t) {
			const p = kf(t, 0, 0, 0.8, 0.55, 1.3, 0.5, 1.5, 0, 2.1, 0, 3, 1.15, 4, 1.1, 4.7, 0.3);
			c.f = p > 0.7 ? 'curious' : 'shy';
			T.hx = -0.62 + 0.72 * p;
			T.hy = -0.62 + 0.5 * p;
			T.hz = 0.1 + 0.35 * p;
			T.hroll = 0.3 - 0.55 * p;
			T.leanX = 0.05 * p;
			T.armR = 0.2 * p;
			T.armLf = 0.15 * (1 - p);
			c.g = [0.5 * (1 - p), 0.1];
			return t < 4.9;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.7, 7, 0.8),
				b = sin(t * 1.3);
			c.f = t < 1.1 ? 'sleepy' : t < 6.3 ? 'asleep' : 'neutral';
			T.hx = -0.16 * k;
			T.hy = -0.62 * k + 0.03 * b * k;
			T.hz = 0.5 * k;
			T.hroll = 0.5 * k;
			T.armL = -0.14 * k;
			T.armLf = 0.06 * k;
			T.armR = 0.3 * k;
			T.sq = 1 - 0.12 * k;
			T.breath = 1.9 * b * k;
			T.puff = 0.03 * k;
			c.fx.sleep = k;
			return t < 7.2;
		},
		trick(c, T, t) {
			const hid = kf(t, 0, 0, 0.35, 1, 1.6, 1, 1.72, 0),
				o = kf(t, 1.6, 0, 1.76, 1, 2.8, 1, 3.3, 0);
			T.hx = -0.66 * hid;
			T.hy = -0.7 * hid + 0.3 * kf(t, 1.6, 0, 1.75, 1, 2.2, 0.3, 2.7, 0.2, 3.1, 0);
			T.hz = 0.05 + 0.7 * o;
			T.armL = -0.14 * hid + 0.4 * o;
			T.armLf = 0.24 * hid - 0.4 * o;
			T.armR = -0.6 * o;
			T.strL = 0.12 * o;
			T.sq = kf(t, 0, 1, 0.35, 0.84, 1.52, 0.78, 1.72, 1.16, 2, 1);
			T.leanX = 0.03 * sin(t * 22) * hid * ss(0.9, 1.5, t);
			T.puff = 0.07 * kf(t, 1.6, 0, 1.75, 1, 2.6, 0);
			c.f = t < 1.62 ? 'shy' : t < 2 ? 'surprised' : 'joy';
			T.y = hop(t, 1.62, 0.34, 0.3);
			c.brave = 1;
			c.once('boo', 1.65, () => {
				c.boo = 1;
			});
			c.once('ld', 1.96, () => {
				c.thud = 0.5;
			});
			return t < 3.6;
		},
	}),
};

export default peek;
