/**
 * The day as one planet. Seven hours stand on it, an eighth of the way round from each other; the
 * light is always the light of the hour on top. One camera sees all of it: from so far away that the
 * planet is the logo's blue dot, down to the path, and closer still inside an hour.
 *
 * Only what is near is ever built: an hour's ground, its place and its creature arrive together, one
 * hour ahead of the visitor, in small pieces (`need`), with their shaders ready before they're seen.
 */
import * as THREE from 'three';
import { WHO } from './ahead.ts';
import { fetchCreature, HEAD, HR, make, type Creature } from './creatures/index.ts';
import { Film } from './film.ts';
import { ARC, from, ground, makeGround, R, STEP, type Ground, type Shared } from './ground.ts';
import { Backdrop, Light } from './light.ts';
import { V3 } from './kit.ts';
import { C } from './color.ts';
import { clamp, ease, mix, ss } from './math.ts';
import { site, type Act, type Place, type Site, type Tick } from './places/place.ts';
import { between, grown, isTall, logoAt, shot, STILL, stillFor, type Beat, type LogoAt } from './shots.ts';
import { wait } from './turns.ts';

/** How big a creature is, and the logo that holds the planet as its dot. */
const SMALL = 0.78;
const GIANT = R / HR;
const FOV = 26;

type Build = (s: Site) => Promise<Place>;
const PLACES: (() => Promise<{ default: Build }>)[] = [
	() => import('./places/night.ts'),
	() => import('./places/time.ts'),
	() => import('./places/attention.ts'),
	() => import('./places/health.ts'),
	() => import('./places/wealth.ts'),
	() => import('./places/relationships.ts'),
	() => import('./places/self.ts'),
	() => import('./places/faith.ts'),
];
/** What they do now and then while someone is looking. */
const ACTS = ['curious', 'happy', 'curious', 'silly'];

/** Everything about where the visitor is. The page sets it; the planet only draws it. */
export interface View {
	/** The hour on top, 0 (night) … 8 (night again). */
	hour: number;
	/** How far away: 0 on the path … 1 where the planet is the logo's dot. */
	out: number;
	/** Stepped inside this hour: 0 on the path … 1 at its act. */
	inside: number;
	/** Inside: the view it is leaving, the one it is coming to, and how far it has come (0 … 1). */
	from: Beat;
	to: Beat;
	app: number;
	/** How much of the canvas, from its top, the picture is made for (a phone's bars may hide the rest). */
	room: number;
	/** Flying into the thing the app comes out of, 0 … 1 (never quite there). */
	push: number;
	/** How far that thing has come to the middle of the screen, 0 … 1. */
	aim: number;
	/** The app's colour blooming out of it. */
	fill: number;
	color: readonly [number, number, number];
	/** Where the logo stands when all of it shows; the page may line it up with something of its own. */
	logo: LogoAt | null;
}

interface Spot {
	place: Place;
	ground: THREE.Mesh;
	who: Creature;
	/** Seconds its creature has been awake here this time. */
	met: number;
	/** How far it has come up out of the ground, 0 … 1. */
	risen: number;
}

const wrap = (i: number) => ((i % 8) + 8) % 8;

export interface PlanetOptions {
	/** An hour's own page: only this hour exists, and there is no logo to walk from place to place. */
	only?: number;
	/** Stand the place's big thing close to its creature, as on a phone: an app's site has words on both sides. */
	close?: boolean;
	/** The visitor asked for less motion: everything is where it ends up. */
	calm?: boolean;
}

export class Planet {
	readonly view: View = { hour: 0, out: 1, inside: 0, from: 'act', to: 'app', app: 0, room: 1, push: 0, aim: 0, fill: 0, color: [0, 0, 0], logo: null };
	act: Act = {};
	/** Seconds on the clock; carried from page to page so the clouds go on. */
	time = 0;
	readonly film: Film;
	readonly spots: (Spot | undefined)[] = [];
	readonly light = new Light();
	/** Tests look at the creature with nothing around it: do its feet touch the ground? */
	alone = false;
	private posed = false;

