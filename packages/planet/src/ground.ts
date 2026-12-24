/**
 * The planet's ground. One ring of land with eight places on it, an eighth of the way round from each
 * other: far enough apart that from one, the next is always below the horizon. Between them there is
 * only quiet, open land.
 *
 * A point is given by its hour (0 … 8 round the ring) and `z`, how far it is towards the viewer; near a
 * place, by `x` (along the ring from its middle) and `z`.
 */
import * as THREE from 'three';
import { NOISE } from './creatures/body.js';
import { C, mix, ss } from './math.ts';

const { PI, sin, cos, abs, hypot, max, min } = Math;
export const R = 30;
/** The angle and the walk between two places. */
export const STEP = PI / 4;
export const ARC = R * STEP;
/** Half the width of the ring of land, and how far each place's own fine ground reaches past it. */
const LAND = 13;
const REACH = 15;

/** The hour a distance away from `i`, the short way round (-4 … 4). */
export const from = (s: number, i: number) => ((((s - i + 4) % 8) + 8) % 8) - 4;

/** Small islands, so that from far away it's a world and not a belt: hour, z, radius. */
const ISLES: [number, number, number][] = [[0.6, 17, 2.6], [2.3, -18, 3.2], [3.4, 19, 2.2], [4.7, -17, 2.8], [5.6, 18, 3], [6.8, -19, 2.6], [1.5, 24, 2.4], [4.2, 25, 2.6]];

/** The brass tap's pond (wealth) and the still lake (faith), as signed distances: positive in the water. */
export const pondAt = (x: number, z: number) => {
	const q = hypot((x - 2.7) / 3.7, (z - 2.5) / 2.5);
	return (1 - q + 0.05 * sin(Math.atan2(z - 2.5, x - 2.7) * 3 + 1)) * 2.2;
};
export const lakeAt = (x: number, z: number) => min(x - 1.15 - 0.35 * sin(z * 0.9 + 0.6) - 0.14 * z, z + 5.2 + 0.4 * sin(x * 0.8), 11 + 0.5 * sin(z * 0.7) - x);

/** How far inside the shore a spot is; negative in the water. */
export function shore(s: number, z: number): number {
	const w = (k: number) => sin(s * PI * 1.5 + k) * 0.7 + sin(s * PI * 3 + k * 2) * 0.4 + sin(s * PI * 7 + z * 0.3 + k) * 0.16;
	let d = min(LAND + w(1) - z, z + LAND + w(3));
	for (const [a, b, r] of ISLES) {
		if (abs(z - b) > r + 2) continue;
		const x = from(s, a) * ARC * cos(b / R);
		d = max(d, r - hypot(x, z - b) + 0.35 * sin(Math.atan2(z - b, x) * 3 + a * 9));
	}
	const xf = from(s, 7) * ARC;
	if (abs(xf) < 16) d = min(d, -lakeAt(xf, z));
	return d;
}

/** What the ground is coloured by: `shore`, with a sandy rim round the pond too. */
const edge = (s: number, z: number) => {
	const x = from(s, 4) * ARC;
	return abs(x) < 9 ? min(shore(s, z), max(0.12, -pondAt(x, z))) : shore(s, z);
};

/** The pond's floor and its brim, above the planet's radius: the water stands between them. */
export const POND = { floor: 0.06, brim: 0.4 };

