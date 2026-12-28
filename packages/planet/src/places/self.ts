/**
 * Self: a tall garden mirror. Kuri stands in front of it as a seedling; in the glass it is already in
 * flower. The glass blurs while you hurry and clears when you hold still.
 */
import * as THREE from 'three';
import { ball, box, group, halo, mat, mesh, V3 } from '../kit.ts';
import { C } from '../color.ts';
import { clamp, ease, mix, ss } from '../math.ts';
import { make, type Creature } from '../creatures/index.ts';
import type { Hair, Wig } from './hair.ts';
import type { Place, Site } from './place.ts';

const W = 3.1;
const H = 6.2;
const WORDS = 6;

/** A doorway's outline: straight sides under a half circle. */
const arch = (w: number, h: number, p: THREE.Shape | THREE.Path = new THREE.Shape()) => {
	p.moveTo(-w / 2, 0);
	p.lineTo(w / 2, 0);
	p.lineTo(w / 2, h - w / 2);
	p.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
	p.lineTo(-w / 2, 0);
	return p as THREE.Shape;
};

const GLASS = /* glsl */ `varying vec2 v; uniform sampler2D tIn; uniform float uStill,uT,uOn; uniform vec3 uSky,uTop;
void main(){
	float b=1.-uStill; vec2 q=v+b*.018*vec2(sin(v.y*23.+uT*2.4),cos(v.x*19.+uT*2.))*(1.+sin(v.y*7.-uT)); vec3 c=vec3(0.); float w=0.;
	for(int i=0;i<16;i++){ float a=float(i)*2.39996, r=sqrt((float(i)+.5)/16.); vec2 o=vec2(cos(a),sin(a)*.5)*r*.095*b; float g=1.-.5*r; c+=texture2D(tIn,q+o).rgb*g; w+=g; } c/=w;
	c=mix(mix(uSky,uTop,v.y),c,uOn); float e=min(min(v.x,1.-v.x)*1.,v.y*2.); c*=.72+.28*smoothstep(0.,.09,e); c+=vec3(.75,.8,1.)*.10*smoothstep(.05,0.,abs(v.x-v.y*.45-.12))+vec3(.75,.8,1.)*.05*smoothstep(.02,0.,abs(v.x-v.y*.45-.23));
	gl_FragColor=vec4(c,1.);
}`;

