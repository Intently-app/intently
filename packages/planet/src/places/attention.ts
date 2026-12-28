/**
 * Attention: a phone as tall as a building stands in the sand and pours notifications over Joma. With
 * one slow breath it goes quiet, and its screen turns out to be a window onto the same morning.
 */
import * as THREE from 'three';
import { ball, group, mat, mesh, roundRect, slab, V3 } from '../kit.ts';
import { C } from '../color.ts';
import { clamp, ease, mix, ss } from '../math.ts';
import type { Place, Site } from './place.ts';

const W = 3.7;
const H = 7.6;
const PILLS = 15;
const COLORS = ['#ff5a5f', '#2fae62', '#ff9f2f', '#3f8df5', '#e2447f', '#7c5cf5'];

const SCREEN = /* glsl */ `varying vec2 v; uniform float uT,uCalm; uniform vec3 uZ,uU,uH,uGlow;
float rr(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float h1(float n){ return fract(sin(n*91.7)*43758.5); }
vec3 hue(float n){ n=floor(n*6.); return n<1.?vec3(1.,.2,.22):n<2.?vec3(.07,.5,.2):n<3.?vec3(1.,.4,.05):n<4.?vec3(.09,.33,.95):n<5.?vec3(.8,.09,.27):vec3(.28,.14,.95); }
float puff(vec2 p){ float d=min(min(length(p),length(p-vec2(.16,.0))-.0),length(p+vec2(.17,-.0))); d=min(length(p*vec2(1.,1.15))-.11,min(length(p-vec2(.14,-.02))-.075,length(p+vec2(.14,.03))-.07)); return smoothstep(.015,-.015,d); }
void main(){
	vec2 p=(v-.5)*vec2(1.,${(H / W).toFixed(3)});
	// The noise: cards that keep arriving at the top and push the rest down.
	vec3 n=mix(vec3(.05,.07,.2),vec3(.16,.08,.3),v.y); float row=.235, y=p.y+uT*.17, i=floor(y/row), f=(fract(y/row)-.5)*row; float shake=sin(uT*24.+i*7.)*.006*step(.6,h1(i+3.));
	vec2 q=vec2(p.x+shake,f); float card=smoothstep(.004,-.004,rr(q,vec2(.44,.095),.045)); vec3 c=vec3(.93,.95,1.); vec3 k=hue(h1(i));
	c=mix(c,k,smoothstep(.004,-.004,length(q-vec2(-.34,0.))-.055)); c=mix(c,vec3(.32,.36,.48),smoothstep(.004,-.004,rr(q-vec2(-.05,.03),vec2(.17,.016),.015))); c=mix(c,vec3(.62,.66,.76),smoothstep(.004,-.004,rr(q-vec2(.03+.05*h1(i+9.),-.03),vec2(.25-.05*h1(i+9.),.013),.013)));
	c=mix(c,vec3(1.,.12,.15),smoothstep(.004,-.004,length(q-vec2(.4,.07))-.034)); n=mix(n,c,card);
	// The window: this morning's sky, its sun low, two clouds passing.
	vec3 s=mix(uH,uU,smoothstep(.12,.55,v.y)); s=mix(s,uZ,smoothstep(.5,1.,v.y)); vec2 o=p-vec2(.12,-.28); float d=length(o); s+=uGlow*(.55*exp(-d*d*7.)); s=mix(s,vec3(1.6,1.45,1.1),smoothstep(.112,.104,d));
	float a=fract(uT*.012), b=fract(uT*.009+.55); s=mix(s,vec3(1.08),.9*max(puff((p-vec2(a*1.9-.95,.42))*.9),puff((p-vec2(b*1.9-.95,.05))*1.25)));
	float hill=-.62+.07*sin(p.x*4.+.6)+.03*sin(p.x*9.), hl=-.72+.06*sin(p.x*5.+3.); s=mix(s,mix(uU,uZ,.45)*.86,smoothstep(hill+.006,hill-.006,p.y)); s=mix(s,mix(uU,uZ,.8)*.62,smoothstep(hl+.006,hl-.006,p.y));
	// It opens from the middle, like an eye that has finished blinking.
	float open=smoothstep(uCalm*1.5-.22,uCalm*1.5-.5,length(p*vec2(1.,.62))-.24+.24*(1.-uCalm)); open*=smoothstep(0.,.05,uCalm);
	gl_FragColor=vec4(mix(n*mix(1.,.35,uCalm),s,open),1.);
}`;

