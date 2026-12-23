/**
 * The home page's hero: a corridor of the app's arches under the night sky, which the camera walks
 * through as the page scrolls. A recitation is played as light: every "word" sends a pulse down the
 * corridor, motes climb the arches, and a voice glows at the far end.
 *
 * ArchesHero.astro loads this only when the device can take it; otherwise the SVG arches stay.
 * Everything is built here (no models, no textures to download).
 */
import * as THREE from 'three';
import { STANDING, archPoints, pointOnArch, type Arch } from '../lib/arch';

export interface ArchesOptions {
	/** 0..1, how far the visitor has scrolled through the hero. Read every frame. */
	progress: () => number;
	/** Lower resolution and fewer stars (phones and tablets). */
	lite: boolean;
}

const GOLD = new THREE.Color('#F2D08A');
const GOLD_DEEP = new THREE.Color('#E3BC6A');
const CORE = new THREE.Color('#FFF8E7');
const SKY_TOP = new THREE.Color('#0A1036');
const SKY_BOTTOM = new THREE.Color('#07251F');

const FRAMES = 9; // arch frames along the corridor
const SPACING = 2.4; // between frames, in arch units
const SCALE = 1.7; // arch units to world units
const MOTES_PER_ARCH = 3;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A recitation's loudness over time: words of uneven length, short rests between ayahs. */
function voice(t: number): number {
	const ayah = t % 9;
	if (ayah > 7.6) return 0.08; // the rest between ayahs
	const word = (t * 1.7) % 1;
	const envelope = Math.sin(Math.PI * clamp(word / 0.85)) ** 1.5;
	return 0.25 + 0.75 * envelope * (0.7 + 0.3 * Math.sin(t * 0.9));
}

function skyMaterial(): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		depthWrite: false,
		depthTest: false,
		uniforms: { top: { value: SKY_TOP }, bottom: { value: SKY_BOTTOM }, time: { value: 0 } },
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
		`,
		fragmentShader: /* glsl */ `
			varying vec2 vUv;
			uniform vec3 top;
			uniform vec3 bottom;
			uniform float time;
			float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
			float noise(vec2 p) {
				vec2 i = floor(p); vec2 f = fract(p);
				vec2 u = f * f * (3.0 - 2.0 * f);
				return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
			}
			void main() {
				vec3 c = mix(bottom, top, smoothstep(0.0, 1.0, vUv.y));
				float n = noise(vUv * 3.0 + vec2(time * 0.01, 0.0)) * 0.6 + noise(vUv * 7.0 - vec2(0.0, time * 0.008)) * 0.4;
				c += vec3(0.36, 0.42, 0.88) * 0.07 * smoothstep(0.45, 0.9, n) * vUv.y;
				c += vec3(0.91, 0.72, 0.38) * 0.10 * exp(-pow(distance(vUv, vec2(0.5, 0.32)) * 2.6, 2.0));
				gl_FragColor = vec4(c, 1.0);
				#include <colorspace_fragment>
			}
		`,
	});
}

function stars(count: number): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
	const positions = new Float32Array(count * 3);
	const seeds = new Float32Array(count);
	for (let i = 0; i < count; i++) {
		positions[i * 3] = (Math.random() - 0.5) * 40;
		positions[i * 3 + 1] = Math.random() * 18 - 1;
		positions[i * 3 + 2] = -Math.random() * 60 + 6;
		seeds[i] = Math.random();
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
	const material = new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		uniforms: { time: { value: 0 }, pixelRatio: { value: 1 } },
		vertexShader: /* glsl */ `
			attribute float seed;
			uniform float time;
			uniform float pixelRatio;
			varying float vAlpha;
			void main() {
				vec4 mv = modelViewMatrix * vec4(position, 1.0);
				gl_Position = projectionMatrix * mv;
				float twinkle = 0.55 + 0.45 * sin(time * (0.6 + 2.2 * seed) + seed * 40.0);
				vAlpha = twinkle * (0.35 + 0.65 * seed);
				gl_PointSize = (1.0 + 2.2 * seed) * pixelRatio * (12.0 / -mv.z);
			}
		`,
		fragmentShader: /* glsl */ `
			varying float vAlpha;
			void main() {
				float d = length(gl_PointCoord - 0.5);
				float a = smoothstep(0.5, 0.0, d);
				gl_FragColor = vec4(vec3(1.0, 0.96, 0.86), a * vAlpha);
				#include <colorspace_fragment>
			}
		`,
	});
	return new THREE.Points(geometry, material);
}

/** A soft round dot, drawn once, for motes and the voice. */
function glowTexture(): THREE.Texture {
	const size = 64;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = size;
	const g = canvas.getContext('2d')!;
	const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
	gradient.addColorStop(0, 'rgba(255,248,231,1)');
	gradient.addColorStop(0.25, 'rgba(242,208,138,0.65)');
	gradient.addColorStop(1, 'rgba(240,184,90,0)');
	g.fillStyle = gradient;
	g.fillRect(0, 0, size, size);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

function floorMaterial(): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		uniforms: { energy: { value: 0 }, color: { value: GOLD_DEEP } },
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
		`,
		fragmentShader: /* glsl */ `
			varying vec2 vUv;
			uniform float energy;
			uniform vec3 color;
			void main() {
				float x = abs(vUv.x - 0.5) * 2.0;
				float lane = exp(-x * x * 6.0);
				float far = smoothstep(0.0, 1.0, vUv.y);
				gl_FragColor = vec4(color, lane * (0.025 + 0.05 * energy) * (0.3 + 0.7 * far));
				#include <colorspace_fragment>
			}
		`,
	});
}

