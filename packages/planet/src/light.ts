/**
 * The light of one day. The skies are the site's own (@intently/day/sky); each hour adds a key light
 * and how much the sky and the ground give back. The backdrop is drawn in screen space, once, behind
 * everything.
 */
import * as THREE from 'three';
import { SKY, type Orb as SkyOrb, type Sky, type SkyKey } from '@intently/day/sky';
import { C } from './color.ts';
import { clamp, mix, ss } from './math.ts';

interface Key {
	color: string;
	strength: number;
	from: [number, number, number];
	above: string;
	below: string;
	fill: number;
	env: number;
}

const KEYS: Record<SkyKey, Key> = {
	night: { color: '#a9bcff', strength: 1.15, from: [0.55, 0.95, 0.75], above: '#5f73c8', below: '#1a1e44', fill: 0.58, env: 0.28 },
	dawn: { color: '#ffc59c', strength: 2.7, from: [-0.85, 0.6, 0.7], above: '#d9b6d8', below: '#5b4b76', fill: 0.75, env: 0.6 },
	morning: { color: '#fff0cc', strength: 3.1, from: [-0.6, 0.95, 0.75], above: '#d6ebff', below: '#a9a184', fill: 0.6, env: 0.85 },
	noon: { color: '#fffaf0', strength: 3.3, from: [-0.18, 1.25, 0.75], above: '#e6f5ff', below: '#8fae86', fill: 0.6, env: 0.95 },
	afternoon: { color: '#ffdf9f', strength: 3.1, from: [0.65, 0.85, 0.75], above: '#ffeccb', below: '#a5834f', fill: 0.6, env: 0.82 },
	dusk: { color: '#ffa577', strength: 2.6, from: [0.9, 0.5, 0.7], above: '#a78ed0', below: '#4a3358', fill: 0.8, env: 0.5 },
	bluehour: { color: '#aebcff', strength: 1.35, from: [-0.5, 0.95, 0.75], above: '#6d7dd0', below: '#262b60', fill: 0.72, env: 0.36 },
	lantern: { color: '#93a9ff', strength: 0.95, from: [0.5, 0.95, 0.75], above: '#4a5cb0', below: '#12183c', fill: 0.5, env: 0.2 },
};

/** The skies in the order the day passes through them, by hour 0 … 8. */
export const HOURS: SkyKey[] = ['night', 'dawn', 'morning', 'noon', 'afternoon', 'dusk', 'bluehour', 'lantern', 'night'];

type Orb = [x: number, y: number, r: number, alpha: number];
const COLORS = ['zenith', 'upper', 'horizon', 'core', 'glow', 'cloud'] as const;
const orb = (o: SkyOrb): Orb => [o.x, o.y, o.r, o.show];
const hex = (s: Sky): Record<(typeof COLORS)[number], string> => ({ zenith: s.zenith, upper: s.upper, horizon: s.horizon, core: s.sun.core, glow: s.sun.glow, cloud: s.cloud });

const STOPS = HOURS.map((k) => {
	const sky = SKY[k];
	const l = KEYS[k];
	const h = hex(sky);
	return {
		color: Object.fromEntries(COLORS.map((n) => [n, C(h[n])])) as Record<(typeof COLORS)[number], THREE.Color>,
		sun: orb(sky.sun),
		moon: orb(sky.moon),
		spread: sky.sun.spread,
		stars: sky.stars,
		key: C(l.color),
		strength: l.strength,
		from: new THREE.Vector3(...l.from).normalize(),
		above: C(l.above),
		below: C(l.below),
		fill: l.fill,
		env: l.env,
	};
});

/** The day's light at any moment. */
export class Light {
	zenith = C('#000');
	upper = C('#000');
	horizon = C('#000');
	core = C('#fff');
	glow = C('#fff');
	cloud = C('#fff');
	sun: Orb = [0, 0, 0, 0];
	moon: Orb = [0, 0, 0, 0];
	spread = 0.4;
	stars = 0;
	key = C('#fff');
	strength = 1;
	from = new THREE.Vector3(0, 1, 0);
	above = C('#fff');
	below = C('#fff');
	fill = 0.6;
	env = 0.6;
	/** 0 by day … 1 at night: lamps come on with it. */
	dark = 0;

	at(hour: number): this {
		const t = clamp(hour, 0, 8);
		const i = Math.min(7, Math.floor(t));
		const k = ss(0.08, 0.92, t - i);
		const a = STOPS[i];
		const b = STOPS[i + 1];
		for (const n of COLORS) this[n].copy(a.color[n]).lerp(b.color[n], k);
		// An orb that isn't up in one of the two skies stays where it is and fades.
		const pass = (x: Orb, y: Orb): Orb => {
			const p = x[3] > 0 ? x : y;
			const q = y[3] > 0 ? y : x;
			return [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k), mix(x[3], y[3], k)];
		};
		this.sun = pass(a.sun, b.sun);
		this.moon = pass(a.moon, b.moon);
		this.spread = mix(a.spread, b.spread, k);
		this.stars = mix(a.stars, b.stars, k);
		this.key.copy(a.key).lerp(b.key, k);
		this.strength = mix(a.strength, b.strength, k);
		this.from.copy(a.from).lerp(b.from, k).normalize();
		this.above.copy(a.above).lerp(b.above, k);
		this.below.copy(a.below).lerp(b.below, k);
		this.fill = mix(a.fill, b.fill, k);
		this.env = mix(a.env, b.env, k);
		this.dark = clamp(1 - (this.strength - 1) / 1.6);
		return this;
	}
}

