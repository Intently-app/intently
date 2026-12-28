// Gulp: goofball; the arch is its mouth.
import * as THREE from 'three';
import { clamp, ss, mix } from '../math.ts';
import { HEAD } from './body.js';
import { PI, sin, cos, abs, max, V3, kf, env, hop, phys, eyeOn, swell, act, exp2 } from './moves.js';

export const gulp = {
	id: 'gulp',
	mesh: 'gulp',
	feel: { f: 2.5, z: 0.12 },
	headLag: 26,
	headF: 5,
	headZ: 0.7,
	soft: 0.16,
	sss: 1.1,
	sssC: '#5fe0ff',
	noSelfShadow: true,
	tickled: 'giggle',
	light: '#12b4ff',
	dark: '#1587f5',
	skin: (e, lid) => phys({ color: '#fff', roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.1 }),
	color:
		'float bb=0.; for(int i=0;i<3;i++){ vec3 q=vRest*(4.+float(i)*2.3)+vec3(float(i)*3.,uTime*.10*float(i+1),0.); vec2 s=strand(q); bb+=smoothstep(.17,.12,s.x)*step(.72,s.y)*(1.-smoothstep(.06,.13,s.x)*.75); } diffuseColor.rgb+=vec3(.10,.20,.24)*bb;',
	emissive:
		'totalEmissiveRadiance+=vec3(.10,.55,.95)*(exp(-vTh*2.2)*.34+pow(1.-nv,3.)*.22); { vec3 rr=refract(-V,N,.8); totalEmissiveRadiance+=vec3(.55,.9,1.)*pow(max(dot(rr,normalize(vec3(.35,-.55,-.75))),0.),14.)*.38; }',
	headColor: 'diffuseColor.rgb=mix(vec3(.01,.16,.62),vec3(.05,.45,.95),smoothstep(-.8,.9,normalize(vRest).y));',
	awake: { eye: 1.4 },
	faceMap: { joy: 'grin', happy: 'grin' },
	blushAt: [0.95, -0.35, 0.16],
	faceAt: [0, 2, 1, 1],
	paintBody: 'smoothstep(.0,.2,vRest.z)',
	mouthAt: [0, 9, 1],
	build(c) {
		const st = { iris: 0.52, pupil: 0.88, color: '#10204a', d: 0.9, up: 0.82, browS: 0.95, brow: '#0b4fb0' };
		eyeOn(c, 0.27, st, -0.98, 2.0, -1, 0.1, '#22a7f6');
		eyeOn(c, 0.235, st, 0.93, 1.66, 1, 0.08, '#22a7f6');
		const g = new THREE.SphereGeometry(1, 40, 24),
			P = g.attributes.position;
		for (let i = 0; i < P.count; i++) {
			const y = P.getY(i),
				z = P.getZ(i),
				x = P.getX(i);
			P.setXYZ(i, x * 0.3 * (1 - 0.15 * y), y * 0.5 - 0.42, z * 0.1 + 0.05 * exp2(x * 3) * (z > 0 ? -1 : 0) + 0.2 * (y - 1) ** 2 * 0.35);
		}
		g.computeVertexNormals();
		c.tongue = new THREE.Group();
		const m = new THREE.Mesh(g, phys({ color: '#ff5f7e', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 }));
		m.castShadow = true;
		c.tongue.add(m);
		c.root.add(c.tongue);
	},
	pose(c, v, dt) {
		swell(c, v);
		c.eyes.forEach((e, i) => {
			e.g.position.z = max(0, v.eye - 1) * (i ? 0.22 : 0.42);
		});
		const p = c.deform(V3(-0.06, 1.78, 0.22));
		c.tongue.position.copy(p);
		c.tongue.rotation.set(-0.35 - c.vel.sq * 0.03, 0, -v.leanX * 1.5 + 0.12 * sin(c.t * 7) * v.wob * 8);
		const s = clamp(v.tongue, 0.001, 1.4);
		c.tongue.scale.set(0.4 + 0.6 * s, s, 0.4 + 0.6 * s);
		c.tongue.visible = s > 0.03;
	},
	idle(c, T, t) {
		T.sq = 1 + 0.02 * sin(t * 3.1);
		T.wob = 0.014;
		T.leanX = 0.03 * sin(t * 1.55) + c.look.x * 0.16 * c.look.near;
		T.jaw = 0.02 * sin(t * 3.1);
		T.hy = 0.05 * abs(sin(t * 3.1));
		T.armL = 0.04 * sin(t * 3.1 + 1);
		T.armR = -0.07 * sin(t * 3.1 + 0.4);
		T.sw0 = T.sw2 = -0.06 * T.wake;
		T.sw1 = T.sw3 = 0.06 * T.wake;
		T.tongue = c.mood.joy > 0.3 && T.wake ? 0.6 : 0;
		// After a hard run: down on its belly, legs out, catching its breath.
		const r = c.rest ?? 0;
		if (r > 0.01) {
			const b = sin(t * 3.4);
			T.sq = mix(T.sq, 0.66 + 0.035 * b, r);
			T.sw0 = T.sw2 = mix(T.sw0, -0.26, r);
			T.sw1 = T.sw3 = mix(T.sw1, 0.26, r);
			T.armL -= 0.28 * r;
			T.armR += 0.26 * r;
			T.hy = mix(T.hy, -0.2 + 0.05 * b, r);
			T.breath = 0.9 * b * r;
			T.tongue = max(T.tongue, 0.95 * r);
			T.jaw = 0.05 * r * (1 + b);
		}
	},
	purr(c, T, t) {
		T.tongue = 0.9;
		T.sw0 = T.sw2 = -0.12;
		T.sw1 = T.sw3 = 0.12;
		T.wob = 0.05;
	},
	moves: act({
		poke(c, T, t) {
			const k = 1 - ss(0.2, 1.1, t);
			T.wob = 0.13 * k;
			c.f = t < 0.4 ? 'surprised' : 'joy';
			c.g = [sin(t * 26) * k, cos(t * 26) * k];
			T.jaw = 0.12 * k;
			T.eye = 1 + 0.2 * k;
			return t < 1.2;
		},
		happy(c, T, t) {
			const n = [0.25, 0.95, 1.6],
				h = [0.8, 1.15, 0.5];
			T.y = n.reduce((s, a, i) => s + hop(t, a, 0.55, h[i]), 0);
			n.forEach((a, i) => {
				c.once('l' + i, a + 0.55, () => {
					c.thud = h[i];
					c.kick({ sq: -8 * h[i], leanX: (i % 2 ? 1 : -1) * 1.3 });
				});
				c.once('u' + i, a, () => c.kick({ sq: 5 }));
			});
			const up = T.y > 0.05 ? 1 : 0;
			T.sq = kf(t, 0, 1, 0.22, 0.64, 0.34, 1.12, 2.2, 1);
			T.yaw = kf(t, 0.95, 0, 1.5, PI * 2, 9, PI * 2);
			if (t > 1.6) {
				if (!c.mem.y) c.val.yaw -= PI * 2;
				c.mem.y = 1;
				T.yaw = 0;
			}
			T.sw0 = T.sw2 = -0.3 * up;
			T.sw1 = T.sw3 = 0.3 * up;
			T.armL = 0.45 * up;
			T.armR = -0.65 * up;
			T.wob = 0.05;
			c.f = 'joy';
			T.hy = T.y * 0.35;
			T.jaw = 0.16;
			T.tongue = 1;
			return t < 2.9;
		},
		curious(c, T, t) {
			const k = env(t, 0.5, 3.2, 0.4);
			c.f = 'curious';
			T.yaw = -(c.viewYaw ?? 0) * k;
			T.leanZ = 0.5 * k;
			T.z = 1.4 * k;
			T.pitch = 0.16 * k;
			T.sq = 1 + 0.08 * k;
			T.eye = 1 + 0.35 * k;
			c.g = [0.6 * sin(t * 5) * env(t - 1, 0.2, 1.4), 0];
			T.jaw = 0.05 + 0.05 * sin(t * 12) * k;
			return t < 3.3;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.4, 6.3, 0.25),
				b = max(0, sin(t * 1.9));
			c.f = t < 1 ? 'sleepy' : t < 6.1 ? 'asleep' : 'surprised';
			T.sq = 1 - (0.4 - 0.08 * b) * k;
			T.sw0 = T.sw2 = (-0.2 + 0.16 * b) * k;
			T.sw1 = T.sw3 = (0.2 - 0.16 * b) * k;
			T.armL = -0.32 * k;
			T.armR = 0.3 * k;
			T.hy = -0.35 * k + 0.22 * b * k;
			T.wob = 0.008;
			T.tongue = 0.7 * k;
			T.jaw = 0.1 * b * k;
			c.fx.sleep = k;
			c.once('wake', 6.1, () => c.kick({ sq: 10 }));
			return t < 6.9;
		},
		trick(c, T, t) {
			// swallows its own dot, then hiccups it back up
			c.g = [kf(t, 0, 0.3, 0.3, 0.5, 0.8, 0, 2.7, 0), kf(t, 0, 0.9, 0.35, 0.9, 0.75, -0.9, 1.1, -0.4, 2.1, 0.4, 2.6, 0.9, 3.4, 0)];
			const m = kf(t, 0.1, 0, 0.5, 1, 0.95, 1, 1.08, -1.4, 1.35, -0.9, 1.9, -0.5, 2.6, 0);
			T.sw0 = T.sw2 = -0.22 * m;
			T.sw1 = T.sw3 = 0.22 * m;
			T.jaw = 0.3 * max(0, m);
			T.tongue = kf(t, 0.2, 0, 0.5, 1.3, 0.9, 1.3, 1.05, 0);
			T.sq = kf(t, 0, 1, 0.5, 1.12, 0.95, 1.1, 1.12, 0.72, 1.4, 1.02, 2.2, 1, 2.45, 0.7, 2.6, 1.24, 2.9, 1);
			T.leanZ = kf(t, 0.1, 0, 0.5, -0.1, 1, 0.1, 1.4, 0);
			const u = ss(0.55, 1.02, t);
			if (t < 2.55) {
				T.hx = -HEAD.x * u;
				T.hy = 0.45 * sin(u * PI) - 2.35 * u;
				T.hz = 2 * sin(u * PI) + 0.15 * u;
				T.hs = t < 1.04 ? 1 : 0.01;
			} else {
				T.hy = hop(t, 2.55, 0.55, 1);
				T.hs = 1;
				c.once('pop', 2.55, () => {
					c.headPos.set(0.2, 2.2, 0);
					c.val.hx = -0.3;
					c.val.hy = -0.9;
					c.val.hz = 0;
					c.kick({ sq: 6 });
					c.thud = 0.7;
				});
			}
			const b = ss(1.1, 2.5, t);
			T.bulge = t > 1.1 && t < 2.55 ? 2.1 * sin(Math.min(1, b * 1.02) * PI) ** 0.5 : 0;
			c.bulgeC.set(mix(-0.9, 0.15, b), mix(1, 1.95, sin((b * PI) / 2)), 0.15);
			T.wob = t > 1.1 ? 0.05 : 0.01;
			c.f = t < 0.5 ? 'curious' : t < 1.05 ? 'surprised' : t < 1.45 ? 'joy' : t < 2.55 ? 'dizzy' : t < 2.9 ? 'surprised' : 'silly';
			if (t > 2.9) T.tongue = 1;
			return t < 4.2;
		},
	}),
};

export default gulp;
