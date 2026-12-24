/**
 * Time: one giant dandelion, and each of its seeds is a week. The weeks already lived have flown; the
 * one you're in glows. (The seeds are counted, so the clock is honest: 4,160 for a life of eighty years.)
 */
import * as THREE from 'three';
import { ball, group, halo, mat, mesh, V3 } from '../kit.ts';
import { C } from '../color.ts';
import { clamp, ease, mix, ss } from '../math.ts';
import type { Place, Site } from './place.ts';

const WEEKS = 4160;
const HEAD = 1.95;
const TOP = 5.1;

const SEED = {
	vertex: /* glsl */ `attribute vec4 way; attribute vec2 bit; uniform float uGone,uT,uFade,uSize; uniform vec3 uSunL; varying float vA,vK;
	vec3 turn(vec3 p, vec3 to){ vec3 x=normalize(cross(vec3(.31,.2,.93),to)), z=cross(x,to); return x*p.x+to*p.y+z*p.z; }
	void main(){
		float order=way.w, late=uGone-order, r=bit.x; vec3 d=way.xyz, p; float s=1., a=1.;
		if(late<=0.){ float sway=sin(uT*1.1+d.x*4.+r*3.)*.02; p=turn(position*uSize,normalize(d+vec3(sway,0.,sway)))+d*bit.y; }
		else {
			// Just left: carried off by the wind, turning. A few of the earlier ones are still up there.
			float go=min(late*9.,1.), up=fract(uT*.018+r*7.); float far=step(1.,go)*step(r,.05); go=mix(go,up,far);
			a=(1.-smoothstep(.35,1.,go)); a=mix(a,smoothstep(0.,.12,up)*(1.-smoothstep(.7,1.,up)),far); s=mix(1.,1.5,far)*step(.02,a);
			vec3 wind=vec3(6.5+3.*sin(r*40.),3.2+2.6*sin(r*91.),1.5*sin(r*23.)-1.)*go*go*(1.+far*.7)+vec3(sin(go*9.+r*20.),cos(go*7.+r*31.),sin(go*8.))*.35*go;
			p=turn(position*uSize*s,normalize(d+vec3(.6,1.2,0.)*go))+d*bit.y+wind;
		}
		vA=a*uFade; vK=.62+.38*dot(d,uSunL)*step(late,0.)+.2*position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
	}`,
	fragment: 'varying float vA,vK; uniform vec3 uLit,uDim; void main(){ if(vA<.01) discard; gl_FragColor=vec4(mix(uDim,uLit,clamp(vK,0.,1.15)),vA); }',
};

/** One seed: a hair of a stalk and a small parachute. */
function seedShape() {
	const v: number[] = [];
	const blade = (a: number, r0: number, y0: number, r1: number, y1: number, w: number) => {
		const [c, s] = [Math.cos(a), Math.sin(a)];
		v.push(c * r0 - s * w, y0, s * r0 + c * w, c * r0 + s * w, y0, s * r0 - c * w, c * r1, y1, s * r1);
	};
	blade(0, 0, 0, 0, -0.42, 0.012);
	for (let k = 0; k < 7; k++) blade((k / 7) * Math.PI * 2, 0, 0, 0.2, 0.14, 0.016);
	const g = new THREE.InstancedBufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
	return g;
}

