// Hush: no mouth, no brows; a keeper of a small light, with two eyes made of that light.
import * as THREE from 'three';
import { C } from '../color.ts';
import { clamp, ss, mix } from '../math.ts';
import { PI, sin, cos, abs, max, kf, env, phys, act } from './moves.js';

export const hush = {
	id: 'hush',
	mesh: 'hush',
	feel: { f: 1.05, z: 0.55 },
	headLag: 4,
	soft: 0.03,
	sss: 0.1,
	restGlow: 0.55,
	noSelfShadow: true,
	light: '#0aa2f0',
	dark: '#1a74dd',
	skin: () =>
		phys({
			color: '#fff',
			roughness: 0.3,
			envMapIntensity: 0.5,
			sheen: 0.3,
			sheenColor: '#9fdcff',
			clearcoat: 0.6,
			clearcoatRoughness: 0.25,
			side: THREE.DoubleSide,
		}),
	headSkin: () => {
		const m = new THREE.MeshBasicMaterial({ color: '#fff' });
		m.onBeforeCompile = (s) => {
			s.vertexShader = s.vertexShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vNn;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvNn=normalize(normalMatrix*normal);');
			s.fragmentShader = s.fragmentShader
				.replace('#include <common>', '#include <common>\nvarying vec3 vNn;')
				.replace(
					'#include <color_fragment>',
					'#include <color_fragment>\nfloat fz=clamp(normalize(vNn).z,0.,1.); diffuseColor.rgb*=mix(vec3(.45,.62,.92),vec3(1.08),pow(fz,.7));',
				);
		};
		return m;
	},
	color: '{ float q=distance(vWorldD,uHead); diffuseColor.rgb*=mix(1.,.16+1.05*exp(-q*.62),uAlive); }',
	emissive: `float dl=distance(vWorldD,uHead); vec3 lc=vec3(.62,.88,1.); float fac=.5+.5*max(0.,dot(N,normalize((viewMatrix*vec4(uHead-vWorldD,0.)).xyz))); totalEmissiveRadiance+=diffuseColor.rgb*lc*uGlow*(6.5*exp(-dl*1.05)*fac+.08)+lc*uGlow*1.1*exp(-dl*2.3)*fac+diffuseColor.rgb*lc*uGlow*.55*exp(-vTh*3.)*pow(1.-nv,1.5);
    { vec2 q=(vRest.xy-vec2(-1.0,2.04)-uEyeL.xy*.07)/1.22; float w=uWake*smoothstep(.1,.35,vRest.z); for(int i=0;i<2;i++){ vec2 e=q-vec2(i==0?-.19:.19,i==0?-.03:.03); e.y-=uEyeL.w*e.x*e.x*9.; float d=length(max(abs(e)-vec2(.0,.055*uEyeL.z),0.)); float s=(1.-smoothstep(.052,.075,d))*step(.02,uEyeL.z)+(1.-step(.02,uEyeL.z))*(1.-smoothstep(.012,.03,abs(e.y)))*(1.-smoothstep(.07,.1,abs(e.x))); totalEmissiveRadiance+=vec3(.80,.95,1.)*w*(1.9*s+.45*exp(-d*13.)*max(.25,uEyeL.z)); } }`,
	build(c) {
		c.core = c.ball.material;
		const cv = document.createElement('canvas');
		cv.width = cv.height = 128;
		const g = cv.getContext('2d'),
			r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		r.addColorStop(0, 'rgba(215,242,255,1)');
		r.addColorStop(0.2, 'rgba(120,205,255,.62)');
		r.addColorStop(0.5, 'rgba(50,140,255,.2)');
		r.addColorStop(1, 'rgba(33,150,243,0)');
		g.fillStyle = r;
		g.fillRect(0, 0, 128, 128);
		c.halo = new THREE.Sprite(
			new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }),
		);
		c.halo.raycast = () => {};
		c.head.add(c.halo);
		c.rimC = C('#2196f3');
		c.hotC = C('#e4f6ff');
	},
	pose(c, v) {
		const g = max(0, v.glow);
		c.core.color
			.copy(c.rimC)
			.lerp(c.hotC, c.asLogo ? 0 : Math.min(1, g * 1.2))
			.multiplyScalar(c.asLogo ? 1 : 1 + g * 1.6);
		c.halo.material.opacity = c.asLogo ? 0 : Math.min(0.8, g * 0.5);
		c.halo.scale.setScalar(1.1 + g * 1.9);
		if (c.lamp) c.lamp.intensity = c.asLogo ? 0 : g * 9;
		const f = c.face,
			up = clamp(f.up * (1 - c.blink));
		c.U.uEyeL.value.set(c.gaze.x, c.gaze.y, up < 0.12 ? 0 : up * (1 - 0.45 * f.lo), up < 0.3 ? (f.arc > 0 ? -1 : 0.7) : f.lo > 0.3 ? -0.8 : 0);
	},
	awake: { hs: 1.35, hy: 0.1 },
	idle(c, T, t) {
		const u = (t % 10) / 10,
			b = u < 0.4 ? ss(0, 0.4, u) : 1 - ss(0.4, 1, u),
			L = c.look;
		T.breath = b * 1.6 - 0.4;
		T.glow = 0.55 + 0.4 * b + 0.35 * L.near;
		T.armL = 0.04 * b;
		T.armR = -0.08 * b;
		T.hy = 0.07 * b;
		T.leanX = 0.02 * sin(t * 0.45) + L.x * 0.14 * L.near;
		T.leanZ = L.near * 0.06;
		T.twist = L.x * 0.12 * L.near;
	},
	purr(c, T, t) {
		T.glow = 1.2 + 0.2 * sin(t * 3);
	},
	moves: act({
		poke(c, T, t) {
			const k = 1 - ss(0.4, 1.8, t);
			c.f = 'surprised';
			T.glow = 0.75 - 0.6 * kf(t, 0, 0, 0.1, 1, 0.3, 0.2, 0.45, 0.9, 1.6, 0);
			T.armL = -0.12 * k;
			T.armR = 0.14 * k;
			T.hy = -0.12 * k;
			return t < 1.8;
		},
		happy(c, T, t) {
			const k = env(t, 0.8, 4.3, 0.8);
			c.f = 'joy';
			T.yaw = kf(t, 0.2, 0, 3.4, PI * 2, 9, PI * 2);
			if (t > 3.7) {
				if (!c.mem.y) {
					c.val.yaw -= PI * 2;
					c.mem.y = 1;
				}
				T.yaw = 0;
			}
			T.glow = 0.7 + 1.1 * k;
			T.armL = 0.24 * k;
			T.armR = -0.45 * k;
			T.hy = 0.34 * k;
			T.y = 0.2 * k;
			T.sq = 1 + 0.05 * k;
			T.twist = -0.3 * k * sin(t * 1.2);
			c.once('ring', 0.9, () => {
				c.ripple = 1;
			});
			return t < 4.4;
		},
		curious(c, T, t) {
			const k = env(t, 1, 4.5, 1);
			c.f = 'curious';
			T.leanZ = 0.34 * k;
			T.leanX = 0.16 * sin(t * 1.5) * k;
			T.armLf = 0.3 * k;
			T.hz = 0.2 * k;
			T.hy = -0.12 * k;
			T.glow = 0.6 + 0.5 * k;
			T.twist = 0.22 * sin(t * 1.5) * k;
			c.g = [sin(t * 1.5), -0.2];
			return t < 4.6;
		},
		sad(c, T, t) {
			const k = env(t, 1.2, 5, 1.1);
			c.f = 'sad';
			c.g = [0.2, -0.8];
			T.glow = 0.6 - 0.42 * k + 0.05 * sin(t * 17) * k;
			T.armL = -0.2 * k;
			T.armR = 0.25 * k;
			T.hy = -0.4 * k;
			T.leanZ = 0.1 * k;
			T.sq = 1 - 0.06 * k;
			return t < 5.1;
		},
		grumpy(c, T, t) {
			const k = env(t, 0.3, 3, 0.6);
			c.f = 'grumpy';
			T.glow = 0.55 + 0.5 * (sin(t * 38) > 0.2 ? 1 : 0) * k * (t < 1.3 ? 1 : 0);
			T.yaw = -0.5 * k;
			T.armL = -0.12 * k;
			T.hy = -0.05 * k;
			return t < 3.1;
		},
		silly(c, T, t) {
			const k = env(t, 0.4, 4, 0.5);
			c.f = 'silly';
			T.hx = (cos(t * 5) - 1) * 0.5 * k;
			T.hz = sin(t * 5) * 0.9 * k;
			T.hy = 0.15 * sin(t * 10) * k;
			T.glow = 0.8 + 0.3 * sin(t * 10) * k;
			T.leanX = 0.1 * sin(t * 5) * k;
			T.armL = 0.1 * sin(t * 5 + 1) * k;
			T.armR = -0.2 * sin(t * 5) * k;
			return t < 4.1;
		},
		sleepy(c, T, t) {
			const k = env(t, 2.2, 7.8, 1.2),
				b = sin(t * 1.1);
			c.f = t < 1.5 ? 'sleepy' : 'asleep';
			T.armL = -0.34 * k;
			T.armR = 0.34 * k;
			T.armLf = 0.3 * k;
			T.armRf = 0.3 * k;
			T.hx = -0.3 * k;
			T.hy = -0.84 * k;
			T.hz = 0.34 * k;
			T.glow = 0.75 - (0.55 - 0.07 * b) * k;
			T.sq = 1 - 0.09 * k;
			T.breath = b * k;
			return t < 8;
		},
		trick(c, T, t) {
			const b = t < 4 ? ss(0, 4, t) : t < 6 ? 1 : 1 - ss(6, 12, t);
			c.f = 'asleep';
			T.breath = 3.8 * b - 0.3;
			T.sq = 1 + 0.08 * b;
			T.armL = 0.22 * b;
			T.armR = -0.46 * b;
			T.hy = 0.34 * b;
			T.glow = 0.3 + 1.4 * b;
			T.y = 0.07 * b;
			T.leanX = 0;
			T.twist = 0;
			c.phase = t < 4 ? 'Breathe in' : t < 6 ? 'Hold' : t < 12 ? 'Let it go' : '';
			c.breathWave = b;
			return t < 12.3;
		},
	}),
};

export default hush;
