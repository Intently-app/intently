/**
 * One hour, alive, behind its own page: the place seen from its act, and from closer as the page turns
 * to the app. What the visitor does moves the place (Feel.act).
 */
import { SCENES } from '@intently/day/world/scenes';
import type { ChapterId } from '@intently/world/handoff';
import type { Act } from './places/place.ts';
import type { Planet, View } from './planet.ts';
import { run } from './run.ts';

/** An hour's interactive: what it has done to the place, this frame. */
export interface Feel {
	act?(dt: number, progress: number): Act;
	/** Something is still moving (an animation the visitor started); keep drawing at full rate. */
	busy?(): boolean;
}

export interface HeroOptions {
	id: ChapterId;
	/** The element the scene is drawn behind (it must be positioned). */
	host: HTMLElement;
	feel?: Feel;
	/** Called once a frame: how far the visitor has come from the act (0) to the app (1). */
	progress?: () => number;
	/** Something outside the scene is animating: keep drawing at full rate. */
	busy?: () => boolean;
	/** Stepped in from the home page: the clock there, so that its last frame is this one's first. */
	time?: number;
	onLive?: () => void;
	/** After each frame, where the app's source is, in CSS pixels from the host's top left. */
	onFrame?: (at: { source: [number, number] }) => void;
	/** The scene stopped (or never started): the page's still picture is what there is. */
	onStop?: (why: string) => void;
}

/** The scene's state on this page, for tests and debugging. */
export interface HeroState {
	frames: number;
	live: boolean;
	push: number;
	/** How much of the screen the app's colour has taken (0 … 1). */
	fill: number;
	source: [number, number];
	act: Act;
	/** Set by a test: draw only the creature. */
	alone: boolean;
	/** Where the ground under it is on screen, 0 … 1 down, and how tall one step of the world is there. */
	footing: { ground: number; step: number };
}

export type Flight = Pick<View, 'push' | 'aim' | 'fill' | 'color'>;

export interface Hero {
	/** Fly on into the source while a colour blooms out of it; resolves when the colour covers the screen. */
	flyInto(ms: number, at: (t: number) => Flight): Promise<void>; // at once when the scene has stopped
	/** Take the flight back: the visitor is here again (Back, or the next page never came). */
	land(): void;
	stop(why: string): void;
}

const REST: Flight = { push: 0, aim: 0, fill: 0, color: [0, 0, 0] };

export async function startHero(o: HeroOptions): Promise<Hero | null> {
	const { host, feel = {} } = o;
	const hour = SCENES.findIndex((s) => s.id === o.id);
	const state: HeroState = { frames: 0, live: false, push: 0, fill: 0, source: [0, 0], act: {}, alone: false, footing: { ground: 0, step: 0 } };
	(window as Window & { __intentlyHero?: HeroState }).__intentlyHero = state;

	let visible = true;
	const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
	io.observe(host);
	let stopped = false;
	let flight: { t0: number; ms: number; at: (t: number) => Flight; done: () => void } | null = null;
	const say = (planet: Planet, dt: number) => {
		const progress = o.progress?.() ?? 0;
		planet.act = { ...feel.act?.(dt, progress), progress };
		Object.assign(planet.view, REST, { hour, out: 0, inside: 1, app: progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2 });
		state.act = planet.act;
		planet.alone = state.alone;
	};

	const running = await run({
		host,
		className: 'hero-world',
		only: hour,
		time: o.time,
		prepare: async (planet) => {
			if (!(await planet.need(hour))) throw new Error('the place did not load');
			say(planet, 0.016);
			// The picture on the page, and the home page's last frame, both have the creature awake.
			planet.arrive();
		},
		frame: (planet, dt, now) => {
			if (!visible && !flight) return false;
			say(planet, dt);
			if (!flight) return;
			const t = Math.min(now - flight.t0, flight.ms);
			Object.assign(planet.view, flight.at(t));
			// Hold the last frame: the next page starts from it.
			if (t >= flight.ms) queueMicrotask(flight.done);
		},
		drawn: (planet) => {
			const [x, y] = planet.source();
			const box = host.querySelector('canvas')?.getBoundingClientRect();
			state.frames++;
			state.push = planet.view.push;
			state.fill = planet.view.fill;
			if (state.alone) state.footing = planet.footing();
			if (!box) return;
			state.source = [x * box.width, y * box.height];
			o.onFrame?.({ source: state.source });
		},
		busy: () => !!flight || !!feel.busy?.() || !!o.busy?.(),
		onLive: () => {
			state.live = true;
			o.onLive?.();
		},
		onStop: (why) => {
			io.disconnect();
			stopped = true;
			state.live = false;
			flight?.done();
			console.warn('[world] the scene stays still:', why);
			o.onStop?.(why);
		},
	});
	if (!running) return null;

	// The creature notices a pointer, and feels a poke.
	const at = (e: PointerEvent): [number, number] => {
		const r = running.canvas.getBoundingClientRect();
		return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
	};
	host.addEventListener('pointermove', (e) => running.planet.watch(at(e)), { passive: true });
	host.addEventListener('pointerleave', () => running.planet.watch(null), { passive: true });
	host.addEventListener('pointerdown', (e) => {
		if (!(e.target as Element).closest('a, button, input, select, label, .piece')) running.planet.poke(...at(e));
	}, { passive: true });

	return {
		flyInto: (ms, fly) => new Promise((done) => {
			// No frame will ever come: whoever waits for the flight has to get on.
			if (stopped) return done();
			flight = { t0: performance.now(), ms, at: fly, done };
		}),
		land: () => {
			flight = null;
		},
		stop: running.stop,
	};
}