export default async function attention(s: Site): Promise<Place> {
	const phone = group();
	const shell = mesh(slab(roundRect(W, H, 0.62), 0.5, 0.09, 16), mat('#20283f', { metalness: 0.65, roughness: 0.3, clearcoat: 0.6 }), 0, H / 2 - 0.35, 0);
	const Su = { uT: s.U.uT, uCalm: { value: 0 }, uZ: { value: C('#5c9dd6') }, uU: { value: C('#97c5e8') }, uH: { value: C('#f8e7c7') }, uGlow: { value: C('#ffe7a3') } };
	const flat = new THREE.ShapeGeometry(roundRect(W - 0.34, H - 0.34, 0.48), 16);
	const uv = flat.attributes.uv;
	const P = flat.attributes.position;
	for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / (W - 0.34) + 0.5, P.getY(i) / (H - 0.34) + 0.5);
	const screen = new THREE.Mesh(flat, new THREE.ShaderMaterial({ uniforms: Su, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SCREEN }));
	screen.position.set(0, H / 2 - 0.35, 0.262);
	const button = mesh(new THREE.BoxGeometry(0.08, 0.9, 0.18), shell.material as THREE.Material, W / 2 + 0.02, H * 0.6, 0);
	const mouth = new THREE.Object3D();
	mouth.position.set(0, H * 0.46, 0.4);
	phone.add(shell, screen, button, mouth);
	phone.rotation.set(-0.07, 0, -0.045);
	const big = s.hero(group(phone), [3.5, -2.5, -0.3], [1.55, -2.9, -0.2, 0.8]);
	// Sand has drifted against its foot.
	const drift = mesh(ball(1, 28), mat('#edbf78', { roughness: 0.96 }), 0, -0.1, 0.15);
	drift.scale.set(2.7, 0.55, 1.15);
	big.add(drift);

	// Notifications, as small solid things.
	const w = 0.86;
	const h = 0.22;
	const parts = [
		new THREE.InstancedMesh(slab(roundRect(w * 2, h * 2, h - 0.01), 0.16, 0.035, 10), mat('#ffffff', { roughness: 0.4, emissive: C('#ffffff'), emissiveIntensity: 0.12 }), PILLS),
		new THREE.InstancedMesh(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 20).rotateX(Math.PI / 2).translate(-0.62, 0, 0.085), mat('#ffffff', { roughness: 0.4 }), PILLS),
		new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.065, 0.03).translate(0.1, 0.05, 0.085), mat('#7d8aa3'), PILLS),
		new THREE.InstancedMesh(new THREE.BoxGeometry(0.52, 0.05, 0.03).translate(-0.04, -0.08, 0.085), mat('#b4bdce'), PILLS),
	];
	for (let i = 0; i < PILLS; i++) parts[1].setColorAt(i, C(COLORS[i % COLORS.length]));
	for (const m of parts) {
		m.frustumCulled = false;
		m.castShadow = m === parts[0];
		s.group.add(m);
	}
	const each = Array.from({ length: PILLS }, (_, i) => ({ at: i / PILLS, x: s.random(), y: s.random(), r: s.random() }));
	const [start, ctl, end, pos, one] = [V3(), V3(), V3(), V3(), V3()];
	const M = new THREE.Matrix4();
	const Q = new THREE.Quaternion();
	const E = new THREE.Euler();

	// What they turn into: birds.
	const wing = new THREE.BufferGeometry();
	wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.16, 0.62, 0.1, -0.05, 0, 0, -0.14, 0, 0, 0.16, 0.34, 0.07, 0.12, 0.62, 0.1, -0.05], 3));
	wing.computeVertexNormals();
	const feather = mat('#3b5c80', { side: THREE.DoubleSide, roughness: 0.9 });
	const birds = Array.from({ length: 6 }, (_, i) => {
		const left = new THREE.Mesh(wing, feather);
		const right = new THREE.Mesh(wing, feather);
		right.scale.x = -1;
		const o = group(left, right);
		o.visible = false;
		s.group.add(o);
		return { o, left, right, i };
	});
	s.fit(false);

	let calm = 0;
	let gone = 0;
	let tall = false;
	return {
		who: 'joma',
		group: s.group,
		fit(on) {
			tall = on;
			s.fit(on);
		},
		source: mouth,
		tick({ t, dt, light, act, near }) {
			const loud = 1 - (1 - (act.noise ?? 1) * (1 - ss(0, 0.62, act.progress ?? 0))) * near;
			calm = mix(calm, 1 - loud, ease(9, dt));
			// The birds leave once, and take their time about it.
			gone = calm > 0.72 ? gone + dt : Math.max(0, gone - dt * 4);
			Su.uCalm.value = ss(0.05, 1, calm);
			Su.uZ.value.copy(light.zenith);
			Su.uU.value.copy(light.upper);
			Su.uH.value.copy(light.horizon);
			Su.uGlow.value.copy(light.glow);
			phone.rotation.z = -0.045 + 0.006 * Math.sin(t * 31) * (1 - calm);
			big.updateMatrix();
			const wild = (1 - calm) ** 2;
			each.forEach((e, i) => {
				const k = (e.at + t * 0.055) % 1;
				start.set((e.x - 0.5) * (W - 1.6), 1.6 + e.y * (H - 2.6), 0.3).applyMatrix4(big.matrix);
				// Out of the screen, over Joma, and down round it: beside it and above it, never over its face.
				const side = i % 3;
				const x = side === 0 ? -2.5 - 1.5 * e.r : side === 1 ? -1.6 + 2.6 * e.r : 2.1 + 0.9 * e.r;
				end.copy(s.at(tall && side !== 2 ? x * 0.66 : x, side === 1 ? -0.6 : 0.4 + 1.6 * e.x, side === 1 ? 3 + 1.1 * e.x : 0.3 + side * 0.3));
				ctl.copy(start).lerp(end, 0.62);
				ctl.y += 3.1 + 1.9 * e.y;
				ctl.z += 1.1;
				const f = ss(0, 0.86, k);
				pos.copy(start).multiplyScalar((1 - f) ** 2).addScaledVector(ctl, 2 * f * (1 - f)).addScaledVector(end, f * f);
				pos.x += Math.sin(t * 9 + i) * 0.03 * wild;
				pos.y += Math.cos(t * 7 + i * 2) * 0.03 * wild + calm * 1.6;
				const size = 0.92 * ss(0, 0.1, k) * (1 - ss(0.92, 1, k)) * (1 - ss(0.3 + 0.4 * e.r, 0.55 + 0.4 * e.r, calm));
				Q.setFromEuler(E.set(-0.1 + 0.3 * (e.y - 0.5) * (1 - f), mix(-0.3, 0.4 * (e.r - 0.5), f), (e.r - 0.5) * 0.5 + 0.1 * Math.sin(t * 1.3 + i) + 0.2 * wild * Math.sin(t * 13 + i) * 0.2));
				M.compose(pos, Q, one.setScalar(Math.max(1e-4, size)));
				for (const m of parts) m.setMatrixAt(i, M);
			});
			for (const m of parts) m.instanceMatrix.needsUpdate = true;
			for (const b of birds) {
				const k = clamp((gone - b.i * 0.22) / 5.5);
				b.o.visible = k > 0 && k < 1;
				if (!b.o.visible) continue;
				b.o.position.copy(s.at(-2.4 + b.i * 0.95 + k * (2.5 + b.i * 0.5), 0.8 - k * 5, 1.4 + b.i * 0.18 + 7.5 * k ** 1.2));
				b.o.rotation.set(0.35, 0.5 + 0.3 * Math.sin(t + b.i), -0.1);
				b.o.scale.setScalar(0.85 * ss(0, 0.08, k) * (1 - ss(0.86, 1, k)));
				const flap = 0.75 * Math.sin(t * 11 + b.i * 1.7);
				b.left.rotation.z = flap;
				b.right.rotation.z = -flap;
			}
		},
		mind(c, { act, near }) {
			// Joma comes apart with the noise and gathers itself as it stops.
			const loud = 1 - (1 - (act.noise ?? 1)) * near;
			c.scatter = Math.max(c.scatter ?? 0, 0);
			if (near > 0.5 && loud < 0.5 && c.action?.name === 'silly') c.action = null;
		},
	};
}