export default async function self(s: Site): Promise<Place> {
	const gold = mat('#c9a15c', { metalness: 0.75, roughness: 0.34, clearcoat: 0.4 });
	const outline = arch(W + 0.62, H + 0.36);
	const hole = new THREE.Path();
	arch(W, H - 0.02, hole);
	outline.holes.push(new THREE.Path(hole.getPoints(24).map((p) => new THREE.Vector2(p.x, p.y + 0.28))));
	const frame = mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.2, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 5, curveSegments: 36 }).translate(0, 0, -0.1), gold);
	const back = box(W + 0.3, H * 0.72, 0.1, mat('#5b4a3a'), 0, H * 0.4, -0.18);
	const face = new THREE.ShapeGeometry(arch(W + 0.04, H), 30).translate(0, 0.28, 0);
	const P = face.attributes.position;
	const uv = face.attributes.uv;
	for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / W + 0.5, (P.getY(i) - 0.28) / H);

	const inside = new THREE.WebGLRenderTarget(420, 840, { type: THREE.HalfFloatType, samples: 4 });
	const U = { tIn: { value: inside.texture }, uStill: { value: 1 }, uT: s.U.uT, uOn: { value: 0 }, uSky: { value: C('#fff') }, uTop: { value: C('#fff') } };
	const glass = new THREE.Mesh(face, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: GLASS }));
	glass.position.z = 0.03;
	const mirror = group(frame, back, glass);
	for (const x of [-1, 1]) {
		const foot = mesh(new THREE.CapsuleGeometry(0.16, 1.5, 6, 14).rotateX(Math.PI / 2), gold, x * (W / 2 + 0.05), 0.12, 0);
		mirror.add(foot);
	}
	const crest = mesh(ball(0.26, 20), gold, 0, H + 0.62, 0);
	mirror.add(crest);
	const shine = halo('#c9b8ff', 7.5, 0.12);
	shine.position.set(0, 3.4, 0.7);
	const heart = new THREE.Object3D();
	heart.position.set(0, 3, 0.4);
	mirror.add(shine, heart);
	const big = s.hero(mirror, [3.2, -1.7, -0.3], [1.65, -2, -0.2, 0.84]);

	// The world in the glass: the same hour, the same ground, and Kuri as it will be.
	const other = new THREE.Scene();
	other.environment = s.env;
	const eye = new THREE.PerspectiveCamera(24, W / H, 0.5, 60);
	const sun = new THREE.DirectionalLight('#fff', 2);
	const sky = new THREE.HemisphereLight('#fff', '#888', 1);
	const floor = mesh(new THREE.CircleGeometry(16, 40).rotateX(-Math.PI / 2), mat('#93a86a', { roughness: 1 }), 0, 0, -6, false);
	const bush = mat('#5f8a55', { roughness: 0.95 });
	other.add(sun, sky, floor);
	for (const [x, y, z, r] of [[-3.4, 0.5, -5, 1.7], [-1.6, 0.4, -6, 1.3], [3.2, 0.6, -5.4, 1.8], [1.4, 0.3, -6.4, 1.2]]) other.add(mesh(ball(r, 20), bush, x, y, z, false));
	const blooms: THREE.Group[] = [];
	const shape = new THREE.SphereGeometry(1, 10, 6).scale(0.42, 0.1, 0.9).translate(0, 0, 0.8);
	const flower = (color: string) => {
		const g = group(mesh(ball(0.42, 12), mat('#ffd166', { emissive: C('#ff9d1f'), emissiveIntensity: 0.3 }), 0, 0.08, 0, false));
		const m = mat(color, { roughness: 0.6, emissive: C(color), emissiveIntensity: 0.12 });
		for (let k = 0; k < 7; k++) {
			const p = mesh(shape, m, 0, 0, 0, false);
			p.rotation.set(-0.35, (k / 7) * Math.PI * 2, 0, 'YXZ');
			g.add(p);
		}
		return g;
	};
	([[-1.55, 0.5, '#ffb3c7', 0.24], [1.6, 0.2, '#c9b8ff', 0.27], [-1.1, 1.25, '#fff0c9', 0.2], [1.15, 1.3, '#ffb3c7', 0.21], [-1.9, -0.8, '#c9b8ff', 0.26], [1.95, -1, '#fff0c9', 0.24]] as const).forEach(([x, z, c, k]) => {
		const f = flower(c);
		f.position.set(x, 0.55 + k, z);
		f.rotation.x = 0.7;
		f.scale.setScalar(k);
		const stalk = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), bush, x, 0.4, z, false);
		other.add(f, stalk);
		blooms.push(f);
	});
	const full = new THREE.Group();
	full.scale.setScalar(0.94);
	other.add(full);
	let bloom: Creature | undefined;
	const ready = make('kuri', s.env).then((c) => {
		c.grown = 1;
		c.amb = C('#cfe0ff');
		full.add(c.root);
		bloom = c;
	});

	// On Mirror's own site it tries on hair, and the glass shows its face from nearer.
	let wig: Wig | undefined;
	let style: Hair | undefined;
	const wear = async () => {
		const [{ hair }] = await Promise.all([import('./hair.ts'), ready]);
		wig = hair(style!);
		bloom!.head.add(wig.mesh);
	};

	// The words someone chooses for who they see: lights that rise between Kuri and the glass.
	const lights = Array.from({ length: WORDS }, () => {
		const o = group(halo('#d9ccff', 0.95, 0.9), new THREE.Mesh(ball(0.075, 12), new THREE.MeshBasicMaterial({ color: C('#efe8ff').multiplyScalar(1.9) })));
		s.group.add(o);
		return o;
	});

	// The garden on this side is only just coming up.
	const sprouts = Array.from({ length: 26 }, () => ({ x: (s.random() - 0.5) * 15, z: 5 - s.random() * 11, y: 0.2 + s.random() * 0.1, s: 0.075 + s.random() * 0.03, sy: 0.12, c: ['#d9ccff', '#ffd3df', '#fff3d0'][(s.random() * 3) | 0] })).filter((p) => Math.abs(p.z) > 0.9 && Math.hypot(p.x - 3.2, p.z + 1.7) > 1.8);
	s.sown(ball(1, 12), mat('#fff', { roughness: 0.6 }), sprouts);
	await s.meadow(16000, [['#6f8a5c', '#97ae7c'], ['#789460', '#a9ba86'], ['#698357', '#8aa376']], 0.3, (x, z) => Math.hypot((x - 3.1) * 0.7, z + 1.7) < 0.9);
	s.fit(false);

	let still = 1;
	let tick = 0;
	const lit = new Float32Array(WORDS);
	return {
		who: 'kuri',
		group: s.group,
		fit: s.fit,
		source: heart,
		ready,
		tick({ t, dt, light, act, near }) {
			still = mix(still, 1 - (1 - (act.still ?? 1)) * near, ease(5, dt));
			U.uStill.value = ss(0, 1, still);
			if (act.style && !style) {
				style = act.style;
				void wear().catch((e: unknown) => console.warn('[planet] no hair today:', e));
			}
			U.uOn.value = bloom && (!act.style || wig) ? mix(U.uOn.value, 1, ease(4, dt)) : 0;
			U.uSky.value.copy(light.horizon);
			U.uTop.value.copy(light.upper);
			(shine.material as THREE.SpriteMaterial).opacity = 0.1 + 0.1 * still;
			const words = act.words ?? [];
			big.updateMatrix();
			lights.forEach((o, i) => {
				lit[i] = mix(lit[i], (words[i] ?? 0) * near, ease(3, dt));
				o.visible = lit[i] > 0.01;
				if (!o.visible) return;
				const a = Math.PI * (0.1 + 0.16 * i) + 0.05 * Math.sin(t * 0.7 + i);
				o.position.copy(s.at(0.1 - Math.cos(a) * 1.75, 0.5, 1.5 + Math.sin(a) * 1.75 * lit[i]));
				o.scale.setScalar(lit[i] * (1 + 0.08 * Math.sin(t * 2 + i)));
			});
		},
		compile: (gl) => ready.then(() => gl.compileAsync(other, eye)),
		before(gl, { t, dt, light, act, near }) {
			// The glass is a second picture: every other frame is plenty from the path.
			if (!bloom || (tick++ % 2 && near < 0.5)) return;
			bloom.grown = 1;
			if (!act.style) bloom.fx.bloom = 1;
			else if (act.style !== style) {
				style = act.style;
				bloom.play('proud');
			}
			wig?.wear(style!, dt);
			bloom.wakeUp = Math.max(bloom.wakeUp, 1);
			other.background = light.horizon.clone().lerp(light.upper, 0.35);
			sun.color.copy(light.key);
			sun.intensity = light.strength * 1.25;
			sun.position.copy(light.from).multiplyScalar(10);
			sky.color.copy(light.above);
			sky.groundColor.copy(light.below);
			sky.intensity = light.fill * 1.5;
			other.environmentIntensity = light.env * 1.1;
			if (act.style) {
				eye.position.set(0.3 + 0.2 * Math.sin(t * 0.3), 2.95, 9.4);
				eye.lookAt(0.28, 2.75, 0);
			} else {
				eye.position.set(0.25 * Math.sin(t * 0.3), 2.5, 13.8);
				eye.lookAt(0, 2.45, 0);
			}
			eye.updateMatrixWorld();
			const kc = light.key.clone().multiplyScalar(light.strength * 0.4);
			if (bloom.U.uSunC) bloom.U.uSunC.value.copy(kc);
			bloom.sunV.copy(light.from).transformDirection(eye.matrixWorldInverse);
			bloom.amb?.copy(light.above).multiplyScalar(0.45 + 0.65 * light.fill);
			bloom.update(tick < 3 ? 0.05 : dt * (near < 0.5 ? 2 : 1));
			full.updateMatrixWorld(true);
			bloom.light?.(light.from, kc);
			blooms.forEach((f, i) => (f.rotation.z = 0.12 * Math.sin(t * 0.8 + i)));
			const was = gl.getRenderTarget();
			gl.setRenderTarget(inside);
			gl.render(other, eye);
			gl.setRenderTarget(was);
		},
		mind(c, { act, near }) {
			// A seedling on this side of the glass; a little taller with every word chosen.
			const words = (act.words ?? []).filter((x) => x > 0.5).length;
			c.bud = true;
			c.grown = clamp(0.32 + 0.07 * words * near);
		},
	};
}
