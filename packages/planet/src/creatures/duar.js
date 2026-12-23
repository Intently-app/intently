// Duar: old and kind; a doorway that walks.
import { ss, mix } from '../math.ts';
import { PI, sin, max, env, hop, phys, eyeOn, swell, act } from './moves.js';

export const duar = {
	id: 'duar',
	mesh: 'duar',
	feel: { f: 1.35, z: 0.5 },
	headLag: 5,
	soft: 0.02,
	sss: 0.1,
	light: '#1aa3ea',
	dark: '#2a7fd6',
	skin: (e, lid) => phys({ color: '#fff', roughness: 0.86, sheen: 0.2, sheenColor: '#dff3ff' }),
	rough: 'roughnessFactor=mix(.95,.6,fbm(vRest*6.));',
	bump: 'normal=bump(normal,vRest*6.,.075); normal=bump(normal,vRest*19.,.022);',
	color: `{ float a=fbm(vRest*2.6), b=fbm(vRest*11.+4.); diffuseColor.rgb*=.84+.28*a; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.82,.94),smoothstep(.64,.76,b)*.12); float up=smoothstep(.25,.8,dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz)); vec3 mo=mix(vec3(.16,.36,.12),vec3(.45,.62,.20),fbm(vRest*24.)); float m=up*smoothstep(1.75,2.3,vRest.y+fbm(vRest*5.)*.9-.3)*smoothstep(.40,.56,fbm(vRest*4.5+9.)); diffuseColor.rgb=mix(diffuseColor.rgb,mo,m*.85*uWake); diffuseColor.rgb*=1.-.42*(1.-smoothstep(.5,.9,vAo)); }`,
	headColor: '{ float a=fbm(vRest*14.); diffuseColor.rgb=mix(vec3(.05,.34,.80),vec3(.16,.56,.96),a); }',
	awake: { eye: 1.75 },
	faceAt: [-0.05, 1.9, 1, 1],
	blushAt: [0.62, -0.06, 0.1],
	paintBody: 'smoothstep(.05,.2,vRest.z)',
	mouthAt: [0, 9, 1],
	build(c) {
		const st = { iris: 0.78, pupil: 0.58, color: '#b8862a', w: 1, h: 1, d: 0.85, brow: '#2c5f38', browS: 1.15 };
		eyeOn(c, 0.165, st, -0.32, 1.91, -1, 0.13, '#2a8fdf');
		eyeOn(c, 0.165, st, 0.24, 1.85, 1, 0.13, '#2a8fdf');
	},
	pose(c, v) {
		swell(c, v);
		c.eyes.forEach((e) => {
			const k = ss(0.02, 0.5, v.wake);
			e.g.position.y = (v.eye - 1) * 0.2;
			e.g.position.z = (v.eye - 1) * 0.1;
			e.g.scale.multiplyScalar(max(0.001, k));
			e.g.visible = !c.asLogo && k > 0.02;
		});
	},
	idle(c, T, t) {
		const b = sin(t * 0.9);
		T.breath = b;
		T.jaw = 0.02 * b;
		T.leanX = c.look.x * 0.06 * c.look.near;
		T.hy = 0.07 * sin(t * 0.7);
		T.hroll = ((t * 0.1) % (PI * 2)) * 0;
		T.armL = 0.02 * b;
		T.armR = -0.03 * b;
	},
	purr(c, T, t) {
		T.leanX += 0.05 * sin(t * 2);
	},
	moves: act({
		poke(c, T, t) {
			const k = 1 - ss(0.3, 1.5, t);
			c.f = t < 0.5 ? 'surprised' : 'neutral';
			T.leanX = 0.03 * sin(t * 24) * k;
			T.jaw = 0.08 * k;
			c.once('d', 0.05, () => {
				c.dust = 0.6;
			});
			return t < 1.6;
		},
		happy(c, T, t) {
			const k = env(t, 0.5, 4.2, 0.6),
				p = t * 5.2;
			c.f = 'joy';
			T.sw0 = T.sw2 = 0.12 * sin(p) * k;
			T.sw1 = T.sw3 = 0.12 * sin(p) * k;
			T.leanX = 0.14 * sin(p) * k;
			T.stepL = 0.3 * sin(p) * k;
			T.stepR = -0.3 * sin(p) * k;
			T.up0 = T.up2 = 0.3 * max(0, sin(p)) * k;
			T.up1 = T.up3 = 0.3 * max(0, -sin(p)) * k;
			T.jaw = 0.16 * k;
			T.armL = 0.14 * sin(p + 1) * k;
			T.armR = -0.3 * sin(p) * k;
			for (let i = 0; i < 6; i++)
				c.once('s' + i, 0.6 + i * 0.604, () => {
					c.dust = 0.7;
					c.thud = 0.35;
					c.kick({ sq: -1.6 });
				});
			return t < 4.3;
		},
		curious(c, T, t) {
			const k = env(t, 0.9, 4.2, 0.9);
			c.f = 'curious';
			T.leanZ = 0.22 * k;
			T.twist = 0.3 * sin(t * 1.5) * k;
			T.jaw = 0.1 * k;
			T.eye = 1 + 0.15 * k;
			T.sq = 1 + 0.04 * k;
			c.g = [sin(t * 1.5), -0.1];
			return t < 4.3;
		},
		grumpy(c, T, t) {
			const k = env(t, 0.4, 3.8, 0.6);
			c.f = 'grumpy';
			T.jaw = -0.12 * k;
			T.sw0 = T.sw2 = 0.13 * k;
			T.sw1 = T.sw3 = -0.13 * k;
			T.sq = 1 - 0.06 * k;
			T.puff = 0.02 * k;
			[0.7, 1.3].forEach((a, i) => {
				T.y += 0.2 * hop(t, a - 0.25, 0.25, 1);
				c.once('s' + i, a, () => {
					c.dust = 1;
					c.thud = 0.7;
					c.kick({ sq: -3 });
				});
			});
			return t < 3.9;
		},
		sleepy(c, T, t) {
			const k = env(t, 1.8, 7, 1),
				b = sin(t * 1.1);
			c.f = t < 1.3 ? 'sleepy' : t < 6.2 ? 'asleep' : 'neutral';
			T.sq = 1 - (0.13 - 0.02 * b) * k;
			T.sw0 = T.sw2 = -0.1 * k;
			T.sw1 = T.sw3 = 0.1 * k;
			T.armL = -0.2 * k;
			T.armR = 0.2 * k;
			T.hy = -0.5 * k;
			T.jaw = 0.05 * b * k;
			c.fx.sleep = k;
			return t < 7.1;
		},
		trick(c, T, t) {
			const k = env(t, 0.8, 11, 1);
			c.f = t < 1.2 ? 'proud' : 'happy';
			c.g = [0, -0.3];
			T.jaw = 0.2 * k;
			T.sw0 = T.sw2 = -0.07 * k;
			T.sw1 = T.sw3 = 0.07 * k;
			T.sq = 1 + 0.05 * k;
			T.eye = 1;
			c.fx.through = ss(0.7, 3.2, t) * (1 - ss(8.6, 10.8, t));
			return t < 11.1;
		},
	}),
};

export default duar;
