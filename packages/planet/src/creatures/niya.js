// Niya: calm, curious; the face is the dot.
import { clamp, ss, mix } from '../math.ts';
import { sin, kf, env, hop, phys, act } from './moves.js';

export const niya = {
	id: 'niya',
	mesh: 'niya',
	feel: { f: 2.1, z: 0.42 },
	headLag: 7,
	faces: 0.9,
	soft: 0.05,
	sss: 0.6,
	tickled: 'giggle',
	skin: (e, head) =>
		phys({ color: '#fff', roughness: 0.5, sheen: 0.7, sheenRoughness: 0.45, sheenColor: '#bfe8ff', clearcoat: 0.18, clearcoatRoughness: 0.45 }),
	bump: 'normal=bump(normal,vRest*7.,.018);',
	color:
		'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.12+vec3(.02,.03,.03),smoothstep(1.2,3.,vRest.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.50,.62),.30*(1.-smoothstep(.0,.34,vRest.y))*smoothstep(-.1,.4,vRest.z));',
	headEyes: { r: 0.35, yaw: 0.44, pitch: -0.03, out: 0.84, flat: 0.08, iris: 0.86, pupil: 0.58, color: '#8a4a1e', w: 0.86, h: 1.04, d: 0.62, brow: '#0b57a8' },
	mouthAt: [0, -0.44, 1],
	blushAt: [0.68, -0.34, 0.2],
	awake: { hs: 2.45, hx: 0.02, hy: 0.2, hz: 0.16, armL: 0.3, armR: -0.16 },
	idle(c, T, t) {
		const b = sin(t * 1.35);
		T.breath = b;
		T.leanX = 0.02 * sin(t * 0.5) + c.look.x * 0.05 * c.look.near;
		T.hy = 0.025 * sin(t * 1.35 - 0.8);
		T.armL = 0.03 * sin(t * 1.35 - 0.6);
		T.armR = -0.05 * sin(t * 1.35 - 1);
		T.hroll = c.look.near * -0.16 * c.look.x + 0.05 * sin(t * 0.8);
		T.hyaw = c.look.near * c.look.x * 0.4;
		T.hpitch = -c.look.near * c.look.y * 0.25;
	},
	purr(c, T, t) {
		T.hy = -0.1;
		T.hroll = 0.2 * sin(t * 2.4);
	},
	moves: act({
		happy(c, T, t) {
			const k = env(t, 0.25, 2.6, 0.4);
			c.f = t < 2.3 ? 'joy' : 'happy';
			T.y = hop(t, 0.28, 0.5, 0.6) + hop(t, 0.98, 0.46, 0.45);
			T.sq = kf(t, 0, 1, 0.22, 0.74, 0.36, 1.12, 0.76, 0.84, 0.94, 0.86, 1.06, 1.08, 1.44, 0.86, 1.7, 1);
			T.armL = 0.3 * k + 0.16 * sin(t * 13) * k;
			T.armR = -0.55 * k - 0.1 * sin(t * 13) * k;
			T.strL = 0.1 * k;
			T.hroll = 0.2 * sin(t * 6) * k;
			T.hs = 1 + 0.08 * k;
			c.once('l1', 0.78, () => {
				c.thud = 0.6;
			});
			c.once('l2', 1.44, () => {
				c.thud = 0.5;
			});
			return t < 2.7;
		},
		curious(c, T, t) {
			const k = env(t, 0.9, 4, 0.8);
			c.f = 'curious';
			c.g = [0.1 * sin(t * 3), -0.1];
			T.hx = 0.1 * sin(t * 1.4) * k;
			T.hy = -0.75 * k;
			T.hz = 1.45 * k;
			T.hs = 1 + 0.16 * k;
			T.hroll = 0.42 * kf(t, 0, 0, 1.2, 1, 2, 1, 2.3, -0.8, 3, -0.8, 3.7, 0);
			T.hpitch = 0.1 * k;
			T.leanZ = 0.14 * env(t, 1.1, 4, 0.8);
			T.armR = 0.2 * k;
			T.eye = 1.1;
			return t < 4.1;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.6, 6.8, 0.7),
				b = sin(t * 1.5);
			c.f = t < 0.9 ? 'sleepy' : t < 6.1 ? 'asleep' : 'surprised';
			T.hx = -0.02 * k;
			T.hy = -0.62 * k + 0.03 * k * b;
			T.hz = 0.3 * k;
			T.hroll = 0.55 * k;
			T.hpitch = 0.16 * k;
			T.sq = 1 - 0.09 * k + 0.012 * b * k;
			T.breath = 1.8 * b * k;
			T.armL = -0.14 * k;
			T.armR = 0.1 * k;
			c.fx.sleep = k;
			return t < 6.9;
		},
		trick(c, T, t) {
			// a seed drifts down onto her nose. She holds her breath. It does not help.
			const k = env(t, 0.5, 6.2, 0.5),
				land = 2.5,
				sn = 4.1,
				p = (c.fx.seed = { x: 0, y: 0, z: 0, on: t < sn + 0.05 ? 1 : 0, burst: 0 });
			const u = ss(0, land, t);
			p.x = mix(2.6, 0, u) + 0.4 * sin(t * 2.1) * (1 - u);
			p.y = mix(1.5, -0.3, u) + 0.22 * sin(t * 3) * (1 - u);
			p.z = mix(0.8, 0.0, u);
			const d = clamp(p.x / 2, -1, 1);
			c.g = t < land ? [d * 0.9, clamp(p.y, -1, 1) * 0.8] : [0, -0.35];
			c.f = t < land ? 'curious' : t < sn - 0.5 ? 'surprised' : t < sn ? 'joy' : t < sn + 0.35 ? 'joy' : t < sn + 1.1 ? 'surprised' : 'happy';
			T.hy = -0.35 * k;
			T.hz = 0.8 * k;
			T.hyaw = d * 0.35 * k;
			T.hroll = -d * 0.3 * k;
			T.eye = 1.06;
			const w = kf(t, sn - 0.8, 0, sn - 0.12, 1, sn, 0);
			T.hpitch = -0.55 * w;
			T.leanZ = -0.16 * w + 0.32 * kf(t, sn, 0, sn + 0.1, 1, sn + 0.7, 0);
			T.hs = 1 + 0.14 * w;
			T.puff = 0.05 * w;
			T.sq = 1 + 0.1 * w - 0.22 * kf(t, sn, 0, sn + 0.08, 1, sn + 0.5, 0);
			c.once('achoo', sn, () => {
				c.fx.burst = 1;
				c.sneeze = 1;
				c.kick({ hz: 7, sq: -7 });
			});
			T.armL = 0.3 * w;
			T.armR = -0.4 * w;
			return t < 6.3;
		},
	}),
};

export default niya;
