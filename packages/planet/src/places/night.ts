/** Where the day begins and ends: a tent, a small fire, and Duar, the old doorway. */
import * as THREE from 'three';
import { ball, glow, group, halo, mat, mesh, turned, V3 } from '../kit.ts';
import { C } from '../color.ts';
import type { Place, Site } from './place.ts';

export default async function night(s: Site): Promise<Place> {
	const { sin, cos, PI } = Math;
	const tri = (a: number[]) => {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
		g.computeVertexNormals();
		return g;
	};
	const [w, h, l] = [1.5, 2.5, 1.6];
	const cloth = mat('#3d4c85', { roughness: 0.9, side: THREE.DoubleSide });
	const inside = glow('#ffb765', 1.25);
	inside.side = THREE.DoubleSide;
	const tent = group(
		mesh(tri([-w, 0, l, 0, h, l, 0, h, -l, -w, 0, l, 0, h, -l, -w, 0, -l, w, 0, l, 0, h, -l, 0, h, l, w, 0, l, w, 0, -l, 0, h, -l, -w, 0, -l, 0, h, -l, w, 0, -l]), cloth),
		new THREE.Mesh(tri([-w * 0.9, 0, l - 0.02, 0, h * 0.93, l - 0.02, w * 0.9, 0, l - 0.02]), inside),
		mesh(tri([-w, 0, l, -0.5, 0, l + 0.22, 0, h, l, w, 0, l, 0, h, l, 0.44, 0, l + 0.28]), cloth),
	);
	s.hero(tent, [3.9, -2.4, -0.4], [2.1, -2.4, -0.35, 0.86]);

	const fire = group();
	const stone = mat('#8a6a58');
	for (let j = 0; j < 8; j++) fire.add(mesh(ball(0.15, 10), stone, cos((j / 8) * PI * 2) * 0.44, 0.05, sin((j / 8) * PI * 2) * 0.44));
	const wood = mat('#5b3a29');
	for (let j = 0; j < 3; j++) {
		const b = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.74, 8), wood, 0, 0.1, 0);
		b.rotation.set(PI / 2, 0, j * 1.05, 'ZYX');
		fire.add(b);
	}
	const flames = ([['#ff7a2e', 0.28, 0.72], ['#ffb347', 0.2, 0.54], ['#fff0b0', 0.1, 0.32]] as const).map(([c, r, top]) => {
		const m = new THREE.Mesh(turned([[0.001, top], [r * 0.45, top * 0.55], [r, top * 0.2], [r * 0.6, 0], [0.001, 0]], 14, 16), glow(c, 1.6));
		m.position.y = 0.08;
		fire.add(m);
		return m;
	});
	const shine = halo('#ff8a3d', 2.6, 0.3);
	shine.position.set(0, 0.5, 0.4);
	const warm = new THREE.Object3D();
	warm.position.set(0, 0.8, 0.2);
	fire.add(shine, warm);
	s.hero(fire, [1.9, 0.9, 0], [1.5, 0.9, 0, 0.9]);
	s.fit(false);

	return {
		who: 'duar',
		group: s.group,
		fit: s.fit,
		source: warm,
		lamp: { at: warm, color: C('#ff9a55'), power: 26, reach: 13 },
		tick({ t }) {
			flames.forEach((m, j) => m.scale.copy(V3(1 + 0.1 * sin(t * 9 + j), 1 + 0.22 * sin(t * 11 + j * 2), 1 + 0.1 * cos(t * 8 + j))));
		},
	};
}
