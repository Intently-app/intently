/**
 * One hour of the day, alive, behind an element of any page: the hub's hour pages and the app sites
 * that live in that hour. The scene drifts (clouds, lights, smoke), the page's own interactive plays
 * inside it (Feel), and the camera stands where the page puts it (pose).
 *
 * The visitor's controls always work; where the world can't run (reduced motion, no WebGL2, a slow
 * device) the page keeps its still landscape and `onStop` tells it so.
 */
import type { ChapterId } from '@intently/world/handoff';
import { SCENES } from '../world/scenes.ts';
import type { Rgb } from '../lib/color.ts';
import { buildAtlas, type Sprite } from './atlas.ts';
import { Renderer, type DiveDraw } from './renderer.ts';
import { frameAt, type Frame } from './timeline.ts';
import { pageBudget } from './budget.ts';
import { project, REST, unproject, type Eye } from './depth.ts';
import { canRun, markInner, pointCloud } from './setup.ts';

export interface FeelContext {
	time: number;
	dt: number;
	/** An element's box in world units (for drawing into a spot the page lays out). */
	toUnits: (r: DOMRect) => [number, number, number, number];
	/** The atlas, for adding sprites (a bird, a light). */
	sprites: Map<string, Sprite>;
	/** 0 at the act … 1 at the app: how far the visitor has come through this hour. */
	progress: number;
	/** Where the camera is in this frame. */
	eye: Eye;
	/** The place on the foreground that shows at a spot on screen (units), and the other way round. */
	toWorld: (x: number, y: number) => [number, number];
	toScreen: (x: number, y: number) => [number, number];
}

export interface Feel {
	/** Adjust the frame for the visitor's input: the world's side of the interactive. */
	patch?(frame: Frame, ctx: FeelContext): void;
	/** Something is still moving (an animation the visitor started); keep drawing at full rate. */
	busy?(): boolean;
	/** How far the figure has walked on from this hour's resting place, in scenes (0 … 0.3). */
	ahead?(): number;
	/** What the app comes out of, on screen (units): the phone, the pond, the lantern. Default: the figure's hands. */
	source?(frame: Frame, ctx: FeelContext): [number, number] | null;
}

export interface HeroOptions {
	id: ChapterId;
	/** The element the scene is drawn behind (it must be positioned). */
	host: HTMLElement;
	feel?: Feel;
	/** The camera for this frame; at rest when absent. */
	pose?: (frame: Frame) => Eye;
	/** How far through the hour the visitor is (0 … 1). */
	progress?: () => number;
	/** Something outside the scene is animating: keep drawing at full rate. */
	busy?: () => boolean;
	/** Seconds already on the clock, so clouds carry on from the page before. */
	time?: number;
	/** The scene has drawn its first frame. */
	onLive?: () => void;
	/** After each frame, where the app's source is, in CSS pixels from the host's top left. */
	onFrame?: (at: { source: [number, number]; feet: [number, number]; scale: number }) => void;
	/** The scene stopped (or never started): the page's still landscape is what there is. */
	onStop?: (why: string) => void;
}

/** The world's state on this page, for tests and debugging. */
export interface HeroState {
	frames: number;
	live: boolean;
	zeta: number;
	/** How much of the screen the app's colour has taken (0 … 1). */
	fill: number;
	feet: [number, number];
}

export interface Hero {
	/** Fly on into the source while `color` blooms out of it; resolves when the colour covers the screen. */
	flyInto(color: Rgb, ms: number, dive: (from: Eye, focus: [number, number], t: number) => DiveDraw): Promise<void>;
	/** Take the flight back: the visitor is here again (Back, or the next page never came). */
	land(): void;
	stop(why: string): void;
}

