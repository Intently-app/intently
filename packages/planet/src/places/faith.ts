/**
 * Faith: a single lantern on still water. Nothing here plays: no face, no antics, only Hush keeping a
 * small light at the shore, and the lantern brightening as you hold it.
 */
import * as THREE from 'three';
import { ball, glow, group, halo, mat, mesh, softDot, turned, V3 } from '../kit.ts';
import { C } from '../color.ts';
import { clamp, ease, mix } from '../math.ts';
import { lakeAt } from '../ground.ts';
import type { Place, Site } from './place.ts';

const FLIES = 26;
/** How deep the lake is. */
const BED = 0.6;

/** The lantern itself; `dim` makes the copy that lies in the water. */
function lantern(dim: boolean) {
	const brass = dim ? glow('#8a5a24', 0.35) : mat('#b8863f', { metalness: 0.85, roughness: 0.32 });
	const dark = dim ? brass : mat('#7a5527', { metalness: 0.8, roughness: 0.4 });
	const g = group(
		mesh(turned([[0.001, 0.0], [1.0, 0.0], [1.12, 0.1], [1.05, 0.24], [0.86, 0.34], [0.84, 0.44], [0.001, 0.44]], 40, 40), dark),
		mesh(turned([[0.92, 2.3], [1.08, 2.4], [1.02, 2.52], [0.72, 2.86], [0.34, 3.12], [0.24, 3.3], [0.001, 3.34]], 40, 40), brass),
		mesh(ball(0.15, 16), brass, 0, 3.42, 0),
	);
	const loop = mesh(new THREE.TorusGeometry(0.3, 0.05, 10, 30), brass, 0, 3.82, 0);
	g.add(loop);
	const bar = new THREE.CylinderGeometry(0.045, 0.045, 1.95, 8);
	for (let k = 0; k < 8; k++) {
		const a = (k / 8) * Math.PI * 2 + 0.2;
		g.add(mesh(bar, brass, Math.cos(a) * 0.84, 1.38, Math.sin(a) * 0.84));
	}
	const arches = mesh(new THREE.TorusGeometry(0.84, 0.04, 8, 48).rotateX(Math.PI / 2), brass, 0, 1.95, 0);
	g.add(arches);
	const pane = new THREE.Mesh(
		new THREE.CylinderGeometry(0.76, 0.76, 1.9, 36, 1, true).translate(0, 1.38, 0),
		new THREE.MeshBasicMaterial({ color: '#ffb256', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }),
	);
	const flame = new THREE.Mesh(turned([[0.001, 1.0], [0.1, 0.62], [0.24, 0.24], [0.16, 0.02], [0.001, 0]], 20, 24), glow('#ffe2a6', 2));
	flame.position.y = 0.9;
	g.add(pane, flame);
	return { g, pane, flame };
}