export default async function time(s: Site): Promise<Place> {
	const U = { uGone: { value: 0.36 }, uT: s.U.uT, uFade: { value: 1 }, uSize: { value: 1 }, uSunL: { value: V3(0, 1, 0) }, uLit: { value: C('#fff') }, uDim: { value: C('#fff') } };
	const seeds = seedShape();
	const way = new Float32Array(WEEKS * 4);
	const bit = new Float32Array(WEEKS * 2);
	for (let i = 0; i < WEEKS; i++) {
		const y = 1 - (2 * (i + 0.5)) / WEEKS;
		const r = Math.sqrt(1 - y * y);
		const a = i * 2.39996;
		const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
		// They leave from the windward side, unevenly, the way a real one is blown bare.
		const order = clamp(0.5 + 0.36 * (0.86 * x + 0.4 * y) + 0.2 * (s.random() - 0.5) + 0.07 * Math.sin(x * 9 + z * 7), 0, 1);
		way.set([x, y, z, order], i * 4);
		bit.set([s.random(), HEAD * (0.9 + 0.1 * s.random())], i * 2);
	}
	// The order made even: exactly that share of the seeds has left.
	const rank = Array.from({ length: WEEKS }, (_, i) => i).sort((a, b) => way[a * 4 + 3] - way[b * 4 + 3]);
	rank.forEach((id, n) => (way[id * 4 + 3] = (n + 0.5) / WEEKS));
	seeds.setAttribute('way', new THREE.InstancedBufferAttribute(way, 4));
	seeds.setAttribute('bit', new THREE.InstancedBufferAttribute(bit, 2));
	seeds.instanceCount = WEEKS;
	const fluff = new THREE.Mesh(seeds, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SEED.vertex, fragmentShader: SEED.fragment, side: THREE.DoubleSide, transparent: true, depthWrite: true }));
	fluff.frustumCulled = false;

	const green = mat('#7f9a4d');
	const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.7, -0.2, 0), V3(-0.35, 1.6, 0.1), V3(-0.05, 3.4, 0), V3(0, TOP, 0)]), 32, 0.13, 10), green);
	stem.castShadow = true;
	const heart = mesh(ball(0.42, 20), mat('#b99f6f'), 0, TOP, 0);
	const crown = group(fluff);
	crown.position.y = TOP;
	// Something soft for the sun to cast on the meadow: the fluff itself is too fine.
	const shade = new THREE.Mesh(ball(HEAD * 0.96, 16), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
	shade.position.y = TOP;
	shade.castShadow = true;
	const bloom = group(stem, heart, crown, shade);
	// The leaves at its foot.
	const leaf = new THREE.Shape();
	leaf.moveTo(0, 0);
	leaf.bezierCurveTo(0.5, 0.5, 0.42, 1.5, 0, 2.3);
	leaf.bezierCurveTo(-0.42, 1.5, -0.5, 0.5, 0, 0);
	const leafMat = mat('#7d9a45', { side: THREE.DoubleSide });
	for (let k = 0; k < 6; k++) {
		const g = new THREE.ShapeGeometry(leaf, 10);
		const P = g.attributes.position;
		for (let i = 0; i < P.count; i++) P.setZ(i, 0.12 * P.getY(i) ** 2 - 0.5 * Math.abs(P.getX(i)));
		g.computeVertexNormals();
		const m = mesh(g, leafMat, -0.7, 0, 0);
		m.rotation.set(0.95, 0, 0);
		const o = group(m);
		m.position.set(0, 0, 0);
		o.position.x = -0.7;
		o.rotation.y = k * 1.05 + 0.3;
		bloom.add(o);
	}
	const big = s.hero(bloom, [3.3, -1.9, 0.2], [1.75, -2.2, 0.2, 0.84]);

	// This week.
	const now = group();
	const one = new THREE.Mesh(seedShape(), new THREE.MeshBasicMaterial({ color: C('#ffd9a0').multiplyScalar(2.2), side: THREE.DoubleSide }));
	one.scale.setScalar(2.6);
	(one.geometry as THREE.InstancedBufferGeometry).instanceCount = 1;
	const shine = halo('#ff9a3d', 2.1, 1);
	const core = new THREE.Mesh(ball(0.07, 12), new THREE.MeshBasicMaterial({ color: C('#fff0d0').multiplyScalar(2.4) }));
	now.add(one, shine, core);
	s.group.add(now);

	// Loop's own site lays the week out at Niya's feet: seven stones, and a seed comes down to each day
	// something is planned for.
	const stone = ball(0.24, 18).scale(1, 0.86, 1);
	const days = Array.from({ length: 7 }, (_, d) => {
		const a = (d - 3) / 3;
		const [x, z] = [1.95 * a, 2.5 - 0.95 * a * a];
		const m = mat('#f4ead6', { roughness: 0.95, emissive: C('#ff8a2b'), emissiveIntensity: 0 });
		const rock = s.put(mesh(stone, m), x, z, { lift: 0.2 });
		const glint = halo('#ff9a3d', 1.15, 0);
		const seed = group(new THREE.Mesh(one.geometry, one.material), glint, new THREE.Mesh(core.geometry, core.material));
		seed.children[0].scale.setScalar(2.3);
		seed.visible = false;
		s.group.add(seed);
		return { rock, m, seed, glint, from: V3(-0.5 + 0.25 * d, 0.45 - 0.3 * Math.abs(a), 0.95).normalize().multiplyScalar(HEAD + 0.1), to: s.at(x, z, 0.98) };
	});
	/** The seed in the air, for Niya to follow. */
	let flying: THREE.Vector3 | undefined;

	const petals = (() => {
		const v: number[] = [];
		for (let i = 0; i < 11; i++) {
			const a = (i / 11) * Math.PI * 2;
			for (const [b, r, y] of [[a - 0.27, 0.35, 0.02], [a, 1.1, 0.1], [a + 0.27, 0.35, 0.02], [a + 0.27, 0.35, 0.02], [0, 0, 0], [a - 0.27, 0.35, 0.02]]) v.push(Math.cos(b) * r, y, Math.sin(b) * r);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
		g.computeVertexNormals();
		return g;
	})();
	const daisies = Array.from({ length: 34 }, () => ({ x: (s.random() - 0.5) * 17, z: 5.5 - s.random() * 11, y: 0.36 + s.random() * 0.12, s: 0.12 + s.random() * 0.06, rx: 0.4 + s.random() * 0.4, ry: s.random() * 6 })).filter((d) => Math.abs(d.z) > 1 && Math.hypot(d.x - 3, d.z + 1.9) > 1);
	s.sown(petals, mat('#fffaf2', { side: THREE.DoubleSide, emissive: C('#ffd9c0'), emissiveIntensity: 0.15 }), daisies);
	s.sown(ball(0.34, 10), mat('#ffc23d', { emissive: C('#ff9d1f'), emissiveIntensity: 0.2 }), daisies.map((d) => ({ ...d, y: d.y + 0.012 })));
	await s.meadow(17000, [['#7d9449', '#b9c26a'], ['#748d49', '#a9ba5f'], ['#8c9a50', '#d8c67a']]);
	s.fit(false);

	let gone = 0.36;
	const seat = V3();
	const hand = V3();
	const off = V3();
	return {
		who: 'niya',
		group: s.group,
		fit: s.fit,
		source: now,
		tick({ t, dt, light, act, near }) {
			const share = act.lived === undefined ? 0.36 : clamp(act.lived / (act.total ?? WEEKS));
			gone = mix(gone, mix(0.36, share, near), ease(3.2, dt));
			const p = near * (act.progress ?? 0);
			U.uGone.value = gone;
			U.uFade.value = 1 - 0.55 * ss(0, 0.7, p);
			U.uSunL.value.copy(light.from);
			U.uLit.value.copy(light.key).lerp(C('#fff'), 0.45).multiplyScalar(1.12);
			U.uDim.value.copy(light.above).multiplyScalar(0.62);
			crown.rotation.set(0.02 * Math.sin(t * 0.7), 0, 0.025 * Math.sin(t * 0.9));
			// It sits on the bare side, facing the visitor; when the week is opened it floats down to Niya.
			seat.set(-0.62, 0.02, 0.98).normalize().multiplyScalar(HEAD + 0.22);
			seat.y += TOP;
			big.updateMatrix();
			seat.applyMatrix4(big.matrix);
			hand.copy(s.at(0.95, 1.1, 1.9));
			const k = ss(0.05, 0.6, p);
			now.position.lerpVectors(seat, hand, k);
			now.position.y += 0.9 * Math.sin(k * Math.PI) + 0.05 * Math.sin(t * 1.4);
			now.rotation.set(0.5, 0, -0.35 + 0.1 * Math.sin(t));
			shine.material.opacity = 0.85 + 0.15 * Math.sin(t * 1.8);

			flying = undefined;
			days.forEach((d, i) => {
				const k = act.week?.[i] ?? 0;
				d.rock.visible = !!act.week;
				// A day with something in it glows a little.
				d.m.emissiveIntensity = 0.75 * ss(0.85, 1, k);
				d.seed.visible = k > 0.001;
				if (!d.seed.visible) return;
				// Loose from the clock, out on the wind, and down to its day.
				off.copy(d.from);
				off.y += TOP;
				off.applyMatrix4(big.matrix);
				const go = ss(0.04, 1, k);
				const air = Math.sin(go * Math.PI);
				d.seed.position.lerpVectors(off, d.to, go);
				d.seed.position.x += air * (0.5 * Math.sin(k * 9 + i) - 0.4);
				d.seed.position.y += air * 0.9 + 0.03 * Math.sin(t * 1.5 + i);
				d.seed.position.z += air * 0.8;
				d.seed.rotation.set(0.25 * air, 0, 0.4 * Math.sin(k * 11) * air + 0.06 * Math.sin(t * 1.2 + i));
				d.seed.scale.setScalar(ss(0, 0.12, k));
				d.glint.material.opacity = 0.75 + 0.15 * Math.sin(t * 2 + i);
				if (k < 0.97) flying = d.seed.position;
			});
		},
		mind(c, { eye }) {
			if (!flying) return;
			// Its eyes go along with the seed.
			off.copy(flying).sub(s.at(0.1, 0, 2.6));
			c.look.x = clamp(off.x / 2, -1, 1);
			c.look.y = clamp(off.y / 2, -1, 1);
			c.look.near = eye.z > 0 ? 1 : 0;
		},
	};
}