interface Frame {
	group: THREE.Group;
	core: THREE.MeshBasicMaterial;
	halo: THREE.ShaderMaterial;
	z: number;
}

/** Glow around an arch: a wide tube whose light fades from its centre line to nothing at its rim. */
function haloMaterial(): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
		uniforms: { color: { value: GOLD_DEEP.clone() }, strength: { value: 0.3 } },
		vertexShader: /* glsl */ `
			varying vec3 vNormal;
			varying vec3 vView;
			void main() {
				vec4 mv = modelViewMatrix * vec4(position, 1.0);
				vNormal = normalize(normalMatrix * normal);
				vView = normalize(-mv.xyz);
				gl_Position = projectionMatrix * mv;
			}
		`,
		fragmentShader: /* glsl */ `
			varying vec3 vNormal;
			varying vec3 vView;
			uniform vec3 color;
			uniform float strength;
			void main() {
				float facing = max(dot(normalize(vNormal), normalize(vView)), 0.0);
				gl_FragColor = vec4(color * pow(facing, 3.0) * strength, 1.0);
				#include <colorspace_fragment>
			}
		`,
	});
}

function buildFrame(geometries: { core: THREE.TubeGeometry; halo: THREE.TubeGeometry }[], z: number): Frame {
	const group = new THREE.Group();
	const core = new THREE.MeshBasicMaterial({ color: GOLD.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
	const halo = haloMaterial();
	for (const g of geometries) {
		group.add(new THREE.Mesh(g.halo, halo));
		group.add(new THREE.Mesh(g.core, core));
	}
	group.position.z = z;
	group.scale.setScalar(SCALE);
	return { group, core, halo, z };
}

function tube(arch: Arch, radius: number): THREE.TubeGeometry {
	const curve = new THREE.CatmullRomCurve3(archPoints(arch, 64).map(([x, y]) => new THREE.Vector3(x, y, 0)));
	return new THREE.TubeGeometry(curve, 128, radius, 6, false);
}

export async function startArches(canvas: HTMLCanvasElement, options: ArchesOptions): Promise<() => void> {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: !options.lite, powerPreference: 'high-performance' });
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	const maxRatio = options.lite ? 1.25 : 2;
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 120);

	// The sky: a full-screen quad drawn first, behind everything.
	const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMaterial());
	sky.frustumCulled = false;
	sky.renderOrder = -10;
	scene.add(sky);

	const starField = stars(options.lite ? 700 : 1600);
	starField.material.uniforms.pixelRatio.value = renderer.getPixelRatio();
	scene.add(starField);

	const geometries = STANDING.map((arch, i) => ({ core: tube(arch, 0.009 + i * 0.002), halo: tube(arch, 0.06) }));
	const frames: Frame[] = [];
	for (let i = 0; i < FRAMES; i++) {
		const frame = buildFrame(geometries, -i * SPACING);
		frames.push(frame);
		scene.add(frame.group);
	}

	const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, FRAMES * SPACING + 6), floorMaterial());
	floor.rotation.x = -Math.PI / 2;
	floor.position.set(0, -0.001, -(FRAMES * SPACING) / 2 + 2);
	scene.add(floor);

	// Motes: points of light climbing every arch of every frame.
	const texture = glowTexture();
	const moteCount = FRAMES * STANDING.length * MOTES_PER_ARCH;
	const motePositions = new Float32Array(moteCount * 3);
	const moteGeometry = new THREE.BufferGeometry();
	moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
	const motes = new THREE.Points(
		moteGeometry,
		new THREE.PointsMaterial({ map: texture, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: CORE }),
	);
	scene.add(motes);

	// The voice, at the far end of the corridor.
	const voiceSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, color: CORE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
	const farZ = -(FRAMES - 1) * SPACING;
	voiceSprite.position.set(0, 0.35 * SCALE, farZ);
	scene.add(voiceSprite);

	let width = 0;
	let height = 0;
	const resize = () => {
		const rect = canvas.getBoundingClientRect();
		width = Math.max(1, rect.width);
		height = Math.max(1, rect.height);
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		// Keep the arches framed on narrow screens: a wider lens in portrait.
		camera.fov = camera.aspect < 0.8 ? 70 : 55;
		camera.updateProjectionMatrix();
	};
	const observer = new ResizeObserver(resize);
	observer.observe(canvas);
	resize();

	let pointerX = 0;
	let pointerY = 0;
	const onPointer = (e: PointerEvent) => {
		pointerX = (e.clientX / window.innerWidth) * 2 - 1;
		pointerY = (e.clientY / window.innerHeight) * 2 - 1;
	};
	window.addEventListener('pointermove', onPointer, { passive: true });

	let visible = true;
	const io = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
	});
	io.observe(canvas);

	let started: number | undefined;
	let raf = 0;
	let camZ = 4.6;
	const lookAt = new THREE.Vector3();

	const frame = () => {
		raf = requestAnimationFrame(frame);
		if (!visible || document.hidden) return;
		started ??= performance.now();
		const t = (performance.now() - started) / 1000;
		const p = clamp(options.progress());
		const energy = voice(t);

		// The walk: from outside the first arch, through the corridor, stopping before the voice.
		const target = 4.6 - smooth(p) * (FRAMES - 2.2) * SPACING;
		camZ += (target - camZ) * 0.08;
		const sway = Math.sin(t * 0.25) * 0.06;
		// On wide screens the corridor starts to the right of the headline, then centres as you walk in.
		const shift = camera.aspect > 1.1 ? -1.6 * (1 - smooth(clamp(p / 0.3))) : 0;
		camera.position.set(shift + pointerX * 0.25 + sway, 0.9 + smooth(p) * 0.15 - pointerY * 0.12, camZ);
		lookAt.set(shift + pointerX * 0.1, 1.0, camZ - 6);
		camera.lookAt(lookAt);

		// Each word sends light from the voice toward the visitor.
		for (let i = 0; i < frames.length; i++) {
			const f = frames[i];
			const fromVoice = FRAMES - 1 - i;
			const wave = Math.max(0, Math.sin(t * 2.2 - fromVoice * 0.55));
			const near = clamp(1 - Math.abs(f.z - camZ) / 20);
			const brightness = 0.28 + 0.32 * near + 0.38 * wave * energy;
			f.core.color.copy(GOLD).lerp(CORE, 0.35 * wave * energy).multiplyScalar(brightness);
			f.halo.uniforms.strength.value = 0.08 + 0.22 * wave * energy + 0.08 * near;
		}

		let k = 0;
		for (let i = 0; i < FRAMES; i++) {
			for (let a = 0; a < STANDING.length; a++) {
				for (let m = 0; m < MOTES_PER_ARCH; m++) {
					const along = (((t * (0.05 + 0.04 * energy) + m / MOTES_PER_ARCH + a * 0.37 + i * 0.13) % 1) + 1) % 1;
					const [x, y] = pointOnArch(STANDING[a], along);
					motePositions[k++] = x * SCALE;
					motePositions[k++] = y * SCALE;
					motePositions[k++] = -i * SPACING;
				}
			}
		}
		moteGeometry.attributes.position.needsUpdate = true;

		voiceSprite.scale.setScalar(0.9 + 0.9 * energy);
		(floor.material as THREE.ShaderMaterial).uniforms.energy.value = energy;
		(sky.material as THREE.ShaderMaterial).uniforms.time.value = t;
		starField.material.uniforms.time.value = t;

		renderer.render(scene, camera);
	};
	raf = requestAnimationFrame(frame);

	return () => {
		cancelAnimationFrame(raf);
		observer.disconnect();
		io.disconnect();
		window.removeEventListener('pointermove', onPointer);
		scene.traverse((o) => {
			const mesh = o as THREE.Mesh;
			mesh.geometry?.dispose();
			const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
			if (Array.isArray(m)) m.forEach((x) => x.dispose());
			else m?.dispose();
		});
		texture.dispose();
		renderer.dispose();
	};
}
