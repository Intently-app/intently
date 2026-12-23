// Hati: loyal, playful; the logo seen as an elephant from the side.
import * as THREE from 'three';
import { clamp, ss, mix } from '../math.ts';
import { PI, sin, abs, max, V3, env, hop, phys, eyeOn, swell, act } from './moves.js';

export const hati = {
	id: 'hati',
	mesh: 'hati',
	light: '#109ffa',
	dark: '#1c7eec',
	feel: { f: 2.2, z: 0.36 },
	headLag: 30,
	headF: 5,
	headZ: 0.8,
	soft: 0.03,
	sss: 0.25,
	skin: (e, lid) => phys({ color: '#fff', roughness: 0.66, sheen: 0.5, sheenRoughness: 0.6, sheenColor: '#cfeeff', clearcoat: 0.1, clearcoatRoughness: 0.6 }),
	bump: '{ vec3 q=vRest*vec3(5.,9.,5.); normal=bump(normal,q,.035); normal=bump(normal,vRest*21.,.010); }',
	color: `{ float s=smoothstep(.1,.7,fbm(vRest*3.2)); diffuseColor.rgb*=.93+.12*s; float tr=smoothstep(2.4,3.1,vRest.y)*(1.-smoothstep(.3,.5,vRest.x)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.52,.62),tr*.30);
    float f=99.; for(int i=0;i<3;i++){ float o=(float(i)-1.)*.17; f=min(f,min(length((vec3(vRest.x+.60+o*.6,vRest.y-.13,0.)+vec3(0.,0.,0.))/vec3(.075,.095,1.)),length(vec3(vRest.x-.52+o*.6,vRest.y-.12,0.)/vec3(.075,.095,1.)))); } diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.93,.86),(1.-smoothstep(.85,1.05,f))*smoothstep(.34,.5,abs(vRest.z))); }`,
	headColor:
		'{ vec3 d=normalize(vRest); float s=sin(atan(d.z,d.x)*3.); diffuseColor.rgb=mix(vec3(.02,.30,.86),vec3(.10,.55,.98),smoothstep(-.12,.12,s)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.98,1.),smoothstep(.93,.95,abs(d.y))); }',
	awake: { eye: 1.32, armL: 0.1 },
	faceAt: [-1.14, 2.3, 0.62, 1],
	paintBody: 'smoothstep(.12,.3,abs(vRest.z))',
	mouthAt: [-0.2, -0.6, 1],
	blushAt: [0.0, -0.4, 0.2],
	build(c, env3) {
		const st = { iris: 0.92, pupil: 0.6, color: '#a5561a', w: 0.9, h: 1.05, d: 0.6, brow: '#0b4fa0', browS: 0.8 };
		for (const s of [1, -1]) {
			const e = eyeOn(c, 0.165, { ...st, z: s }, -1.17, 2.33, s, 0.03, '#0fa6f2');
			e.flip = s;
		}
		const skin = hati.skin(),
			inn = phys({ color: '#dd8fb6', roughness: 0.7, sheen: 0.5, sheenColor: '#ffd9e0' });
		skin.color.set('#1b8ff0');
		c.ears = [];
		for (const s of [1, -1]) {
			const g = new THREE.Group(),
				mk = (k, dz) => {
					const geo = new THREE.SphereGeometry(1, 64, 40),
						P = geo.attributes.position;
					for (let i = 0; i < P.count; i++) {
						const X = P.getX(i),
							Y = P.getY(i),
							Z = P.getZ(i),
							top = ss(-0.9, 0.8, Y);
						let x = X * (0.27 + 0.17 * top) * k,
							y = Y * 0.52 * k;
						x -= 0.1 * k * ss(-0.1, 1, -Y);
						const e = x + 0.3;
						P.setXYZ(i, e * s, y - 0.1 - 0.1 * (1 - top), Z * 0.055 + 0.34 * e * e - 0.1 * e + 0.022 * sin(Y * 6 + 1) * e * 2 + dz);
					}
					geo.computeVertexNormals();
					return geo;
				};
			const a = new THREE.Mesh(mk(1.12, 0), skin),
				b = new THREE.Mesh(mk(0.8, 0.055), inn);
			a.castShadow = true;
			b.userData.quiet = 1;
			g.add(a, b);
			c.pin(g, -1.1, 1.8, s, 0.05);
			c.ears.push({ g, s });
		}
		const tuft = new THREE.Group(),
			hm = phys({ color: '#0a4a9e', roughness: 0.8 });
		for (let i = 0; i < 9; i++) {
			const h = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.26, 6), hm);
			h.position.y = 0.1;
			const k = new THREE.Group();
			k.rotation.set(((i % 3) - 1) * 0.4, 0, (Math.floor(i / 3) - 1) * 0.4);
			k.add(h);
			tuft.add(k);
		}
		c.tuft = tuft;
		c.root.add(tuft);
	},
	pose(c, v) {
		swell(c, v);
		c.ears.forEach(({ g, s }) => {
			g.scale.setScalar(mix(0.7, 1.12, clamp(v.wake)));
			g.rotation.y = -s * (0.18 + v.ear * 0.95 - c.vel.sq * 0.05);
			g.rotation.z = -s * 0.06 * v.ear;
		});
		const p = c.tip(true),
			q = c.deform(V3(1.12, 2.2, 0));
		c.tuft.position.copy(p).lerp(q, 0.35);
		const k = clamp(v.wake, 0, 1);
		c.tuft.scale.setScalar(max(0.001, k));
		c.tuft.visible = k > 0.03;
		c.tuft.rotation.z = Math.atan2(-(p.x - q.x), p.y - q.y) - c.vel.armR * 0.1;
	},
	idle(c, T, t) {
		const L = c.look,
			b = sin(t * 1.7),
			u = (t * 0.16) % 1;
		T.breath = b;
		T.sq = 1 + 0.01 * b;
		T.ear = 0.1 * T.wake + (u > 0.8 ? 0.5 * abs(sin((u - 0.8) * 5 * PI * 2)) : 0);
		T.armR = 0.14 * sin(t * 2.6) * (0.3 + T.wake);
		T.armRf = 0.16 * sin(t * 1.9) * T.wake;
		T.armL = 0.03 * sin(t * 0.9) - L.near * L.y * 0.14;
		T.armLf = L.near * L.x * 0.3;
		T.hy = 0.05 * sin(t * 1.7 + 0.5);
	},
	purr(c, T, t) {
		T.ear = 0.5 + 0.4 * sin(t * 3);
		T.armL = 0.25;
		T.armR = 0.4 * sin(t * 9);
	},
	moves: act({
		poke(c, T, t) {
			const k = 1 - ss(0.3, 1.1, t);
			T.ear = 1.2 * k;
			T.armR = 0.5 * sin(t * 18) * k;
			T.armL = 0.2 * k;
			c.f = t < 0.4 ? 'surprised' : 'happy';
			T.hy = hop(t, 0.05, 0.5, 0.35);
			return t < 1.2;
		},
		happy(c, T, t) {
			const k = env(t, 0.25, 2.2, 0.3),
				p = t * 11,
				tr = env(t - 2.05, 0.25, 1.3, 0.4);
			c.f = 'joy';
			T.up0 = T.up3 = max(0, sin(p)) * 0.32 * k;
			T.up1 = T.up2 = max(0, -sin(p)) * 0.32 * k;
			T.y = abs(sin(p)) * 0.12 * k;
			T.sq = 1 + 0.05 * sin(p * 2) * k + 0.07 * tr;
			T.leanX = 0.06 * sin(p) * k - 0.08 * tr;
			T.ear = 1.1 * k * (0.6 + 0.4 * sin(p)) + 1.2 * tr;
			T.armR = 0.45 * sin(p * 1.2) * k;
			T.armL = 0.1 * k + 0.36 * tr + 0.04 * sin(t * 40) * tr;
			T.strL = 0.16 * tr;
			T.hy = 0.14 * k * abs(sin(p)) + 0.7 * tr;
			for (let i = 0; i < 6; i++)
				c.once('h' + i, 0.3 + i * 0.285, () => {
					c.ripple = 0.5;
				});
			c.once('toot', 2.25, () => {
				c.toot = 1;
			});
			return t < 3.5;
		},
		curious(c, T, t) {
			const k = env(t, 0.7, 3.8, 0.7);
			c.f = 'curious';
			T.yaw = 0.75 * k;
			T.armL = (0.42 + 0.09 * sin(t * 9) * ss(0.8, 1.2, t)) * k;
			T.strL = 0.14 * k;
			T.ear = 1.1 * k;
			T.leanX = -0.07 * k;
			T.hy = 0.3 * k;
			T.armR = 0.3 * sin(t * 4) * k;
			T.eye = 1.1;
			return t < 3.9;
		},
		sad(c, T, t) {
			const k = env(t, 0.9, 4.4, 0.8),
				b = sin(t * 2.2);
			c.f = 'sad';
			c.g = [0, -0.6];
			T.armL = -0.62 * k;
			T.ear = -0.18 * k;
			T.sq = 1 - 0.07 * k + 0.02 * b * k;
			T.armR = 0.45 * k;
			T.hy = -1.05 * k;
			T.hx = -0.15 * k;
			T.hz = 0.55 * k;
			T.leanZ = 0.03 * k;
			T.breath = b;
			T.eye = 1.12;
			return t < 4.5;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.5, 6.8, 0.7),
				b = sin(t * 1.4);
			c.f = t < 0.9 ? 'sleepy' : t < 6.2 ? 'asleep' : 'surprised';
			T.sq = 1 - (0.22 - 0.025 * b) * k;
			T.sw0 = T.sw2 = -0.14 * k;
			T.sw1 = T.sw3 = 0.14 * k;
			T.armL = (-0.6 + 0.03 * b) * k;
			T.curl = -0.2 * k;
			T.hx = -0.02 * k;
			T.hy = -1.05 * k;
			T.hz = 0.6 * k;
			T.ear = -0.1 * k;
			T.breath = 1.6 * b * k;
			c.fx.sleep = k;
			return t < 7;
		},
		trick(c, T, t) {
			// dips its trunk, fills up, and gives itself a shower
			const dip = env(t, 0.7, 2, 0.5),
				up = env(t - 1.8, 0.35, 3.1, 0.5),
				sh = env(t - 4.9, 0.1, 1.1, 0.5);
			T.armL = -1.15 * dip + 0.34 * up;
			T.curl = -0.5 * dip + 0.62 * up;
			T.strL = 0.34 * dip + 0.14 * up;
			T.leanX = -0.08 * dip + 0.03 * up;
			T.sq = 1 - 0.1 * dip + 0.05 * up;
			T.bulge = 0.9 * env(t - 0.8, 0.3, 1.2, 0.3);
			c.bulgeC.set(-0.75 - 0.3 * ss(1, 1.9, t), 2.7 - 0.5 * ss(1, 1.9, t), 0);
			c.fx.spray = up > 0.75 ? 1 : 0;
			c.fx.suck = dip > 0.8 ? 1 : 0;
			T.ear = 0.4 * dip + 0.9 * up * (0.7 + 0.3 * sin(t * 9)) + 0.8 * sin(t * 30) * sh;
			T.leanX += 0.09 * sin(t * 34) * sh;
			T.twist = 0.3 * sin(t * 30) * sh;
			T.armR = 0.4 * sin(t * 12) * (up + sh);
			T.hy = 0.5 * up + 0.25 * dip;
			T.hx = 0.55 * dip + 0.5 * up;
			T.up0 = 0.24 * max(0, sin(t * 10)) * up;
			T.up1 = 0.24 * max(0, -sin(t * 10)) * up;
			c.f = t < 1.9 ? 'curious' : t < 5 ? 'joy' : 'happy';
			c.g = [0, t < 1.9 ? -0.8 : 0.5];
			c.once('r1', 0.7, () => {
				c.ripple = 1;
			});
			c.once('sh', 5, () => {
				c.fx.shake = 1;
				c.shake = 1;
			});
			return t < 6.1;
		},
	}),
};

export default hati;
