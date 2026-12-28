/** Health: a wide path of steps up a green hill, with lunch waiting at the bottom. Hold the button and Gulp runs it. */
import * as THREE from 'three';
import { ball, box, group, mat, mesh, post, roundRect, slab, V3 } from '../kit.ts';
import { C } from '../color.ts';
import { clamp, ease, mix, ss } from '../math.ts';
import { trail } from '../ground.ts';
import type { Place, Site } from './place.ts';

const STEPS = 17;

export default async function health(s: Site): Promise<Place> {
	const stone = mat('#fff', { roughness: 0.9 });
	const tread = slab(roundRect(2.5, 0.62, 0.16), 0.3, 0.05, 6).rotateX(-Math.PI / 2);
	const steps = new THREE.InstancedMesh(tread, stone, STEPS);
	const M = new THREE.Matrix4();
	const Q = new THREE.Quaternion();
	const way = (u: number) => {
		const [a, b] = [trail(u - 0.02), trail(u + 0.02)];
		return Math.atan2(b.x - a.x, b.z - a.z);
	};
	for (let k = 0; k < STEPS; k++) {
		const u = 0.09 + (0.9 * k) / (STEPS - 1);
		const p = trail(u);
		Q.setFromAxisAngle(V3(0, 1, 0), way(u) + Math.sin(k * 5.3) * 0.05);
		steps.setMatrixAt(k, M.compose(s.at(p.x, p.z, 0.02), Q, V3(1 - 0.18 * u, 1, 1)));
		steps.setColorAt(k, C(['#fdf6e6', '#f4e9d2', '#fbeedb'][k % 3]));
	}
	steps.castShadow = steps.receiveShadow = true;
	steps.computeBoundingSphere();
	s.group.add(steps);

	// Somewhere to be going: one round tree at the top.
	const leaves = mat('#4f9f46', { roughness: 0.85 });
	const tree = group(post(0.11, 0.18, 1.5, mat('#8a5f3d'), 0.7, 10));
	for (const [x, y, z, r] of [[0, 2.1, 0, 0.95], [0.6, 1.75, 0.2, 0.6], [-0.6, 1.8, 0.1, 0.62], [0.1, 2.75, -0.1, 0.6]]) tree.add(mesh(ball(r, 20), leaves, x, y, z));
	s.put(tree, 5.2, -6.7, { s: 1.05 });

	// Lunch.
	const cloth = mat('#fff');
	cloth.onBeforeCompile = (q) => {
		q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;');
		q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <color_fragment>', '#include <color_fragment>\nvec2 k=step(.5,fract(vQ.xz/.62+.25)); diffuseColor.rgb=mix(vec3(1.,.93,.9),vec3(.9,.3,.36),(k.x+k.y)*.4);');
	};
	const lunch = group(mesh(slab(roundRect(2.3, 1.75, 0.08), 0.05, 0.015, 4).rotateX(-Math.PI / 2), cloth, 0, 0.05, 0, false));
	const straw = mat('#c9955a', { roughness: 0.9 });
	const basket = group(box(0.72, 0.44, 0.5, straw, 0, 0.3), box(0.78, 0.08, 0.56, mat('#b27f47'), 0, 0.53));
	const handle = mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 24, Math.PI), straw, 0, 0.55, 0);
	basket.add(handle);
	basket.position.set(-0.5, 0, -0.25);
	basket.rotation.y = 0.3;
	const apple = mesh(ball(0.17, 18), mat('#e5383f', { roughness: 0.3, clearcoat: 0.6 }), 0.32, 0.22, 0.32);
	const bread = mesh(slab(new THREE.Shape([[0, 0], [0.62, 0], [0, 0.62]].map(([x, y]) => new THREE.Vector2(x, y))), 0.24, 0.03, 4).rotateX(-Math.PI / 2), mat('#f1cf94'), 0.3, 0.2, 0);
	lunch.add(basket, apple, bread);
	s.hero(lunch, [-2.75, 0.9, 0.35], [-1.75, 1.7, 0.35, 0.78]);

	const path: { x: number; z: number }[] = [];
	for (let u = 0; u <= 1; u += 0.05) path.push(trail(u));
	const trodden = (x: number, z: number) => Math.hypot(x + 2.4, z - 1.1) < 1.6 || path.some((p) => Math.hypot(x - p.x, z - p.z) < 1.25);
	await s.meadow(17000, [['#5a9c41', '#98d25e'], ['#63a646', '#abda6b'], ['#549542', '#86c95a']], 0.3, trodden);
	const dots = Array.from({ length: 40 }, () => ({ x: (s.random() - 0.5) * 17, z: 5 - s.random() * 12, y: 0.26, s: 0.05 + s.random() * 0.03, c: ['#ffffff', '#ffe27a', '#ffb0bd'][(s.random() * 3) | 0] })).filter((d) => !trodden(d.x, d.z));
	s.sown(ball(1, 8), mat('#fff'), dots);
	s.fit(false);

	const source = new THREE.Object3D();
	s.group.add(source);
	let u = 0;
	let legs = 0;
	let pace = 0;
	/** 0 on its feet … 1 down in the grass in front of the steps. */
	let down = 0;
	const here = { x: 0, z: 0, y: 0, turn: 0, run: 0, pace: 0 };
	return {
		who: 'gulp',
		group: s.group,
		fit: s.fit,
		source,
		tick({ dt, act, near }) {
			const to = (act.run ?? 0) * near;
			u = mix(u, to, ease(6, dt));
			legs = mix(legs, (act.legs ?? 0) * near, ease(7, dt));
			pace += dt * 9.4 * Math.abs(legs);
			// Up the steps by the button; back at the bottom, facing the visitor, when there's no act.
			const at = 0.04 + 0.86 * u;
			const p = trail(at);
			const on = ss(0, 0.06, u);
			down = clamp(down + (act.rest ? dt : -dt) / 0.9);
			const off = ss(0, 0.55, down);
			here.x = p.x * on + 0.4 * off;
			here.z = p.z * on + 1.5 * off;
			here.y = 0.2 * ss(0.05, 0.12, u) + 0.5 * Math.sin(Math.PI * off);
			// Up, its back to the visitor; down again, coming towards them.
			const up = way(at);
			here.turn = legs < 0 ? (up > 0 ? up - Math.PI : up + Math.PI) * ss(0.02, 0.2, -legs) * 0.8 : up * ss(0.02, 0.2, legs) * 0.8;
			here.run = Math.abs(legs);
			here.pace = pace;
			source.position.copy(s.at(here.x, here.z, here.y + 2.2));
		},
		stand: () => here,
		mind(c) {
			c.rest = ss(0.5, 1, down);
		},
	};
}