export class Backdrop {
	readonly mesh: THREE.Mesh;
	private u = {
		z: { value: C('#000') }, u: { value: C('#000') }, h: { value: C('#000') }, core: { value: C('#fff') }, glow: { value: C('#fff') },
		sun: { value: new THREE.Vector4() }, moon: { value: new THREE.Vector4() },
		spread: { value: 0.4 }, stars: { value: 0 }, asp: { value: 1.6 }, t: { value: 0 }, turn: { value: 0 }, hs: { value: 0.7 }, fit: { value: new THREE.Vector4(1, 1, 0, 0) },
	};

	constructor() {
		const m = new THREE.ShaderMaterial({
			uniforms: this.u,
			depthTest: false,
			depthWrite: false,
			vertexShader: 'varying vec2 at; void main(){ at=vec2(position.x*.5+.5,.5-position.y*.5); gl_Position=vec4(position.xy,1.,1.); }',
			fragmentShader: /* glsl */ `varying vec2 at; uniform vec3 z,u,h,core,glow; uniform vec4 sun,moon; uniform vec4 fit; uniform float spread,stars,asp,t,turn,hs;
			float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
			void main(){
				vec2 v=at*fit.xy+fit.zw; float y=v.y; vec3 c=mix(z,u,smoothstep(0.,.4,y)); c=mix(c,h,smoothstep(.34,hs,y)); vec2 A=vec2(asp,1.);
				if(stars>.01){ vec2 p=(v-vec2(.66,1.15))*A; p=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p*46.; vec2 i=floor(p),f=fract(p); float r=h2(i); vec2 o=vec2(h2(i+7.),h2(i+13.))*.7+.15; float s=step(.80,r)*smoothstep(.085*(.4+r*.8),.0,length(f-o))*(.55+.45*sin(t*(1.+r*2.)+r*60.)); c+=vec3(.85,.9,1.)*s*stars*1.5*smoothstep(.95,.35,y); }
				vec2 q=(v-sun.xy)*A; float d=length(q); c=mix(c,glow,sun.w*.62*exp(-d*d/(spread*spread*.16))*(1.-smoothstep(spread*.2,spread,d))); c+=glow*sun.w*.16*exp(-d*7.); c=mix(c,core*1.25,sun.w*(1.-smoothstep(sun.z,sun.z+.004,d)));
				vec2 m=(v-moon.xy)*A; float e=length(m); float cr=(1.-smoothstep(moon.z,moon.z+.0025,e))*smoothstep(moon.z*.88,moon.z*.88+.003,length(m-vec2(moon.z*.52,-moon.z*.22))); c+=vec3(.55,.62,.85)*moon.w*.30*exp(-e*e/.012); c=mix(c,vec3(1.,.95,.83)*1.12,cr*moon.w);
				gl_FragColor=vec4(c,1.);
			}`,
		});
		this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
		this.mesh.frustumCulled = false;
		this.mesh.renderOrder = -100;
	}

	/**
	 * The sky is laid out on the still picture of this window's shape (`aspect` is the picture's), and
	 * `fit` says which part of that picture the screen shows: times x and y, then plus x and y.
	 * `horizon` is where the land meets the sky on screen (0 top … 1 bottom): the glow sits just above it.
	 */
	set(l: Light, view: { aspect: number; fit: readonly [number, number, number, number]; tall: boolean; time: number; turn: number; horizon: number }): void {
		const { u } = this;
		u.z.value.copy(l.zenith);
		u.u.value.copy(l.upper);
		u.h.value.copy(l.horizon);
		u.core.value.copy(l.core);
		u.glow.value.copy(l.glow);
		// The words have the left of a wide screen and the top of a tall one, so the sun and moon keep to the rest.
		const x = (v: number, right: number) => (view.tall ? v : mix(0.6, right, clamp((v - 0.12) / 0.74)));
		const y = (v: number) => (view.tall ? 0.52 + v * 0.14 : v);
		u.sun.value.set(x(l.sun[0], 0.9), y(l.sun[1]), l.sun[2] * (view.tall ? 0.62 : 1), l.sun[3]);
		u.moon.value.set(x(l.moon[0], 0.853), view.tall ? 0.5 + 0.08 * l.moon[1] : l.moon[1], l.moon[2] * (view.tall ? 0.7 : 1), l.moon[3]);
		u.spread.value = l.spread;
		u.stars.value = l.stars;
		u.asp.value = view.aspect;
		u.t.value = view.time;
		u.turn.value = view.turn;
		u.fit.value.set(...view.fit);
		u.hs.value = clamp(view.horizon * view.fit[1] + view.fit[3], 0.55, 0.9);
	}
}
