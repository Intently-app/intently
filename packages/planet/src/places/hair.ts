/**
 * The hair Mirror's card offers, for the reflection to try on. It is one shape: a cap pulled over the
 * head, further down here or there, that flows from one style into the next.
 */
import * as THREE from 'three';
import { HR } from '../creatures/index.ts';
import { C } from '../color.ts';
import { clamp, ease, mix, ss } from '../math.ts';

export type Hair = 'crop' | 'bob' | 'long' | 'knot';

/** In the head's own frame, where it is a ball of radius 1 whose face looks along +z: where the cap is in each direction. */
type Cut = (x: number, y: number, z: number, out: THREE.Vector3) => void;
const front = (z: number) => ss(-0.05, 0.55, z);
/** Under the skin where the cap ends, `thick` above it where it doesn't. */
const over = (inside: number, thick: number) => mix(0.9, 1 + thick, ss(-0.07, 0.1, inside));
const strands = (x: number, z: number, n: number) => Math.sin(Math.atan2(x, z) * n);

const CUTS: Record<Hair, Cut> = {
	crop(x, y, z, p) {
		const line = mix(-0.12, 0.56 + 0.05 * Math.sin(x * 9), front(z));
		// Tufts, combed up and forward.
		const tuft = 0.075 * Math.max(0, Math.sin(x * 13 + z * 4)) * ss(0.35, 0.8, y) + 0.12 * ss(0.4, 1, y) * ss(-0.4, 0.7, z);
		p.set(x, y, z).multiplyScalar(over(y - line, 0.1 + tuft));
	},
	bob(x, y, z, p) {
		// Parted on one side; round the face and in at the jaw.
		const side = ss(0.52, 0.8, Math.abs(x));
		const line = mix(-0.72, mix(0.46 + 0.3 * x, -0.72, side), front(z));
		p.set(x, y, z).multiplyScalar(over(y - line, 0.2 + 0.02 * strands(x, z, 18) + 0.16 * ss(0.3, -0.5, y)));
		p.y -= 0.12 * ss(0.1, -0.7, y);
	},
	long(x, y, z, p) {
		const side = ss(0.44, 0.74, Math.abs(x));
		const line = mix(-0.96, mix(0.5 + 0.25 * Math.abs(x), -0.96, side), front(z));
		p.set(x, y, z).multiplyScalar(over(y - line, 0.2 + 0.025 * strands(x, z, 16)));
		// What hangs, hangs: down past the shoulders, a little wavy.
		const down = ss(0.05, -0.95, y) * ss(0.62, 0.3, z);
		p.y -= 1.35 * down;
		p.x *= 1 + 0.28 * down;
		p.x += 0.07 * Math.sin(p.y * 4) * down;
		p.z -= 0.22 * down;
	},
	knot(x, y, z, p) {
		const line = mix(-0.35, 0.5 - 0.12 * Math.abs(x), front(z));
		p.set(x, y, z).multiplyScalar(over(y - line, 0.07 + 0.012 * strands(x, z, 26)));
	},
};

export interface Wig {
	mesh: THREE.Object3D;
	/** Change into `style`, a little more each frame. */
	wear(style: Hair, dt: number): void;
}

export function hair(first: Hair): Wig {
	const base = new THREE.SphereGeometry(1, 72, 54);
	const at = base.attributes.position;
	const cuts = Object.fromEntries((Object.keys(CUTS) as Hair[]).map((k) => {
		const to = new Float32Array(at.count * 3);
		const p = new THREE.Vector3();
		for (let i = 0; i < at.count; i++) {
			CUTS[k](at.getX(i), at.getY(i), at.getZ(i), p);
			p.multiplyScalar(HR).toArray(to, i * 3);
		}
		return [k, to];
	})) as Record<Hair, Float32Array>;
	const g = new THREE.BufferGeometry();
	const now = new THREE.BufferAttribute(cuts[first].slice(), 3).setUsage(THREE.DynamicDrawUsage);
	g.setAttribute('position', now);
	// The ball closes on itself: no seam down one side of the hair.
	g.setIndex(Array.from(base.index!.array, (i) => (i % 73 === 72 ? i - 72 : i)));
	g.computeVertexNormals();
	const look = new THREE.MeshPhysicalMaterial({ color: '#2a2258', roughness: 0.55, sheen: 1, sheenRoughness: 0.35, sheenColor: C('#9a86ff') });
	const cap = new THREE.Mesh(g, look);
	const bun = new THREE.Mesh(new THREE.SphereGeometry(0.46 * HR, 28, 20).scale(1.1, 0.92, 1.05), look);
	bun.position.set(0, 1.38 * HR, -0.12 * HR);
	const mesh = new THREE.Group();
	mesh.add(cap, bun);
	for (const o of [cap, bun]) {
		o.castShadow = o.receiveShadow = false;
		o.frustumCulled = false;
	}
	let up = first === 'knot' ? 1 : 0;
	let left = 0;
	let worn = first;
	return {
		mesh,
		wear(style, dt) {
			if (style !== worn) {
				worn = style;
				left = 1.2;
			}
			up = mix(up, style === 'knot' ? 1 : 0, ease(7, dt));
			bun.visible = up > 0.02;
			bun.scale.setScalar(clamp(up, 0.02, 1));
			if (left <= 0) return;
			left -= dt;
			const k = left <= 0 ? 1 : ease(7, dt);
			const a = now.array as Float32Array;
			const to = cuts[style];
			for (let i = 0; i < a.length; i++) a[i] += (to[i] - a[i]) * k;
			now.needsUpdate = true;
			g.computeVertexNormals();
		},
	};
}
