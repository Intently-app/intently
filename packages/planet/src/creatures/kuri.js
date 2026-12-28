// Kuri: patient; a seed that carries its face up as it grows.
import * as THREE from 'three';
import { C } from '../color.ts';
import { clamp, ss, mix } from '../math.ts';
import { HEAD, HR } from './body.js';
import { Eye, FACE_GLSL } from './face.js';
import { PI, sin, cos, abs, max, V3, kf, env, phys, act } from './moves.js';

const PATH = [
		[-0.52, 0.2],
		[-0.86, 0.62],
		[-1.06, 1.2],
		[-1.08, 1.8],
		[-0.92, 2.3],
		[-0.62, 2.68],
		[-0.2, 2.96],
		[0.12, 3.1],
	],
	RP = [
		[0.5, 0.2],
		[0.86, 0.55],
		[1.1, 1.1],
		[1.2, 1.6],
		[1.25, 2.0],
		[1.05, 2.4],
	];
const along = (P, u) => {
	const L = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])),
		S = L.reduce((a, b) => a + b);
	let d = clamp(u) * S;
	for (let i = 0; i < L.length; i++) {
		if (d <= L[i] || i === L.length - 1) {
			const k = clamp(d / L[i]);
			return [mix(P[i][0], P[i + 1][0], k), mix(P[i][1], P[i + 1][1], k), Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0])];
		}
		d -= L[i];
	}
};
const leafGeo = () => {
	const g = new THREE.SphereGeometry(1, 24, 16),
		P = g.attributes.position;
	for (let i = 0; i < P.count; i++) {
		const y = (P.getY(i) + 1) / 2,
			w = sin(PI * y ** 0.8) * (1 - 0.25 * y);
		P.setXYZ(
			i,
			(P.getX(i) * 0.19 * w) / max(0.2, Math.sqrt(1 - (2 * y - 1) ** 2) || 1),
			y * 0.62,
			P.getZ(i) * 0.03 + 0.24 * y * y - 0.5 * P.getX(i) ** 2 * 0.05,
		);
	}
	g.computeVertexNormals();
	return g;
};
export const kuri = {
	id: 'kuri',
	liquid: 1,
	grow: 1,
	feel: { f: 1.9, z: 0.38 },
	gF: 0.6,
	gloss: 0.42,
	wet: 0.8,
	light: '#10aef4',
	dark: '#1c86ea',
	headLag: 9,
	faces: 0.9,
	box: [
		[-1.75, -0.1, -1.15],
		[1.75, 3.35, 1.15],
	],
	skin: () => phys({ color: '#fff', roughness: 0.5, sheen: 0.6, sheenColor: '#bfe8ff', clearcoat: 0.2, clearcoatRoughness: 0.4 }),
	tint: 'base=mix(base,vec3(.35,.80,.42),(1.-smoothstep(.55,1.,uG))*.85*smoothstep(-.75,-.02,texture2D(uGeo,((p.xy-vec2(-1.85,-.25))/3.7*127.+.5)/128.).r-uG)); base*=.95+.10*fbm(p*vec3(9.,3.,9.));',
	headEyes: { r: 0.36, yaw: 0.44, pitch: -0.03, out: 0.84, flat: 0.08, iris: 0.88, pupil: 0.64, color: '#3f7d2e', w: 0.88, h: 1.04, d: 0.62, brow: '#0b57a8' },
	build(c) {
		c.hasHead = true;
		c.seedU = null;
		const hs = new SeedHead(c);
		c.seed = hs;
		c.head.add(hs.g);
		c.eyes = hs.eyes;
		const lm = phys({
				color: '#58c46a',
				roughness: 0.5,
				sheen: 0.4,
				sheenColor: '#e5ffd0',
				side: THREE.DoubleSide,
				emissive: C('#2f8f3e'),
				emissiveIntensity: 0.12,
			}),
			lg = leafGeo();
		c.leaves = [];
		for (let i = 0; i < 6; i++) {
			const g = new THREE.Group(),
				m = new THREE.Mesh(lg, lm);
			m.castShadow = true;
			g.add(m);
			c.root.add(g);
			c.leaves.push(g);
		}
		const pg = new THREE.SphereGeometry(1, 28, 20),
			PP = pg.attributes.position;
		for (let i = 0; i < PP.count; i++) {
			const y = (PP.getY(i) + 1) / 2,
				w = 0.165 * (0.4 + 0.95 * y) * (1 - 0.08 * cos(PP.getX(i) * 9) * y);
			PP.setXYZ(i, PP.getX(i) * w * 1.5, y * 0.56, PP.getZ(i) * 0.02 + 0.16 * y * y - PP.getX(i) ** 2 * 0.05);
		}
		pg.computeVertexNormals();
		const pm = phys({ color: '#ffb0c9', roughness: 0.55, sheen: 0.6, sheenColor: '#ffe3ec', side: THREE.DoubleSide });
		c.petals = new THREE.Group();
		for (let i = 0; i < 9; i++) {
			const k = new THREE.Group(),
				m = new THREE.Mesh(pg, pm);
			m.castShadow = true;
			k.rotation.z = (i / 9) * PI * 2;
			k.add(m);
			k.leaf = m;
			c.petals.add(k);
		}
		c.petals.position.z = -0.12;
		c.head.add(c.petals);
		c.grown = 1;
	},
	pose(c, v, dt) {
		const g = clamp(v.g),
			u = clamp((g * 1.06 * 3.47 - 0.1) / 3.9),
			p = along(PATH, u),
			lift = ss(0.9, 1, g),
			hs = v.hs * mix(1.75, 1, ss(0.1, 0.95, g));
		const st = ss(0.05, 0.3, g),
			gx = mix(-0.1, p[0] + cos(p[2]) * 0.06, st),
			gy = mix(HR * hs * 0.9, p[1] - 0.2 - 0.3 * (1 - ss(0.26, 0.5, g)) + HR * hs * 0.84, st),
			goal = V3(mix(gx, HEAD.x, lift) + v.hx, mix(gy, HEAD.y, lift) + v.hy, v.hz + (1 - st) * 0.5);
		const q = v.sq;
		goal.set(goal.x / Math.sqrt(q) + v.leanX * goal.y * 0.5, goal.y * q, goal.z + v.leanZ * goal.y * 0.5);
		c.setHead(goal, dt);
		c.head.scale.multiplyScalar(hs / v.hs);
		c.leaves.forEach((l, i) => {
			const right = i % 2,
				lvl = i >> 1,
				at = [0.3, 0.58, 0.9][lvl],
				P = right ? RP : PATH,
				w = along(P, Math.min(u * (right ? 1.12 : 1), 1) - 0.03 - lvl * 0.0),
				born = lvl === 0 ? ss(0.03, 0.16, g) : lvl === 1 ? ss(0.12, 0.3, g) : ss(0.3, 0.55, g),
				gone = 1 - ss(0.86, 0.99, g),
				s = born * gone * (c.asLogo ? 0 : 1);
			const back = along(P, max(0, Math.min(u, 1) - [0.04, 0.16, 0.3][lvl] * u));
			l.position.set(back[0] + (right ? 0.02 : 0), back[1] * q, 0.05);
			l.rotation.set(0.2, 0, back[2] - PI / 2 + (lvl % 2 ? 1 : -1) * (1.05 + 0.1 * sin(c.t * 1.8 + i)) - v.leanX * 0.5 + (right ? 1 : 0.35) * (c.fx.wave ?? 0) * (0.25 + 0.55 * sin(c.t * 9.5)));
			l.scale.setScalar(max(0.001, s * [0.9, 1.05, 0.9][lvl]));
			l.visible = s > 0.01;
		});
		const o = (c.bloom = mix(c.bloom ?? 0, c.bud ? 0 : (c.fx.bloom ?? 0), dt ? 1 - Math.exp(-5 * dt) : 1));
		c.petals.visible = o > 0.02;
		c.petals.children.forEach((k, i) => {
			k.leaf.scale.set(o, o, 1);
			k.leaf.position.y = 0.14;
			k.leaf.rotation.x = -(1 - o) * 1.2 + 0.1 * sin(c.t * 2 + i);
		});
		c.seed.set(c);
	},
	awake: { hs: 1.95, hy: 0.28, hz: 0.1 },
	idle(c, T, t) {
		T.g = c.grown;
		T.breath = sin(t * 1.3);
		T.leanX = 0.03 * sin(t * 0.8) + c.look.x * 0.12 * c.look.near;
		T.leanZ = 0.02 * sin(t * 0.6);
		T.hroll = 0.06 * sin(t * 0.9) - c.look.near * c.look.x * 0.14;
		T.hy = 0.02 * sin(t * 1.3);
		T.hyaw = c.look.near * c.look.x * 0.4;
		T.sq = 1 + 0.008 * sin(t * 1.3);
		if (c.grown < 0.06 && !c.look.near) c.f = 'asleep';
	},
	purr(c, T, t) {
		c.fx.bloom = 1;
		T.hroll = 0.22 * sin(t * 2);
	},
	moves: act({
		/** No arms yet: the leaves do it. */
		wave(c, T, t) {
			const k = env(t, 0.4, 3.1, 0.45);
			c.f = t < 2.6 ? 'joy' : 'happy';
			c.fx.wave = k;
			T.leanX = 0.1 * sin(t * 9.5) * k;
			T.hroll = 0.2 * sin(t * 4.7) * k;
			T.sq = 1 + 0.05 * sin(t * 9.5) * k;
			T.hy = 0.08 * k;
			return t < 3.2;
		},
		happy(c, T, t) {
			const k = env(t, 0.5, 4, 0.7);
			c.f = 'joy';
			c.fx.bloom = t < 3.5 ? 1 : 0;
			T.hroll = 0.5 * sin(t * 3.2) * k;
			T.leanX = 0.16 * sin(t * 3.2) * k;
			T.sq = 1 + 0.05 * sin(t * 6.4) * k;
			T.hy = 0.12 * k + 0.06 * abs(sin(t * 3.2)) * k;
			return t < 4.1;
		},
		curious(c, T, t) {
			const k = env(t, 0.8, 3.8, 0.8);
			c.f = 'curious';
			T.leanZ = 0.28 * k;
			T.leanX = 0.2 * sin(t * 1.6) * k;
			T.hy = -0.2 * k;
			T.hz = 0.7 * k;
			T.hroll = 0.35 * sin(t * 1.6) * k;
			return t < 3.9;
		},
		sad(c, T, t) {
			const k = env(t, 1, 4.6, 0.8);
			c.f = 'sad';
			c.g = [0, -0.6];
			T.leanZ = 0.12 * k;
			T.leanX = 0.1 * k;
			T.hy = -0.55 * k;
			T.hz = 0.55 * k;
			T.hpitch = 0.3 * k;
			T.sq = 1 - 0.08 * k;
			return t < 4.7;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.6, 6.8, 0.8),
				b = sin(t * 1.5);
			c.f = t < 1 ? 'sleepy' : t < 6.1 ? 'asleep' : 'neutral';
			T.hx = -0.1 * k;
			T.hy = -0.62 * k + 0.03 * b * k;
			T.hz = 0.5 * k;
			T.hroll = 0.5 * k;
			T.leanX = 0.05 * k;
			T.sq = 1 - 0.05 * k + 0.012 * b * k;
			c.fx.sleep = k;
			return t < 6.9;
		},
		trick(c, T, t) {
			// back to a seed, a sip of water, and up again
			const G = kf(t, 0, (c.mem.from ??= c.val.g), 0.9, 0, 3.4, 0, 9.2, 1);
			T.g = G;
			c.val.g = mix(c.val.g, G, 0.25);
			c.vel.g = 0;
			c.grown = 1;
			c.fx.water = env(t - 1, 0.35, 2.2, 0.35);
			c.f = t < 1.3 ? 'asleep' : t < 1.9 ? 'surprised' : t < 3.2 ? 'joy' : t < 8.6 ? (t % 2 < 1.2 ? 'curious' : 'happy') : 'joy';
			c.g = t < 3.2 ? [0.6, 0.8] : t < 8.6 ? [0.3 * sin(t), 0.7] : [0, 0];
			T.hroll = 0.14 * sin(t * 2.2) * env(t - 3, 0.5, 6);
			T.sq = 1 + 0.05 * sin(t * 24) * env(t - 2.7, 0.2, 0.9, 0.3);
			T.leanX = 0.06 * sin(t * 1.7);
			if (t > 9) c.fx.bloom = t < 11 ? 1 : 0;
			return t < 11.6;
		},
	}),
};
/** Kuri's face lives on a small solid sphere; everything else about it is traced. */
class SeedHead {
	constructor(c) {
		this.g = new THREE.Group();
		const U = (this.U = c.U),
			m = kuri.skin();
		m.color.set('#2196f3');
		m.onBeforeCompile = (s) => {
			Object.assign(s.uniforms, U);
			s.vertexShader = s.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vR;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
			s.fragmentShader = s.fragmentShader
				.replace('#include <common>', `#include <common>\nvarying vec3 vR;\n${FACE_GLSL}`)
				.replace(
					'#include <color_fragment>',
					'#include <color_fragment>\n{ vec3 d=normalize(vR); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.15,d.y); diffuseColor.rgb=paintFace(diffuseColor.rgb,d.xy*2./(1.+max(d.z,0.)),smoothstep(.02,.2,d.z)); }',
				);
		};
		m.customProgramCacheKey = () => 'seed';
		U.uMouthAt.value.set(0, -0.44, 1, 0);
		U.uBlushAt.value.set(0.68, -0.34, 0.2, 0.4);
		const b = new THREE.Mesh(new THREE.SphereGeometry(HR, 64, 48), m);
		b.castShadow = b.receiveShadow = true;
		this.g.add(b);
		const E = kuri.headEyes,
			lid = kuri.skin();
		lid.color.set('#2196f3');
		this.eyes = [-1, 1].map((s) => {
			const e = new Eye(E.r * HR, E, lid, s),
				g = new THREE.Group();
			g.rotation.set(-E.pitch, s * E.yaw, 0, 'YXZ');
			e.g.position.z = HR * E.out;
			g.add(e.g);
			this.g.add(g);
			return e;
		});
	}
	set(c) {
		c.setFace(this.U, 1);
	}
}

export default kuri;
