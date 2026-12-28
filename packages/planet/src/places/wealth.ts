/**
 * Wealth: a giant brass tap over a pond, never quite closed. What drips from it is gold until it
 * lands. Ten years of a small daily amount fill the pond, and things come to live in it.
 */
import * as THREE from 'three';
import { ball, box, glow, group, mat, mesh, post, turned, V3 } from '../kit.ts';
import { C } from '../color.ts';
import { ease, mix, ss } from '../math.ts';
import { pondAt, POND, R } from '../ground.ts';
import type { Place, Site } from './place.ts';

/** The middle of the pond, under the spout. */
const [PX, PZ] = [2.7, 2.5];
const SPOUT = 4.15;
const COINS = 7;
const RINGS = 5;

export default async function wealth(s: Site): Promise<Place> {
	const brass = mat('#d9a03f', { metalness: 0.92, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.2 });
	const worn = mat('#b57e2e', { metalness: 0.9, roughness: 0.36 });
	// The pipe rises behind the pond and bends over it.
	const path = new THREE.CatmullRomCurve3([V3(1.7, -0.6, -3.6), V3(1.7, 2.2, -3.6), V3(1.65, 4.6, -3.45), V3(1.2, 5.8, -2.4), V3(0.4, 5.8, -0.9), V3(0.02, 5.2, -0.06), V3(0, SPOUT + 0.35, 0)]);
	const tap = group(mesh(new THREE.TubeGeometry(path, 72, 0.44, 22), brass));
	const collar = (y: number, r: number, h: number) => {
		const o = mesh(turned([[r - 0.12, 0], [r, h * 0.2], [r, h * 0.8], [r - 0.12, h]], 40, 20), worn, 1.7, y, -3.6);
		tap.add(o);
	};
	collar(-0.1, 1.02, 0.42);
	collar(0.3, 0.72, 0.3);
	collar(3.1, 0.62, 0.34);
	// The lip it drips from.
	const lip = mesh(turned([[0.3, 0], [0.62, 0.02], [0.66, 0.2], [0.58, 0.46], [0.44, 0.62]], 40, 24), worn, 0, SPOUT - 0.12, 0);
	tap.add(lip);
	// The handle that never quite closes.
	const wheel = group(post(0.14, 0.18, 0.95, worn, 0.45, 18), mesh(ball(0.3, 24), brass, 0, 1.05, 0));
	for (let k = 0; k < 4; k++) {
		const a = (k / 4) * Math.PI * 2 + 0.4;
		const arm = mesh(new THREE.CapsuleGeometry(0.13, 0.62, 6, 14).rotateZ(Math.PI / 2), brass, Math.cos(a) * 0.5, 1.05, Math.sin(a) * 0.5);
		arm.rotation.y = -a;
		wheel.add(arm, mesh(ball(0.21, 18), brass, Math.cos(a) * 0.95, 1.05, Math.sin(a) * 0.95));
	}
	wheel.position.set(1.42, 5.45, -2.95);
	wheel.rotation.set(-0.3, 0, -0.2);
	tap.add(wheel);
	const big = s.hero(tap, [PX, PZ, 0], [PX - 0.85, PZ, 0, 0.8]);

	// The water: a sheet on the curve of the planet that rises in its bowl.
	const water = (() => {
		const n = 44;
		const g = new THREE.PlaneGeometry(1, 1, n, n);
		const P = g.attributes.position;
		for (let i = 0; i < P.count; i++) {
			const x = PX + P.getX(i) * 9.4;
			const z = PZ + P.getY(i) * 6.8;
			const a = x / R;
			P.setXYZ(i, Math.sin(a) * R, Math.cos(a) * Math.cos(z / R) * R, Math.sin(z / R) * R);
		}
		g.computeVertexNormals();
		const N = g.attributes.normal;
		if (N.getY(0) < 0) {
			const I = g.index!;
			for (let i = 0; i < I.count; i += 3) {
				const a = I.getX(i);
				I.setX(i, I.getX(i + 1));
				I.setX(i + 1, a);
			}
			g.computeVertexNormals();
		}
		const m = mat('#2f8fae', { roughness: 0.08, clearcoat: 0.8, clearcoatRoughness: 0.08, transparent: true, opacity: 0.86 });
		const o = new THREE.Mesh(g, m);
		o.receiveShadow = true;
		s.group.add(o);
		return o;
	})();

	// Coins on the way down, and what they turn into when they land.
	const coin = new THREE.InstancedMesh(turned([[0.001, 0.045], [0.2, 0.045], [0.215, 0.062], [0.25, 0.062], [0.262, 0.04], [0.262, -0.04], [0.25, -0.062], [0.215, -0.062], [0.2, -0.045], [0.001, -0.045]], 32, 40), mat('#ffcf4a', { metalness: 0.85, roughness: 0.2, emissive: C('#b06a00'), emissiveIntensity: 0.55 }), COINS);
	coin.frustumCulled = false;
	coin.castShadow = true;
	const bead = mesh(turned([[0.001, 0.42], [0.05, 0.28], [0.17, 0.04], [0.16, -0.1], [0.001, -0.2]], 24, 24), mat('#ffd970', { metalness: 0.5, roughness: 0.1, emissive: C('#c07a00'), emissiveIntensity: 0.5 }), 0, SPOUT - 0.2, 0);
	tap.add(bead);
	const ring = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2);
	const rings = Array.from({ length: RINGS }, () => {
		const o = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0, depthWrite: false }));
		s.group.add(o);
		return o;
	});
	const splash = new THREE.InstancedMesh(ball(0.05, 8), glow('#ffeeb8', 1.1), 16);
	splash.frustumCulled = false;
	s.group.add(splash);

	// Who comes to live here, in the order of the page's own notes: reeds, lily pads, a jetty, a boat, flowers.
	const shoreline = (n: number, from: number, to: number, out: number) => Array.from({ length: n }, () => {
		const a = mix(from, to, s.random());
		const r = 1 + out * (0.4 + s.random());
		return { x: PX + Math.cos(a) * 3.7 * r, z: PZ + Math.sin(a) * 2.5 * r };
	});
	const reeds = s.sown(new THREE.ConeGeometry(0.6, 1, 5).translate(0, 0.5, 0), mat('#7f9a3f'), shoreline(34, -0.5, 0.75, 0.12).map((p) => ({ ...p, s: 0.07, sy: 0.9 + s.random() * 0.9, rz: (s.random() - 0.5) * 0.25, ry: s.random() * 3 })), true);
	const tails = mat('#8a5a34');
	const heads = shoreline(7, -0.4, 0.6, 0.12).map((p) => {
		const k = s.put(group(post(0.02, 0.025, 1.5, mat('#7f9a3f'), 0.75, 6), mesh(new THREE.CapsuleGeometry(0.07, 0.26, 4, 10), tails, 0, 1.45, 0)), p.x, p.z, { s: 1 });
		return k;
	});
	const pad = new THREE.CircleGeometry(1, 28, 0.18, Math.PI * 2 - 0.36).rotateX(-Math.PI / 2);
	const padMat = mat('#5f9a48', { side: THREE.DoubleSide, roughness: 0.55 });
	const petal = new THREE.SphereGeometry(1, 10, 6).scale(0.12, 0.05, 0.3).translate(0, 0.05, 0.2);
	const pink = mat('#ffd3df', { roughness: 0.5, side: THREE.DoubleSide });
	const floats: { o: THREE.Group; x: number; z: number; bloom?: THREE.Group }[] = ([[0.75, 1.7, 0.42, 1], [1.2, 3.6, 0.36, 0], [4.5, 1.35, 0.48, 1], [5.0, 3.1, 0.34, 0], [3.7, 4.0, 0.3, 1]] as const).map(([x, z, r, flower]) => {
		const o = group(mesh(pad, padMat, 0, 0.015, 0, false));
		o.children[0].scale.setScalar(r);
		o.children[0].rotation.y = s.random() * 6;
		let bloom: THREE.Group | undefined;
		if (flower) {
			bloom = group(mesh(ball(0.07, 10), mat('#ffcf4a'), 0, 0.12, 0, false));
			for (const [n, up, k] of [[7, 0.35, 1], [5, 0.85, 0.8]]) {
				for (let j = 0; j < n; j++) {
					const p = mesh(petal, pink, 0, 0, 0, false);
					p.rotation.set(-up, (j / n) * Math.PI * 2, 0, 'YXZ');
					p.scale.setScalar(k);
					bloom.add(p);
				}
			}
			bloom.position.set(r * 0.3, 0.03, 0);
			o.add(bloom);
		}
		s.group.add(o);
		return { o, x, z, bloom };
	});
	const plank = mat('#a5794c', { roughness: 0.9 });
	const jetty = group();
	for (let k = 0; k < 7; k++) jetty.add(box(0.27, 0.06, 0.8, plank, -k * 0.31, 0.3));
	for (const [x, z] of [[0, 0.36], [0, -0.36], [-1.2, 0.36], [-1.2, -0.36]]) jetty.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), plank, x, 0.1, z));
	const pier = s.put(jetty, 6.7, 2.2, { turn: 0.1 });
	const paper = mat('#fffaf0', { side: THREE.DoubleSide, roughness: 0.7 });
	const hull = new THREE.BufferGeometry();
	hull.setAttribute('position', new THREE.Float32BufferAttribute([-0.75, 0.42, 0, -0.42, 0, 0.12, 0, 0.3, 0.34, 0, 0.3, 0.34, -0.42, 0, 0.12, 0.42, 0, 0.12, 0, 0.3, 0.34, 0.42, 0, 0.12, 0.75, 0.42, 0, -0.75, 0.42, 0, 0, 0.3, -0.34, -0.42, 0, -0.12, 0, 0.3, -0.34, 0.42, 0, -0.12, -0.42, 0, -0.12, 0, 0.3, -0.34, 0.75, 0.42, 0, 0.42, 0, -0.12, -0.36, 0.24, 0, 0.36, 0.24, 0, 0, 0.85, 0], 3));
	hull.computeVertexNormals();
	const boat = group(mesh(hull, paper));
	s.group.add(boat);
	// A stone on the shore for each year.
	s.sown(ball(1, 14), mat('#fff', { roughness: 0.85 }), Array.from({ length: 10 }, (_, k) => {
		const a = 0.95 + k * 0.21;
		return { x: PX + Math.cos(a) * 4.15, z: PZ + Math.sin(a) * 2.95, y: 0.03, s: 0.15 + 0.05 * s.random(), sy: 0.1, ry: k, c: ['#efe3cf', '#d9cdb9', '#e6d2b5'][k % 3] };
	}), true);
	await s.meadow(16000, [['#8a9440', '#c8c05c'], ['#969c46', '#d8ca68'], ['#838e41', '#b9b856']], 0.32, (x, z) => pondAt(x, z) > -0.35 || Math.hypot(x - 4.2, z + 1) < 1.1);
	s.fit(false);

	const source = new THREE.Object3D();
	s.group.add(source);
	const M = new THREE.Matrix4();
	const Q = new THREE.Quaternion();
	const E = new THREE.Euler();
	const top = V3();
	const land = V3();
	const p = V3();
	const surface = (x: number, z: number, y: number) => {
		const a = x / R;
		return p.set(Math.sin(a) * (R + y), Math.cos(a) * Math.cos(z / R) * (R + y), Math.sin(z / R) * (R + y));
	};
	const lift = { fill: 0.8, stage: 5, drops: 0 };
	return {
		who: 'hati',
		group: s.group,
		fit: s.fit,
		source,
		tick({ t, dt, act, near }) {
			const k = ease(1.8, dt);
			lift.fill = mix(lift.fill, mix(0.8, act.fill ?? 0.8, near), k);
			lift.stage = mix(lift.stage, mix(5, act.stage ?? 5, near), ease(1.4, dt));
			const level = mix(POND.floor - 0.03, POND.brim - 0.05, lift.fill ** 0.8);
			// The sheet keeps to the planet's curve as it rises.
			water.scale.setScalar((R + level) / R);
			const here = (n: number) => ss(n - 0.85, n - 0.15, lift.stage);
			reeds.scale.setScalar(1);
			reeds.visible = here(1) > 0.01;
			heads.forEach((h) => h.scale.setScalar(Math.max(1e-3, here(1))));
			floats.forEach((f, i) => {
				f.o.position.copy(surface(f.x, f.z, level + 0.01));
				f.o.rotation.set(f.z / R, 0.05 * Math.sin(t * 0.5 + i), -f.x / R);
				f.o.scale.setScalar(Math.max(1e-3, here(2) * ss(i * 0.12, i * 0.12 + 0.4, here(2))));
				f.bloom?.scale.setScalar(Math.max(1e-3, here(5) * 1.15));
			});
			pier.scale.setScalar(Math.max(1e-3, here(3)));
			boat.position.copy(surface(4.75 + 0.12 * Math.sin(t * 0.4), 2.45 + 0.06 * Math.sin(t * 0.55), level + 0.02 * Math.sin(t * 1.5)));
			boat.rotation.set(0.05 * Math.sin(t * 1.3), 0.5 + 0.1 * Math.sin(t * 0.3), -4.75 / R + 0.04 * Math.sin(t * 1.1));
			boat.scale.setScalar(Math.max(1e-3, here(4) * 1.05));

			// The drip: a bead swells at the lip, lets go, and is a coin until it touches the water.
			big.updateMatrix();
			lift.drops += dt * (act.drip === undefined ? 0.85 : mix(0.85, act.drip, near));
			top.set(0, SPOUT - 0.35, 0).applyMatrix4(big.matrix);
			land.copy(surface(Math.atan2(top.x, top.y) * R, top.z, level));
			const fallen = lift.drops % 1;
			bead.scale.setScalar(0.2 + 0.95 * ss(0.15, 1, fallen));
			for (let i = 0; i < COINS; i++) {
				// Coin i is the one that let go i drops ago; it falls for a second whatever the pace.
				const age = (fallen + i) / Math.max(0.3, act.drip === undefined ? 0.85 : mix(0.85, act.drip, near));
				const f = Math.min(1, (age / 0.95) ** 2);
				const alive = age < 0.95;
				p.lerpVectors(top, land, f);
				Q.setFromEuler(E.set(1.1 + age * 7 + i, age * 3, 0.4));
				M.compose(p, Q, V3(1, 1, 1).setScalar(alive ? 0.9 : 1e-4));
				coin.setMatrixAt(i, M);
				if (i < RINGS) {
					const since = age - 0.95;
					const o = rings[i];
					const k2 = since / 2.4;
					o.visible = since > 0 && k2 < 1;
					o.position.copy(land).setLength(land.length() + 0.012);
					o.quaternion.setFromUnitVectors(V3(0, 1, 0), p.copy(land).normalize());
					o.scale.setScalar(0.12 + 1.35 * Math.sqrt(Math.max(0, k2)));
					(o.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - k2) ** 1.6;
				}
			}
			coin.instanceMatrix.needsUpdate = true;
			const rate = Math.max(0.3, act.drip === undefined ? 0.85 : mix(0.85, act.drip, near));
			// The newest landing throws up a few gold beads.
			let since = 9;
			for (let i = 0; i < COINS; i++) {
				const a = (fallen + i) / rate - 0.95;
				if (a > 0 && a < since) since = a;
			}
			for (let j = 0; j < 16; j++) {
				const a = j * 2.4;
				const v = 0.7 + 0.5 * ((j * 0.618) % 1);
				const y = 2.7 * v * since - 5.2 * since * since;
				M.makeScale(1, 1, 1).setPosition(land.x + Math.cos(a) * v * since * 0.75, land.y + Math.max(0, y), land.z + Math.sin(a) * v * since * 0.75);
				if (y <= 0 || since > 0.7) M.makeScale(1e-4, 1e-4, 1e-4);
				splash.setMatrixAt(j, M);
			}
			splash.instanceMatrix.needsUpdate = true;
			source.position.copy(land);
		},
	};
}