/** The way up the hill, as a curve through [x, z] at each step; Gulp runs it, the steps lie on it. */
const TRAIL = new THREE.CatmullRomCurve3([[0, 0.3], [0.9, -0.5], [2.2, -1.5], [2.9, -2.8], [2.3, -4.2], [2.7, -5.6], [3.6, -6.6]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
export const HILL = 4.6;
export const trail = (u: number) => {
	const p = TRAIL.getPoint(Math.min(1, Math.max(0, u)));
	return { x: p.x, z: p.z, y: HILL * ss(0.06, 1, u) };
};
const TRACK = Array.from({ length: 49 }, (_, i) => trail(i / 48));
/** The hill, shaped so the path lies on it: level across the path, falling away on both sides. */
const hillAt = (x: number, z: number) => {
	let best = 99;
	let h = 0;
	for (const p of TRACK) {
		const d = hypot(x - p.x, z - p.z);
		if (d < best) {
			best = d;
			h = p.y;
		}
	}
	const crest = HILL * 1.04 * Math.exp(-(((x - 3.6) / 5.4) ** 2) - ((z + 7) / 3.6) ** 2);
	return mix(crest, h, ss(3.6, 0.9, best));
};

const lump = (s: number, z: number) => sin(s * PI * 2 + z * 0.33) * 0.5 + sin(s * PI * 4.5 - z * 0.5 + 2) * 0.3 + sin(z * 0.9 + s * PI * 1.25) * 0.2;
const LIFT = 0.42;

/** Height of the ground above the planet's radius. */
export function ground(s: number, z: number): number {
	const d = shore(s, z);
	if (d <= 0) return -0.6 * ss(0, 1.1, -d);
	const i = Math.round(s) % 8;
	const x = from(s, i) * ARC;
	// Flat where somebody stands, gently rolling where nobody does.
	const open = ss(3.2, 8.5, hypot(x, z * 1.1));
	let h = LIFT * ss(0, 1.1, d) * (1 + 0.12 * lump(s, z)) + 0.9 * open * ss(0, 3, d) * (0.45 + 0.55 * lump(s, z));
	if (i === 3) h += hillAt(x, z);
	if (i === 4) h = mix(h, POND.floor, ss(-0.2, 0.75, pondAt(x, z)));
	// Dunes behind the camp and round the phone.
	if (i === 0 || i === 2) h += 0.9 * ss(2.4, 7, -z + 0.35 * x) * (0.6 + 0.4 * sin(x * 0.55 + z * 0.8));
	return h;
}

/** A point on (or `lift` above) the ground, in the planet's own frame. */
export const spot = (s: number, z: number, lift = 0) => {
	const a = s * STEP;
	const b = z / R;
	const r = R + ground(((s % 8) + 8) % 8, z) + lift;
	return new THREE.Vector3(sin(a) * cos(b) * r, cos(a) * cos(b) * r, sin(b) * r);
};

/** Uniforms everything on the planet shares. */
export interface Shared {
	/** 1 from so far away that the planet is just the logo's blue dot. */
	uFar: { value: number };
	uT: { value: number };
	/** How far the plants have come up, 0 … 1. */
	uPop: { value: number };
	uSun: { value: THREE.Vector3 };
	uSunC: { value: THREE.Color };
	uAmb: { value: THREE.Color };
	/** Distance softens into this colour, from … to (camera distance). */
	uHaze: { value: THREE.Color };
	uHazeAt: { value: THREE.Vector2 };
}

type Paint = { uniforms: Record<string, THREE.IUniform>; head: string; color: string; normal: string };
const paint = <M extends THREE.MeshStandardMaterial>(m: M, p: Paint): M => {
	m.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, p.uniforms);
		s.vertexShader = s.vertexShader
			.replace('#include <common>', '#include <common>\nattribute vec3 k; uniform float uFar; varying vec3 vK,vP; varying float vZ;')
			// From far away the planet is the logo's dot: perfectly round.
			.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed=mix(transformed,normalize(position)*${R}.,uFar);`)
			.replace('#include <project_vertex>', '#include <project_vertex>\nvK=k; vP=position; vZ=-mvPosition.z;');
		s.fragmentShader = s.fragmentShader
			.replace('#include <common>', `#include <common>\nvarying vec3 vK,vP; varying float vZ; uniform float uFar,uT,uPop; uniform vec3 uHaze; uniform vec2 uHazeAt;\n${NOISE}\n${p.head}`)
			.replace('#include <color_fragment>', `#include <color_fragment>\n${p.color}\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0,.40,.92),uFar);`)
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${p.normal}`)
			.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,smoothstep(uHazeAt.x,uHazeAt.y,vZ)*(1.-uFar)*.8);');
	};
	return m;
};

/** Two colours for each of the eight grounds: camp, meadow, sand, hill, pond bank, lane, garden, lakeside. */
const G1 = ['#d8976a', '#8ea653', '#f0c27a', '#6fae4a', '#9fb050', '#5f8a5a', '#8fa866', '#3c5a80'];
const G2 = ['#c67f58', '#b3bd62', '#e2a95f', '#8cc257', '#bcbc62', '#47705a', '#b5bb7d', '#2f4a73'];

export interface Ground {
	/** The whole planet; there once `ready`. */
	coarse: THREE.Group;
	ready: Promise<void>;
	/** The fine ground under place `i`, made when somebody comes near it. */
	patch(i: number): Promise<THREE.Mesh>;
}

/** Shaping the land and planting it take a while on a phone, so they are done in turns of a few milliseconds: the page stays quick. */
export const turns = () => {
	let t = performance.now();
	return async () => {
		if (performance.now() - t < 7) return;
		await new Promise((done) => setTimeout(done));
		t = performance.now();
	};
};

/** `only`: the page of one hour never sees the far side. */
export function makeGround(U: Shared, only?: number): Ground {
	const colors = (l: string[]) => ({ value: l.map((c) => C(c)) });
	const shared = U as unknown as Record<string, THREE.IUniform>;
	const land = paint(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
		uniforms: { ...shared, a: colors(G1), b: colors(G2) },
		head: 'uniform vec3 a[8],b[8];',
		color: /* glsl */ `{
			float n=fbm(vP*.7), m=fbm(vP*2.6+5.), s=mod(atan(vP.x,vP.y)/.7853982+8.,8.), e=s+(n-.5)*.2+(m-.5)*.06;
			int i=int(mod(floor(e+.5),8.)); float f=fract(e+.5); int j=int(mod(float(i)+(f>.5?1.:7.),8.)); float w=smoothstep(.22,.5,abs(f-.5))*.5;
			float g=smoothstep(.38,.64,m); vec3 c=mix(mix(a[i],b[i],g),mix(a[j],b[j],g),w);
			float path=1.-smoothstep(.55,.72,abs(vK.y-.1+.5*sin(s*12.566)+(m-.5)*.3)); path*=smoothstep(.14,.24,abs(f-.5)); c=mix(c,c*.5+vec3(.62,.50,.36)*.5,path*.5);
			c=mix(vec3(.86,.70,.46),c,smoothstep(.2,.6,vK.z+(m-.5)*.4)); diffuseColor.rgb=c*(.88+.24*n);
		}`,
		normal: 'normal=bump(normal,vP*2.6,.05*(1.-uFar));',
	});
	const sea = paint(new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.18 }), {
		uniforms: shared,
		head: '',
		color: /* glsl */ `{
			float d=-vK.z, n=fbm(vP*1.1+uT*.04); vec3 c=mix(vec3(.10,.60,.78),vec3(.0,.24,.66),smoothstep(.1,3.2,d+(n-.5)*.9));
			float f=smoothstep(.16,.07,abs(d-.12-.05*sin(uT*.8+n*9.)))*.7+smoothstep(.09,.03,abs(d-.55-.1*sin(uT*.6+n*7.)))*.28*smoothstep(.45,.6,n); diffuseColor.rgb=mix(c,vec3(.93,.98,1.),clamp(f,0.,1.));
		}`,
		normal: 'normal=bump(normal,vP*1.7+vec3(uT*.10,uT*.07,0.),.07*(1.-uFar));',
	});

	/** A grid over part of the planet; heights come from `height`. */
	const grid = async (nu: number, nv: number, s0: number, s1: number, z0: number, z1: number, height: (s: number, z: number) => number) => {
		const P = new Float32Array((nu + 1) * (nv + 1) * 3);
		const K = new Float32Array(P.length);
		const I: number[] = [];
		const turn = turns();
		let k = 0;
		for (let j = 0; j <= nv; j++) {
			await turn();
			const b = mix(z0, z1, j / nv) / R;
			for (let i = 0; i <= nu; i++, k += 3) {
				const s = mix(s0, s1, i / nu);
				const z = b * R;
				const wrapped = ((s % 8) + 8) % 8;
				const r = R + height(wrapped, z);
				P[k] = sin(s * STEP) * cos(b) * r;
				P[k + 1] = cos(s * STEP) * cos(b) * r;
				P[k + 2] = sin(b) * r;
				K[k] = wrapped;
				K[k + 1] = z;
				K[k + 2] = edge(wrapped, z);
				if (i < nu && j < nv) {
					const a = j * (nu + 1) + i;
					I.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
				}
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(P, 3));
		g.setAttribute('k', new THREE.BufferAttribute(K, 3));
		g.setIndex(I);
		g.computeVertexNormals();
		return g;
	};
	/** At a patch's rim the slope is taken from the ground itself, so that two of them meet without a line. */
	const hem = async (g: THREE.BufferGeometry, nu: number, nv: number, s0: number, s1: number, z0: number, z1: number) => {
		const N = g.attributes.normal;
		const at = (s: number, z: number) => spot(s, z);
		const turn = turns();
		for (let j = 0; j <= nv; j++) {
			await turn();
			const z = mix(z0, z1, j / nv);
			for (const i of [0, 1, nu - 1, nu]) {
				const s = mix(s0, s1, i / nu);
				const n = at(s, z + 0.1).sub(at(s, z - 0.1)).cross(at(s + 0.004, z).sub(at(s - 0.004, z))).normalize();
				N.setXYZ(j * (nu + 1) + i, n.x, n.y, n.z);
			}
		}
		return g;
	};
	const quarter = (PI / 2) * R;
	const coarse = new THREE.Group();
	// The whole land lies just under the fine patches, so nothing is missing while one is on its way.
	const below = (s: number, z: number) => ground(s, z) - 0.3 * ss(REACH + 1, REACH - 1.5, abs(z));
	const [part, from, to] = only === undefined ? [1, 0, 8] : [0.5, only - 2, only + 2];
	const shape = async () => {
		const all = new THREE.Mesh(await grid(320 * part, 150, from, to, -quarter, quarter, below), land);
		const water = new THREE.Mesh(await grid(256 * part, 128, from, to, -quarter, quarter, () => 0), sea);
		all.receiveShadow = water.receiveShadow = true;
		coarse.add(all, water);
	};
	return {
		coarse,
		ready: shape(),
		async patch(i) {
			const box = [150, 180, i - 0.504, i + 0.504, -REACH, REACH] as const;
			const o = new THREE.Mesh(await hem(await grid(...box, ground), ...box), land);
			o.receiveShadow = true;
			return o;
		},
	};
}

export interface Blade {
	x: number;
	z: number;
	h: number;
	w: number;
	root: THREE.Color;
	tip: THREE.Color;
}
const BLADE = {
	vertex: /* glsl */ `attribute vec3 off,rnd,ca,cb; uniform float uT,uPop; varying float y,vZ; varying vec3 a,b,n;
	void main(){ y=position.y; a=ca; b=cb; vec3 u=normalize(off), t=normalize(cross(u,vec3(0.,0.,1.))), s=cross(u,t); float r=rnd.x*6.283; vec3 f=t*cos(r)+s*sin(r);
		float w=sin(uT*1.6+off.x*.8+off.y*.6+off.z*.7)*.5+sin(uT*2.9+rnd.x*9.)*.2; vec3 p=off+f*position.x*rnd.z+u*y*rnd.y*uPop+(t*(w*.3+(fract(rnd.x*7.)-.5)*.6)+s*(fract(rnd.x*13.)-.5)*.6)*y*y*rnd.y*uPop;
		n=normalize(mat3(modelMatrix)*u); vec4 m=modelViewMatrix*vec4(p,1.); vZ=-m.z; gl_Position=projectionMatrix*m; }`,
	fragment: /* glsl */ `varying float y,vZ; varying vec3 a,b,n; uniform vec3 uSun,uSunC,uAmb,uHaze; uniform vec2 uHazeAt;
	void main(){ float k=clamp(y,0.,1.); vec3 c=mix(a,b,.25+k*.75); float l=smoothstep(-.15,.75,dot(n,uSun)); c*=uAmb+uSunC*l*(.55+.6*k); gl_FragColor=vec4(mix(c,uHaze,smoothstep(uHazeAt.x,uHazeAt.y,vZ)*.8),1.); }`,
};

/** Grass that follows the curve of the ground and takes the light of the hour. Planted in turns. */
export async function grass(U: Shared, i: number, blades: Blade[]): Promise<THREE.Mesh> {
	const g = new THREE.InstancedBufferGeometry();
	const v: number[] = [];
	const ix: number[] = [];
	for (let k = 0; k < 4; k++) {
		const y = k / 3;
		const w = 1 - y ** 1.6;
		v.push(-w, y, 0, w, y, 0);
		if (k < 3) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
	}
	g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
	g.setIndex(ix);
	const n = blades.length;
	const [off, rnd, ca, cb] = [0, 1, 2, 3].map(() => new Float32Array(n * 3));
	const turn = turns();
	for (let k = 0; k < n; k++) {
		if (k % 100 === 0) await turn();
		const b = blades[k];
		spot(i + b.x / ARC, b.z).toArray(off, k * 3);
		rnd.set([(Math.abs(sin(b.x * 91.7 + b.z * 47.3)) * 43758.5) % 1, b.h, b.w], k * 3);
		b.root.toArray(ca, k * 3);
		b.tip.toArray(cb, k * 3);
	}
	for (const [name, a] of [['off', off], ['rnd', rnd], ['ca', ca], ['cb', cb]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(a, 3));
	g.instanceCount = n;
	const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U as unknown as Record<string, THREE.IUniform>, vertexShader: BLADE.vertex, fragmentShader: BLADE.fragment }));
	o.frustumCulled = false;
	return o;
}