export async function startHero(o: HeroOptions): Promise<Hero | null> {
	const { id, host, feel = {} } = o;
	const state: HeroState = { frames: 0, live: false, zeta: 0, fill: 0, feet: [0, 0] };
	(window as Window & { __intentlyHero?: HeroState }).__intentlyHero = state;
	if (!canRun()) {
		o.onStop?.('still');
		return null;
	}

	const index = SCENES.findIndex((s) => s.id === id);
	const art = await Promise.all([buildAtlas(markInner), pointCloud(markInner)]).catch((e: unknown) => {
		console.warn('[world] the scene stays still:', e);
		return null;
	});
	if (!art) {
		o.onStop?.('no artwork');
		return null;
	}
	const [{ canvas: atlas, sprites }, cloud] = art;
	const canvas = document.createElement('canvas');
	canvas.className = 'hero-world';
	canvas.setAttribute('aria-hidden', 'true');
	host.prepend(canvas);

	let renderer: Renderer;
	try {
		renderer = new Renderer(canvas, atlas, cloud);
	} catch (e) {
		canvas.remove();
		console.warn('[world] the scene stays still:', e);
		o.onStop?.('no webgl');
		return null;
	}

	// A little sharper than the home page on phones: here the figure is close, and the weeks are small.
	let dprCap = matchMedia('(pointer: coarse)').matches ? 1.35 : 1.5;
	const measure = () => renderer.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio || 1, dprCap));
	measure();
	// Resizing clears the canvas, so it waits for the next frame to be drawn: no blank frame in between.
	let resized = false;
	const ro = new ResizeObserver(() => (resized = true));
	ro.observe(canvas);

	let visible = true;
	const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
	io.observe(host);

	const budget = pageBudget();
	const t0 = performance.now();
	const clock0 = o.time ?? 0;
	let last = t0;
	let drewLast = false;
	let lastDrawn = t0;
	let ticksSince = 0;
	let tick = 0;
	let running = true;
	let eye: Eye = REST;
	let walked = feel.ahead?.() ?? 0;
	let speed = 0;
	let flight: { t0: number; ms: number; from: Eye; focus: [number, number] | null; draw: (from: Eye, focus: [number, number], t: number) => DiveDraw; done: () => void } | null = null;

	const stop = (why: string) => {
		if (!running) return;
		running = false;
		ro.disconnect();
		io.disconnect();
		canvas.remove();
		state.live = false;
		flight?.done();
		console.warn('[world] the scene stays still:', why);
		o.onStop?.(why);
	};
	canvas.addEventListener('webglcontextlost', (e) => {
		e.preventDefault();
		stop('context lost');
	});

	const loop = (now: number) => {
		if (!running) return;
		requestAnimationFrame(loop);
		tick++;
		ticksSince++;
		if ((!visible && !flight) || document.hidden) {
			drewLast = false;
			return;
		}
		// The scene only drifts when nobody is touching it: half rate is plenty.
		if (!resized && !flight && !feel.busy?.() && !o.busy?.() && tick % 2 === 1) return;

		const cssH = canvas.clientHeight;
		if (!cssH) return;
		if (resized) {
			resized = false;
			measure();
		}
		const visW = (canvas.clientWidth / cssH) * 1000;
		const scale = cssH / 1000;
		const box = canvas.getBoundingClientRect();
		const toUnits = (r: DOMRect): [number, number, number, number] => [
			(r.left - box.left - box.width / 2) / scale,
			(r.top - box.top) / scale,
			r.width / scale,
			r.height / scale,
		];
		const time = clock0 + (now - t0) / 1000;
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		const ahead = feel.ahead?.() ?? 0;
		speed += ((ahead - walked) / Math.max(dt, 0.008) / 60 - speed) * 0.25;
		walked = ahead;
		const frame = frameAt({ u: index + ahead, visW, time, velocity: speed, sprites, markRect: null });
		const progress = o.progress?.() ?? 0;
		eye = o.pose?.(frame) ?? REST;
		const here = eye;
		const toScreen = (x: number, y: number) => project(here, 1, x, y);
		const ctx: FeelContext = { time, dt, toUnits, sprites, progress, eye, toWorld: (x, y) => unproject(here, 1, x, y), toScreen };
		feel.patch?.(frame, ctx);
		const walker = frame.sprites.find((s) => s.kind === 'walker' && !s.flipY);
		const source = feel.source?.(frame, ctx) ?? (walker ? toScreen(walker.x + 20, walker.y - 44) : [0, 800] as [number, number]);

		let dive: DiveDraw = { eye, fill: 0, color: [0, 0, 0], focus: [0, 0] };
		if (flight) {
			const t = Math.min(now - flight.t0, flight.ms);
			// The flight turns to the same thing, as a place in the landscape.
			flight.focus ??= ctx.toWorld(...source);
			dive = flight.draw(flight.from, flight.focus, t);
			if (t >= flight.ms) {
				const { done } = flight;
				// Hold the last frame: the next page starts from it.
				queueMicrotask(done);
			}
		}
		renderer.render(frame, time, dive);
		state.frames++;
		state.zeta = dive.eye.zeta;
		state.fill = dive.fill;
		const px = ([x, y]: [number, number]): [number, number] => {
			const [sx, sy] = project(dive.eye, 1, x, y);
			return [box.width / 2 + sx * scale, sy * scale];
		};
		state.feet = walker ? px([walker.x, walker.y]) : [0, 0];
		o.onFrame?.({ source: [box.width / 2 + source[0] * scale, source[1] * scale], feet: state.feet, scale });
		if (!state.live) {
			state.live = true;
			o.onLive?.();
		}

		// Judge the time per display frame, whether we draw every frame or every other one.
		const decision = budget.frame((now - lastDrawn) / ticksSince, drewLast, now - t0);
		lastDrawn = now;
		ticksSince = 0;
		drewLast = true;
		if (decision === 'lower') {
			dprCap = Math.max(0.6, dprCap * 0.75);
			resized = true;
		} else if (decision === 'static' && !flight) stop('too slow');
	};
	requestAnimationFrame(loop);

	return {
		flyInto: (_color, ms, draw) => new Promise((done) => {
			if (!running) return done();
			flight = { t0: performance.now(), ms, from: eye, focus: null, draw, done };
		}),
		land: () => {
			flight = null;
		},
		stop,
	};
}