	private coming: (Promise<Spot | null> | undefined)[] = [];
	private scene = new THREE.Scene();
	private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 2000);
	private sky = new Backdrop();
	/** The light around, for reflections. Drawn on its own turn: opening the canvas is enough for one. */
	private env: Promise<THREE.Texture>;
	private U: Shared = {
		uFar: { value: 1 }, uT: { value: 0 }, uPop: { value: 1 }, uSun: { value: V3(0, 1, 0) }, uSunC: { value: C('#fff') }, uAmb: { value: C('#fff') },
		uHaze: { value: C('#fff') }, uHazeAt: { value: new THREE.Vector2(30, 50) },
	};
	private spin = new THREE.Group();
	private land: Ground;
	private sun = new THREE.DirectionalLight('#fff', 2);
	private hemi = new THREE.HemisphereLight('#fff', '#888', 1);
	private rim = new THREE.DirectionalLight('#cfe0ff', 0.5);
	private lamp = new THREE.PointLight('#ffb060', 0, 12, 1.8);
	private clouds: { o: THREE.Group; hour: number; y: number; z: number; i: number }[] = [];
	private fleece = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, transparent: true });
	private air: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
	private slot = new THREE.Group();
	private mark?: Creature;
	private giant?: { c: Creature; o: THREE.Group; pool: THREE.Mesh };
	private who?: Creature;
	private phase = 0;
	private facing = 1;
	private yaw = 0;
	private stride = 0;
	private idle = 3;
	private turn = 0;
	private last = 0;
	private from = V3(0, 1, 0);
	/** The ground under the creature. */
	private under = V3();
	private dist = 30;
	private aspect = 1;
	private tall = false;
	private only?: number;
	private close: boolean;
	private calm: boolean;
	private busy = 0;
	private settle = false;

	constructor(film: Film, { only, close = false, calm = false }: PlanetOptions = {}) {
		this.only = only;
		this.close = close;
		this.calm = calm;
		this.film = film;
		const s = this.scene;
		s.add(this.sky.mesh, this.spin, this.slot);
		this.env = wait().then(async () => {
			const light = (s.environment = film.environment(['#7fb2e6', '#bcd8ee', '#f3ead8'], '#8d8f86'));
			await wait();
			return light;
		});

		const { sun } = this;
		sun.castShadow = true;
		sun.shadow.mapSize.set(1536, 1536);
		Object.assign(sun.shadow.camera, { left: -10.5, right: 10.5, top: 9, bottom: -8, near: 4, far: 48 });
		sun.shadow.radius = 3.4;
		sun.shadow.blurSamples = 9;
		sun.shadow.bias = -0.0014;
		sun.shadow.normalBias = 0.05;
		sun.target.position.set(1.4, R, -1);
		this.rim.position.set(-6, R + 14, -14);
		this.rim.target.position.set(0, R, 0);
		s.add(sun, sun.target, this.hemi, this.rim, this.rim.target, this.lamp);

		this.land = makeGround(this.U, only);
		this.spin.add(this.land.coarse);
		this.air = new THREE.Mesh(
			new THREE.SphereGeometry(R * 1.1, 96, 64),
			new THREE.ShaderMaterial({
				uniforms: { c: { value: C('#fff') }, k: { value: 0.5 } },
				side: THREE.BackSide,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
				vertexShader: 'varying vec3 n,v; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
				fragmentShader: 'varying vec3 n,v; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c*k*pow(clamp(-dot(n,v),0.,1.),1.7)*1.6,1.); }',
			}),
		);
		this.air.renderOrder = -40;
		s.add(this.air);
		this.weather();
		this.slot.scale.setScalar(SMALL);
	}

	/** Seven clouds, out past the horizon. */
	private weather(): void {
		const b = new THREE.SphereGeometry(1, 18, 12);
		const PUFFS = [[0, 0, 0, 0.8], [0.85, -0.1, 0.1, 0.6], [-0.85, -0.12, 0, 0.58], [0.4, 0.35, -0.1, 0.55], [-0.35, 0.3, 0.05, 0.5], [1.45, -0.22, 0, 0.35], [-1.4, -0.24, 0.1, 0.33]];
		const hours = this.only === undefined ? [-0.12, 0.86, 1.9, 2.84, 3.9, 4.85, 5.88, 6.87, 1.42, 3.45, 5.44] : [this.only - 0.13, this.only + 0.42, this.only - 0.42];
		hours.forEach((hour, i) => {
			const o = new THREE.Group();
			for (const [x, y, z, r] of PUFFS) {
				const m = new THREE.Mesh(b, this.fleece);
				m.position.set(x, y, z);
				m.scale.set(r, r * 0.68, r * 0.8);
				o.add(m);
			}
			o.scale.setScalar(1.1 + 0.5 * ((i * 0.618) % 1));
			this.spin.add(o);
			this.clouds.push({ o, hour, y: 3.6 + 1.9 * ((i * 0.38) % 1), z: -14 - 3 * ((i * 0.7) % 1), i });
		});
	}

	/** The logo that walks (home page). */
	async walker(): Promise<void> {
		const m = (this.mark ??= await make('mark', await this.env));
		m.amb = C('#cfe0ff');
		if (this.calm) m.still = true;
		this.slot.add(m.root);
	}

	/** The big one, who holds the whole day as its head. */
	async figure(): Promise<void> {
		if (this.giant) return;
		const c = await make('mark', await this.env);
		c.amb = C('#cfe0ff');
		c.still = this.calm;
		const o = new THREE.Group();
		o.scale.setScalar(GIANT);
		o.position.set(-HEAD.x * GIANT, -HEAD.y * GIANT, 0);
		o.add(c.root);
		c.head.visible = false;
		c.root.traverse((x) => (x.castShadow = x.receiveShadow = false));
		const paint = (size: number, stops: [number, string][]) => {
			const cv = document.createElement('canvas');
			cv.width = cv.height = size;
			const g = cv.getContext('2d')!;
			const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
			for (const [at, color] of stops) r.addColorStop(at, color);
			g.fillStyle = r;
			g.fillRect(0, 0, size, size);
			return new THREE.CanvasTexture(cv);
		};
		const pool = new THREE.Mesh(
			new THREE.PlaneGeometry(1, 1),
			new THREE.MeshBasicMaterial({ map: paint(256, [[0, 'rgba(120,170,255,.55)'], [0.35, 'rgba(70,110,220,.22)'], [1, 'rgba(40,60,160,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
		);
		pool.scale.set(26 * R, 2.6 * R, 1);
		pool.position.set(-HEAD.x * GIANT, -HEAD.y * GIANT - 3, -3 * R);
		pool.renderOrder = -50;
		this.scene.add(o, pool);
		this.giant = { c, o, pool };
	}

	/** Bring an hour: its place, its creature and its ground, ready to be seen without a hitch. */
	need(hour: number): Promise<Spot | null> {
		const i = wrap(Math.round(hour));
		return (this.coming[i] ??= this.build(i).catch((e: unknown) => {
			// Offline for a moment: the next time somebody comes near, it's asked for again.
			console.warn('[planet] an hour is late:', e);
			setTimeout(() => (this.coming[i] = undefined), 4000);
			return null;
		}));
	}

	private async build(i: number): Promise<Spot> {
		const [{ default: build }, env] = await Promise.all([PLACES[i](), this.env, fetchCreature(WHO[i])]);
		const who = await make(WHO[i], env);
		await wait();
		const place = await build(site(i, this.U, env));
		place.group.visible = false;
		await wait();
		const land = await this.land.patch(i);
		await this.land.ready;
		land.visible = false;
		await wait();
		who.amb = C('#cfe0ff');
		if (this.calm) who.still = true;
		who.root.visible = false;
		place.fit(this.close || this.tall);
		this.spin.add(land, place.group);
		this.slot.add(who.root);
		const spot: Spot = { place, ground: land, who, met: 0, risen: 0 };
		await this.compile(spot);
		this.spots[i] = spot;
		return spot;
	}

	/** Shaders first, off the main thread, shadows included; then one drawing that nobody sees. */
	private async compile({ place, who, ground: land }: Spot): Promise<void> {
		const { gl, main } = this.film;
		const shadows = new THREE.Scene();
		who.root.traverse((o) => {
			const m = o as THREE.Mesh;
			if (!m.customDepthMaterial) return;
			const copy = new THREE.Mesh(m.geometry, m.customDepthMaterial);
			copy.frustumCulled = false;
			shadows.add(copy);
		});
		gl.setRenderTarget(main);
		const jobs: (Promise<unknown> | undefined)[] = [gl.compileAsync(this.scene, this.camera)];
		gl.setRenderTarget(null);
		await wait();
		gl.setRenderTarget(main);
		jobs.push(gl.compileAsync(shadows, this.camera, this.scene));
		gl.setRenderTarget(null);
		await wait();
		await Promise.allSettled([...jobs, place.compile?.(gl)]);
		await wait();
		const shown = [place.group, land, who.root];
		for (const o of shown) o.visible = true;
		place.tick(this.tick(0.001, this.hourOf(place), 0));
		const { scale, visible } = this.slot;
		const k = scale.x;
		this.slot.visible = true;
		scale.setScalar(SMALL);
		// Everything of this place, whichever way the planet is turned.
		const culled: THREE.Object3D[] = [];
		for (const o of shown) o.traverse((x) => x.frustumCulled && culled.push(x) && (x.frustumCulled = false));
		place.before?.(gl, this.tick(0.001, this.hourOf(place), 0));
		gl.setRenderTarget(main);
		gl.render(this.scene, this.camera);
		gl.setRenderTarget(null);
		for (const o of culled) o.frustumCulled = true;
		for (const o of shown) o.visible = false;
		this.slot.visible = visible;
		scale.setScalar(k);
		this.busy++;
	}

	private hourOf(place: Place): number {
		return Math.round(-place.group.rotation.z / STEP);
	}

	/** How many places have arrived; it goes up when one does (the page draws again). */
	get arrivals(): number {
		return this.busy;
	}

	/** In whole pixels, and `aspect`: the shape of the window itself, as the stylesheets see it. */
	resize(w: number, h: number, aspect = w / h): void {
		this.aspect = aspect;
		if (w === this.film.w && h === this.film.h) return;
		this.film.size(w, h);
		const tall = isTall(aspect);
		if (tall === this.tall) return;
		this.tall = tall;
		for (const s of this.spots) s?.place.fit(this.close || tall);
	}

	/** Where the thing the app comes out of is on screen, 0 … 1 across and down. */
	source(): [number, number] {
		const i = wrap(Math.round(this.view.hour));
		const spot = this.spots[i];
		const p = V3(0, R + 2, 0);
		if (spot) {
			spot.place.source.updateWorldMatrix(true, false);
			spot.place.source.getWorldPosition(p);
		}
		p.project(this.camera);
		return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5];
	}

	/** The creature's feet and the top of its head on screen. */
	figureAt(): { feet: [number, number]; head: [number, number] } {
		const at = (y: number): [number, number] => {
			const p = V3(this.slot.position.x, this.slot.position.y + y, this.slot.position.z).project(this.camera);
			return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5];
		};
		return { feet: at(0), head: at(3.3) };
	}

	/** The ground under the creature on screen (0 … 1 down), and how much of the screen one step of the world is there. */
	footing(): { ground: number; step: number } {
		const [a, b] = [0, 1].map((up) => 0.5 - V3().copy(this.under).setLength(this.under.length() + up).project(this.camera).y * 0.5);
		return { ground: a, step: a - b };
	}

	/** Something for the creature to do, once: `happy`, `wave` … */
	play(move: string): void {
		if (!this.calm && this.who && this.phase >= 1) this.who.play(move);
	}

	/** Did the hand land on the creature? Then it feels it. Hush is left in peace. */
	poke(x: number, y: number): boolean {
		const c = this.who ?? this.mark;
		if (!c || !this.slot.visible || c.spec.id === 'hush' || c.asLogo) return false;
		const ray = new THREE.Raycaster();
		ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.camera);
		const hit = c.hit(ray);
		if (!hit) return false;
		c.poke(hit.rest, hit.normal);
		return true;
	}

	/** The creature follows a pointer near it (screen fractions), or nothing. */
	watch(at: [number, number] | null): void {
		const c = this.who;
		if (!c || c.spec.id === 'hush') return;
		if (!at) {
			c.look.near = 0;
			return;
		}
		const { head } = this.figureAt();
		c.look.x = clamp((at[0] - head[0]) * 4, -1, 1);
		c.look.y = clamp((head[1] - at[1]) * 3, -1, 1);
		c.look.near = Math.hypot((at[0] - head[0]) * this.camera.aspect, at[1] - head[1]) < 0.34 ? 1 : 0;
	}

	/** No walking there: be where the view says, with everything standing and the creature awake. */
	arrive(): void {
		this.last = this.view.hour;
		this.phase = 1;
		for (const s of this.spots) if (s) s.risen = 1;
		this.settle = true;
	}

	/** What the creature is doing, if anything in particular. */
	get doing(): string {
		return this.who?.action?.name ?? '';
	}

	private tick(dt: number, i: number, near: number): Tick {
		return { t: this.calm ? 2 : this.time, dt, light: this.light, act: this.act, near, eye: this.camera.position };
	}

	update(dt: number): void {
		const { view, U, light } = this;
		this.time += this.calm ? 0 : dt;
		const speed = (view.hour - this.last) / Math.max(dt, 0.004);
		this.last = view.hour;
		const L = light.at(view.hour);
		const far = ss(0.3, 0.62, view.out);
		U.uT.value = this.calm ? 2 : this.time;
		U.uFar.value = far;
		U.uPop.value = 1 - ss(0.12, 0.42, view.out);
		this.spin.rotation.z = view.hour * STEP;

		// Far away the light is a studio's; near, it is the hour's.
		const studio = ss(0.35, 0.9, view.out);
		this.from.copy(L.from).lerp(V3(-0.45, 0.75, 0.8).normalize(), studio).normalize();
		this.sun.color.copy(L.key).lerp(C('#fff6e6'), studio);
		this.sun.intensity = mix(L.strength, 2.6, studio);
		this.sun.position.copy(this.from).multiplyScalar(26).add(this.sun.target.position);
		this.hemi.color.copy(L.above);
		this.hemi.groundColor.copy(L.below);
		this.hemi.intensity = mix(L.fill * 1.15, 1.1, studio);
		this.scene.environmentIntensity = mix(L.env * 0.62, 0.75, studio);
		this.rim.intensity = mix(0.35, 1.1, studio);
		this.rim.color.copy(L.above);
		U.uSun.value.copy(this.from);
		U.uSunC.value.copy(L.key).multiplyScalar(L.strength * 0.34);
		U.uAmb.value.copy(L.above).multiplyScalar(L.fill * 0.42 + L.env * 0.16);
		U.uHaze.value.copy(L.horizon).lerp(L.upper, 0.25);

		this.look();
		U.uHazeAt.value.set(this.dist + 2, this.dist + 15);
		this.air.material.uniforms.c.value.copy(L.horizon).lerp(C('#5b8dff'), studio);
		this.air.material.uniforms.k.value = mix(0.2, 0.5, studio);

		const t = this.calm ? 0 : this.time;
		this.fleece.color.copy(L.cloud);
		this.fleece.emissive.copy(L.cloud).multiplyScalar(0.12 + 0.12 * L.dark);
		this.fleece.opacity = 0.96 * (1 - ss(0.15, 0.45, view.out));
		for (const c of this.clouds) {
			const a = c.hour * STEP + 0.03 * Math.sin(t * 0.05 + c.i);
			const r = R + c.y + 0.1 * Math.sin(t * 0.4 + c.i);
			c.o.visible = view.out < 0.5 && Math.abs(from(c.hour, view.hour)) < 0.9;
			c.o.position.set(Math.sin(a) * r, Math.cos(a) * r, c.z);
			c.o.rotation.z = -a;
		}

		// Only the hour on top and the ones it is coming from are drawn; the rest are round the planet.
		let lamp = 0;
		this.spots.forEach((spot, i) => {
			if (!spot) return;
			const away = Math.abs(from(view.hour, i));
			const on = away < 0.92 && view.out < 0.9;
			spot.place.group.visible = on && far < 0.98;
			spot.ground.visible = away < 1.4 && view.out < 0.75;
			if (!on) return;
			const near = away < 0.5 ? view.inside : 0;
			spot.risen = this.calm ? 1 : mix(spot.risen, 1, ease(3.4, dt));
			// It rises out of the ground as the planet comes near, and when it arrives late.
			const under = 11 * (1 - Math.min(ss(0, 1, spot.risen), U.uPop.value));
			spot.place.group.position.set(-Math.sin(i * STEP) * under, -Math.cos(i * STEP) * under, 0);
			spot.place.tick(this.tick(dt, i, near));
			if (away < 0.5) spot.place.before?.(this.film.gl, this.tick(dt, i, near));
			const l = spot.place.lamp;
			if (l && away < 0.6) {
				l.at.updateWorldMatrix(true, false);
				l.at.getWorldPosition(this.lamp.position);
				this.lamp.color.copy(l.color);
				this.lamp.distance = l.reach;
				lamp = l.power * (0.12 + 0.88 * L.dark) * (1 - ss(0.32, 0.6, away)) * U.uPop.value * (this.calm ? 1 : 1 + 0.05 * Math.sin(t * 9));
			}
		});
		this.lamp.intensity = lamp;

		this.walk(dt, speed);
		this.finale(dt);
	}

	/** The logo walks up to a place, turns to the front, and wakes up as whoever lives there. */
	private walk(dt: number, speed: number): void {
		const { view } = this;
		const i = Math.round(view.hour);
		const away = Math.abs(view.hour - i);
		const here = this.spots[wrap(i)];
		const there = away < 0.13 && view.out < 0.3 && !!here;
		if (Math.abs(speed) > 0.015) this.facing = Math.sign(speed);
		const same = !this.who || this.who === here?.who;
		this.phase = this.calm ? +there : clamp(this.phase + (there && same ? dt : -dt) * (Math.abs(speed) > 0.9 ? 3 : 1.35));
		const p = this.phase;
		if (p > 0.5 && !this.who && there) {
			this.who = here.who;
			here.met = 0;
		}
		if (this.who && !(p > 0.5)) {
			this.who.root.visible = false;
			this.who.action = null;
			this.who = undefined;
		}
		const c = this.who ?? this.mark ?? here?.who;
		if (this.mark) this.mark.root.visible = c === this.mark;
		if (!c) return;
		c.root.visible = true;
		c.asLogo = p < 0.56 || !there;
		const k = this.tick(dt, wrap(i), view.inside);
		if (c === here?.who && there && p >= 1) {
			if (!here.met && c.spec.id !== 'hush' && !this.calm && view.inside < 0.5) c.play('happy');
			here.met += dt;
			if (c.spec.id !== 'hush') {
				c.wakeUp = Math.max(c.wakeUp, 1);
				// Now and then it does something of its own; not while the visitor is doing theirs.
				if (!this.calm && !this.alone && !c.action && !this.act.legs && !this.act.rest && (this.idle -= dt) < 0) {
					this.idle = 4 + Math.random() * 3;
					c.play(ACTS[(this.turn = (this.turn + 1) % ACTS.length)]);
				}
			}
			here.place.mind?.(c, k);
		}

		// Its feet keep to the ground it covers.
		const go = 1 - ss(0, 0.32, p);
		this.stride += (speed * dt * ARC) / (0.62 * SMALL * 1.55);
		if (this.mark) {
			this.mark.walk = mix(this.mark.walk ?? 0, clamp(Math.abs(speed) * ARC * 0.5) * go, ease(8, dt));
			this.mark.pace = this.stride * this.facing;
		}
		const ahead = this.calm || view.out > 0.5 || c !== this.mark ? 0 : this.facing * 0.66 * go;
		this.yaw = mix(this.yaw, ahead, ease(7, dt));
		const st = here?.place.stand?.(this.act, view.inside);
		c.run = st?.run ?? 0;
		if (st?.pace !== undefined && c !== this.mark) c.pace = st.pace;
		const [x, z] = [st?.x ?? 0, st?.z ?? 0];
		const s = (((view.hour + x / ARC) % 8) + 8) % 8;
		const r = R + ground(s, z) + (st?.y ?? 0) - 0.02;
		const a = x / R;
		this.slot.position.set(Math.sin(a) * Math.cos(z / R) * r, Math.cos(a) * Math.cos(z / R) * r, Math.sin(z / R) * r);
		this.under.copy(this.slot.position).setLength(R + ground(s, z));
		this.slot.rotation.set(0, this.yaw + (st?.turn ?? 0) * (view.inside > 0 ? 1 : 0), -a);
		this.slot.visible = view.out < 0.42;
		this.slot.scale.setScalar(SMALL * (1 - ss(0.2, 0.4, view.out)) + 0.001);

		c.viewYaw = this.slot.rotation.y;
		c.sunV.copy(this.from).transformDirection(this.camera.matrixWorldInverse);
		const key = this.sun.color.clone().multiplyScalar(this.sun.intensity * 0.33);
		if (c.U.uSunC) c.U.uSunC.value.copy(key);
		if (c.U.uEnvI) c.U.uEnvI.value = this.scene.environmentIntensity * 1.1;
		c.amb?.copy(this.light.above).multiplyScalar(0.35 + 0.65 * this.light.fill);
		if (this.alone && !this.posed) {
			// Measured, it stands as it does when it rests: no hop, no breath.
			this.posed = c.still = true;
			c.action = null;
			c.scatter = 0;
			for (let k = 0; k < 60; k++) c.update(0.05);
		}
		if (this.settle && c === this.who) {
			// It has been here a while: past waking up and finding its shape.
			this.settle = false;
			for (let k = 0; k < 36; k++) c.update(0.05);
		}
		c.update(dt);
		if (c.light) {
			this.slot.updateMatrixWorld(true);
			c.light(this.from, key);
		}
	}

	private finale(dt: number): void {
		const { giant, view } = this;
		if (!giant) return;
		const shown = view.out > 0.2;
		giant.o.visible = giant.pool.visible = shown;
		(giant.pool.material as THREE.MeshBasicMaterial).opacity = ss(0.4, 0.8, view.out);
		if (!shown) return;
		giant.c.sunV.copy(this.from).transformDirection(this.camera.matrixWorldInverse);
		giant.c.U.uSunC?.value.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.3);
		giant.c.update(dt);
		giant.c.head.visible = false;
	}

	/** One camera, from far enough to see who holds the planet down to a small person on top of it. */
	private look(): void {
		const { camera: c, view } = this;
		// The picture is made for the part of the canvas that can be seen; the rest only shows more ground.
		const { room } = view;
		const a = this.aspect / room;
		const i = Math.floor(view.hour);
		const step = ss(0.25, 0.75, view.hour - i);
		const path = between(shot(i, 'home', a), shot(i + 1, 'home', a), step);
		const hour = Math.round(view.hour);
		const inside = view.inside > 0 ? between(shot(hour, view.from, a), shot(hour, view.to, a), view.app) : path;
		const S = view.inside > 0 ? between(path, inside, view.inside) : path;

		const logo = view.logo ?? logoAt(a);
		const all = (3.76 * GIANT) / logo.h;
		let h = S.h * (all / S.h) ** Math.max(0, view.out);
		const w = clamp((h - S.h) / (all - S.h));
		const target = V3(mix(S.x, -HEAD.x * GIANT, w), mix(R + S.y, (1.88 - HEAD.y) * GIANT, w), 0);
		if (view.push > 0) {
			// Closer to one thing without it moving on screen: the picture grows around it.
			const spot = this.spots[wrap(hour)];
			const at = V3(0, R + 2, 0);
			spot?.place.source.getWorldPosition(at);
			target.lerp(at, view.push);
			h *= 1 - view.push;
		}
		const tilt = mix(S.tilt, 0, ss(0, 0.55, view.out));
		const sway = this.calm ? 0 : 0.02 * Math.sin(this.time * 0.21) * (1 - view.out);
		const dist = (this.dist = h / 2 / Math.tan((FOV * Math.PI) / 360));
		c.fov = (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) / room) * 180) / Math.PI;
		c.aspect = a * room;
		c.near = Math.max(0.4, dist * 0.12);
		c.far = dist * 2 + 200;
		c.position.set(target.x + Math.sin(sway) * dist * Math.cos(tilt), target.y + Math.sin(tilt) * dist, target.z + Math.cos(sway) * Math.cos(tilt) * dist);
		c.lookAt(target);
		c.updateProjectionMatrix();
		const away = ss(0.2, 1, view.out);
		const sx = mix(S.sx, logo.x, away);
		const sy = mix(S.sy, logo.y, away) * room;
		const e = c.projectionMatrix.elements;
		e[8] = -(2 * sx - 1);
		e[9] = 2 * sy - 1;
		c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
		c.updateMatrixWorld();
		if (view.aim > 0) {
			// The thing it flies into drifts to the middle.
			const [x, y] = this.source();
			e[8] += (2 * x - 1) * view.aim;
			e[9] += (1 - 2 * y) * view.aim;
			c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
		}

		// Where the land ends: the furthest point of the round ground the camera can see.
		const L = Math.hypot(c.position.y, c.position.z);
		const edge = Math.atan2(c.position.z, c.position.y) - Math.acos(Math.min(1, (R + 0.4) / L));
		const p = V3(c.position.x, Math.cos(edge) * R, Math.sin(edge) * R).project(c);
		// The sky is on the still picture, which covers the window round the same spot. (Beside the card that
		// picture has moved up with the page.)
		const up = view.inside > 0 && view.to === 'card' ? shot(hour, view.from, a).sy - S.sy : 0;
		const [picture, g] = [STILL[stillFor(a)], grown(a)];
		const [kx, ky, ax, ay] = [a / (picture * g), 1 / g, sx, mix(S.sy + up, logo.y, away)];
		this.sky.set(this.light, {
			aspect: picture,
			fit: [kx, ky / room, ax * (1 - kx), ay + (up - ay) * ky],
			tall: this.tall,
			time: this.calm ? 0 : this.time,
			turn: view.hour * STEP * 0.5 + (this.calm ? 0 : this.time * 0.004),
			horizon: mix(0.5 - p.y * 0.5, 0.78, away),
		});
	}

	draw(): void {
		const { film, view, light } = this;
		if (!film.w) return;
		if (this.alone) this.spin.visible = this.sky.mesh.visible = this.air.visible = false;
		const n = light.dark;
		const out = ss(0.2, 0.8, view.out);
		film.render(this.scene, this.camera, {
			focus: this.dist - 0.4,
			range: mix(3.4, 60, out),
			dof: mix(0.8, 0, out),
			bloom: mix(0.34, 0.62, n),
			threshold: mix(1.02, 0.8, n),
			vignette: mix(0.1, 0.26, n),
			fill: view.fill > 0 ? { amount: view.fill, color: view.color, from: this.fillFrom } : undefined,
		}, this.time);
	}
	private get fillFrom(): [number, number] {
		const [x, y] = this.source();
		return [x, 1 - y];
	}

	dispose(): void {
		this.film.dispose();
	}
}