export default async function faith(s: Site): Promise<Place> {
	const lamp = lantern(false);
	const shine = halo('#ffae52', 8.5, 0.3);
	shine.position.set(0, 1.5, 0.9);
	const lit = new THREE.Object3D();
	lit.position.set(0, 1.5, 0.2);
	lamp.g.add(shine, lit);
	const float = group(lamp.g);
	const big = s.hero(float, [3.7, -0.5, 0], [2.0, -0.7, 0, 0.82], BED);

	// The same lantern the other way up: the water is that still.
	const twin = lantern(true);
	twin.g.scale.y = -1;
	const ghost = group(twin.g);
	ghost.traverse((o) => {
		const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
		if (!m) return;
		o.castShadow = o.receiveShadow = false;
		o.renderOrder = 5;
		m.transparent = true;
		m.depthTest = false;
		m.depthWrite = false;
		m.blending = THREE.AdditiveBlending;
	});
	s.hero(ghost, [3.7, -0.5, 0], [2.0, -0.7, 0, 0.82], BED);
	const streak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softDot(), color: '#ff9d3f', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
	streak.rotation.x = -Math.PI / 2;
	streak.scale.set(3.4, 11, 1);
	streak.position.set(0, 0.05, 3.2);
	float.add(streak);

	const flies = new THREE.InstancedMesh(ball(0.035, 8), glow('#ffe39a', 2), FLIES);
	flies.frustumCulled = false;
	s.group.add(flies);
	const home = Array.from({ length: FLIES }, () => ({ x: (s.random() - 0.5) * 13, z: 3 - s.random() * 7, y: 0.6 + s.random() * 3.6, r: s.random() }));

	const reeds = Array.from({ length: 200 }, () => ({ x: (s.random() - 0.4) * 9, z: 5 - s.random() * 11 })).filter((p) => {
		const d = lakeAt(p.x, p.z);
		return d > -0.7 && d < 0.15 && Math.abs(p.z) > 1.1;
	}).slice(0, 26);
	s.sown(new THREE.ConeGeometry(0.6, 1, 5).translate(0, 0.5, 0), mat('#22406b'), reeds.map((p) => ({ ...p, s: 0.055, sy: 0.7 + s.random() * 1.1, rz: (s.random() - 0.5) * 0.25, ry: s.random() * 3 })));
	await s.meadow(13000, [['#2b456b', '#46698e'], ['#304c73', '#517695'], ['#273f64', '#3d5d83']], 0.3, (x, z) => lakeAt(x, z) > -0.4);
	s.fit(false);

	let glowing = 0.55;
	const M = new THREE.Matrix4();
	const at = V3();
	const heart = V3();
	return {
		who: 'hush',
		group: s.group,
		fit: s.fit,
		source: lit,
		lamp: { at: lit, color: C('#ffa24a'), power: 40, reach: 15 },
		tick({ t, dt, act, near }) {
			const held = Math.max(act.light ?? 0, Math.min(1, (act.progress ?? 0) * 1.4));
			glowing = mix(glowing, mix(0.6, 0.22 + 0.78 * held, near), ease(4, dt));
			const breath = 1 + 0.03 * Math.sin(t * 1.7) + 0.015 * Math.sin(t * 5.3);
			const L = glowing * breath;
			for (const [l, k] of [[lamp, 1], [twin, 0.5]] as const) {
				l.flame.scale.set(0.75 + 0.35 * L, 0.55 + 0.6 * L, 0.75 + 0.35 * L);
				(l.flame.material as THREE.MeshBasicMaterial).color.set('#ffe2a6').multiplyScalar((0.7 + 1.9 * L) * k);
				const p = l.pane.material as THREE.MeshBasicMaterial;
				p.color.set('#ffae52').multiplyScalar(k * (0.25 + 1.15 * L));
				p.opacity = 0.22 + 0.4 * L;
			}
			(shine.material as THREE.SpriteMaterial).opacity = 0.06 + 0.4 * L;
			(streak.material as THREE.MeshBasicMaterial).opacity = 0.08 + 0.42 * L;
			// It rides very low swells; its copy goes the other way.
			const rise = 0.03 * Math.sin(t * 0.6);
			float.position.y = -0.05 + rise;
			ghost.position.y = -0.02 - rise;
			float.rotation.z = 0.012 * Math.sin(t * 0.5);
			ghost.rotation.z = -float.rotation.z;
			ghost.scale.x = 1 + 0.02 * Math.sin(t * 1.1);
			big.updateMatrix();
			heart.set(0, 1.7, 0).applyMatrix4(big.matrix);
			home.forEach((f, i) => {
				at.copy(s.at(f.x + 0.5 * Math.sin(t * 0.3 + i), f.z + 0.4 * Math.cos(t * 0.24 + i * 2), f.y + 0.3 * Math.sin(t * 0.5 + i * 3)));
				at.lerp(heart, 0.45 * L * near * f.r);
				const k = clamp(0.5 + 0.7 * Math.sin(t * (0.9 + f.r) + i * 5));
				M.makeScale(k, k, k).setPosition(at);
				flies.setMatrixAt(i, M);
			});
			flies.instanceMatrix.needsUpdate = true;
		},
		mind(c, { near, act }) {
			// Hush keeps its light, and keeps its eyes closed: no face beside the verse.
			c.wakeUp = 0;
			c.look.near = 0;
			c.val.glow = Math.max(c.val.glow, 0.2 + 0.2 * near * (act.light ?? 0));
		},
	};
}
