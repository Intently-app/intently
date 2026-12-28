/** Relationships: someone left the light on. Each lantern on the way to the house is a visit still ahead. */
import * as THREE from 'three';
import { ball, box, glow, group, halo, mat, mesh } from '../kit.ts';
import { C } from '../color.ts';
import { ease, mix, ss } from '../math.ts';
import type { Place, Site } from './place.ts';

const MOST = 2000;

export default async function relationships(s: Site): Promise<Place> {
	const wall = mat('#e9c4a4', { roughness: 0.92 });
	const roof = mat('#a5503f', { roughness: 0.85 });
	const wood = mat('#6d4230', { roughness: 0.85 });
	const pane = glow('#ffc069', 1.7);
	const [w, h, d] = [4.2, 2.7, 3];
	const house = group(box(w, h, d, wall));
	const gable = new THREE.Shape();
	gable.moveTo(-w / 2, 0);
	gable.lineTo(w / 2, 0);
	gable.lineTo(0, 1.9);
	const loft = new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }).translate(0, h, -d / 2);
	house.add(mesh(loft, wall));
	const slope = Math.hypot(w / 2 + 0.35, 2.15);
	for (const side of [-1, 1]) {
		const r = box(slope, 0.2, d + 0.8, roof, (side * (w / 2 + 0.3)) / 2, h + 0.98);
		r.rotation.z = -side * Math.atan2(1.98, w / 2 + 0.2);
		house.add(r);
	}
	house.add(box(0.62, 1.5, 0.62, mat('#b06a55', { roughness: 0.9 }), 1.15, h + 1.65, -0.4));
	const front = d / 2 + 0.02;
	const windowAt = (x: number, y: number, ww: number, hh: number, pane: THREE.Material) => {
		house.add(box(ww + 0.18, hh + 0.18, 0.08, wood, x, y, front), box(ww, hh, 0.1, pane, x, y, front + 0.02), box(0.06, hh, 0.13, wood, x, y, front + 0.03), box(ww, 0.06, 0.13, wood, x, y, front + 0.03));
	};
	windowAt(-1.25, 1.55, 0.85, 0.9, pane);
	// Two live here: this window is the other one's.
	const other = glow('#ffc069', 1.7);
	windowAt(1.3, 1.55, 0.85, 0.9, other);
	const [dark, warm] = [C('#3a2f45'), other.color.clone()];
	const shine = halo('#ffb45e', 3, 0);
	shine.position.set(1.3, 1.55, front + 0.4);
	house.add(shine);
	const round = mesh(new THREE.CircleGeometry(0.34, 28), pane, 0, h + 0.8, front + 0.03, false);
	const rim = mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 32), wood, 0, h + 0.8, front + 0.03);
	// The door stands open.
	const doorway = box(1.05, 1.95, 0.1, glow('#ffd08a', 1.9), 0, 0.98, front);
	const frame = [box(0.12, 2.1, 0.18, wood, -0.58, 1.05, front), box(0.12, 2.1, 0.18, wood, 0.58, 1.05, front), box(1.28, 0.12, 0.18, wood, 0, 2.08, front)];
	const door = group(box(1, 1.92, 0.08, mat('#c8543f', { roughness: 0.6 }), 0.5, 0.97));
	door.position.set(-0.52, 0, front + 0.05);
	door.rotation.y = -2.0;
	const spill = halo('#ffb45e', 5.2, 0.34);
	spill.position.set(0, 1.1, front + 0.4);
	const lit = new THREE.Object3D();
	lit.position.set(0, 1.35, front + 1.1);
	house.add(round, rim, doorway, ...frame, door, spill, lit, box(1.7, 0.14, 0.8, mat('#d8b79a'), 0, 0.07, front + 0.42));
	const smoke = Array.from({ length: 5 }, (_, i) => {
		const o = mesh(ball(0.26, 14), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, transparent: true, depthWrite: false }), 0, 0, 0, false);
		house.add(o);
		return { o, i };
	});
	const big = s.hero(house, [3.9, -4.6, -0.3], [1.8, -4.8, -0.2, 0.84]);

	// The lanterns: first two by two along the way to the door, and when there are many, out over the field.
	const lights = new THREE.InstancedMesh(ball(1, 10), glow('#ffc878', 1.9), MOST);
	lights.frustumCulled = false;
	s.group.add(lights);
	const M = new THREE.Matrix4();
	const spread = Array.from({ length: MOST }, () => [s.random(), s.random(), s.random()]);
	let drawn = -1;
	let shown = 64;
	let lit2: number | undefined;
	let tall = false;
	const lay = (n: number) => {
		const [hx, hz] = tall ? [1.8, -4.8] : [3.9, -4.6];
		const [dx, dz] = [hx - 0.45, hz + 2.1];
		// How wide the river of lights runs: two by two for a few, a whole field for thousands.
		const wide = 0.55 + 2.4 * ss(120, 1500, n);
		for (let k = 0; k < n; k++) {
			const pair = k % 2 ? 1 : -1;
			const u = n < 200 ? ((k >> 1) + 0.5) / Math.ceil(n / 2) : (k + 0.5) / n;
			const [a, b, c] = spread[k];
			// From the corner of the field nearest the visitor, round in front of Peek, and up to the door.
			const e = u ** 0.86;
			const cx = mix(tall ? -1.6 : -2.6, dx, e) + (tall ? 1.1 : 2.6) * Math.sin(e * Math.PI) * (1 - 0.55 * e);
			const cz = mix(5.6, dz, e);
			const loose = ss(120, 700, n);
			const off = pair * wide * mix(1, 0.62, e) * mix(1, a, loose);
			const x = cx + off;
			const z = cz + off * 0.25 + (b - 0.5) * loose * 0.8;
			const y = 0.2 + 0.45 * c * c * loose;
			const r = mix(0.075, 0.036, ss(60, 900, n)) * (0.85 + 0.3 * c);
			const p = s.at(x, z, y);
			M.makeScale(r, r, r).setPosition(p);
			lights.setMatrixAt(k, M);
		}
		lights.count = n;
		lights.instanceMatrix.needsUpdate = true;
	};
	await s.meadow(16000, [['#4d7350', '#86a06e'], ['#557a54', '#99ac77'], ['#476a50', '#78946b']], 0.32, (x, z) => Math.hypot(x - 3.6, z + 4.4) < 2.6);
	s.fit(false);

	return {
		who: 'peek',
		group: s.group,
		fit(on) {
			tall = on;
			drawn = -1;
			s.fit(on);
		},
		source: lit,
		lamp: { at: lit, color: C('#ffb062'), power: 34, reach: 14 },
		tick({ t, dt, light, act, near }) {
			shown = mix(shown, mix(64, act.visits ?? 64, near), ease(2.6, dt));
			const n = Math.min(MOST, Math.round(shown));
			if (n !== drawn) lay((drawn = n));
			(lights.material as THREE.MeshBasicMaterial).color.set('#ffc878').multiplyScalar(1.3 + 0.8 * light.dark + 0.1 * Math.sin(t * 2.2));
			const on = act.answered ?? 1;
			lit2 = mix(lit2 ?? on, on, ease(3.2, dt));
			other.color.lerpColors(dark, warm, lit2);
			shine.material.opacity = act.answered === undefined ? 0 : 0.6 * lit2;
			big.updateMatrix();
			for (const { o, i } of smoke) {
				const k = (t * 0.11 + i / smoke.length) % 1;
				o.position.set(1.15 + 1.5 * k * k + 0.12 * Math.sin(t + i), h + 2.5 + 2.4 * k, -0.4);
				o.scale.setScalar(0.45 + 1.3 * k);
				const m = o.material as THREE.MeshStandardMaterial;
				m.opacity = 0.5 * ss(0, 0.15, k) * (1 - ss(0.45, 1, k));
				m.color.copy(light.cloud);
			}
		},
	};
}
