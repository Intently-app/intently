/**
 * Runs the planet behind a page: makes the canvas, fits it to the window, draws it, and keeps an eye
 * on how fast that goes. The page has a still picture of the same view; `onLive` says when this has
 * drawn over it, `onStop` when it won't (any more).
 */
import { pageBudget, patient } from './budget.ts';
import { Film } from './film.ts';
import { Planet } from './planet.ts';
import { wait } from './turns.ts';

export interface RunOptions {
	/** The canvas goes in here, first. */
	host: HTMLElement;
	className: string;
	/** An hour's own page. */
	only?: number;
	/** The place's big thing stands close to its creature (PlanetOptions). */
	close?: boolean;
	/** Seconds already on the clock. */
	time?: number;
	/** What must be there before the first frame. */
	prepare(planet: Planet): Promise<unknown>;
	/** Before each frame: say where the visitor is. Return false to rest (nothing is drawn). */
	frame(planet: Planet, dt: number, now: number): boolean | void;
	/** After each frame, while its pixels can still be read. */
	drawn?(planet: Planet, canvas: HTMLCanvasElement): void;
	/** Something is moving: draw at the full rate. */
	busy(): boolean;
	onLive(): void;
	onStop(why: string): void;
}

export interface Running {
	planet: Planet;
	canvas: HTMLCanvasElement;
	/** Its frames have been slow, and it draws fewer pixels for it. */
	readonly slow: boolean;
	stop(why: string): void;
}

/** Tests draw in software: fewer pixels say the same (window.__intentlyScale). */
const scale = () => (window as Window & { __intentlyScale?: number }).__intentlyScale;

export async function run(o: RunOptions): Promise<Running | null> {
	const canvas = document.createElement('canvas');
	canvas.className = o.className;
	canvas.setAttribute('aria-hidden', 'true');
	let planet: Planet;
	try {
		const film = new Film(canvas, patient());
		await wait();
		planet = new Planet(film, { only: o.only, close: o.close });
	} catch (e) {
		o.onStop(`no webgl: ${e instanceof Error ? e.message : e}`);
		return null;
	}
	planet.time = o.time ?? 0;
	o.host.prepend(canvas);

	// The world is soft, so it needn't be drawn at the screen's full resolution.
	let cap = matchMedia('(pointer: coarse)').matches ? 1.15 : 1.3;
	let resized = false;
	const fit = () => {
		resized = false;
		const k = scale() ?? Math.min(devicePixelRatio || 1, cap);
		const [w, h] = [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight];
		planet.resize(Math.round(w * k), Math.round(h * k), w / h);
	};
	fit();
	// Resizing clears the canvas, so it waits for the next frame: no blank one in between.
	const ro = new ResizeObserver(() => (resized = true));
	ro.observe(canvas);

	let running = true;
	const self = {
		planet,
		canvas,
		slow: false,
		stop(why: string) {
			if (!running) return;
			running = false;
			ro.disconnect();
			canvas.remove();
			planet.dispose();
			o.onStop(why);
		},
	};
	canvas.addEventListener('webglcontextlost', (e) => {
		e.preventDefault();
		self.stop('context lost');
	});

	try {
		await o.prepare(planet);
	} catch (e) {
		self.stop(`not ready: ${e instanceof Error ? e.message : e}`);
		return null;
	}
	if (!running) return null;

	const budget = pageBudget();
	const t0 = performance.now();
	let last = t0;
	let lastDrawn = t0;
	let since = 0;
	let tick = 0;
	let drew = false;
	let live = false;
	let quiet = 0;
	let arrivals = planet.arrivals;
	const loop = (now: number) => {
		if (!running) return;
		requestAnimationFrame(loop);
		tick++;
		since++;
		if (document.hidden) {
			drew = false;
			return;
		}
		// When nothing is touched, clouds and stars can drift at half the frame rate.
		quiet = resized || o.busy() ? 0 : quiet + 1;
		if (live && quiet > 30 && tick % 2) return;
		const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
		last = now;
		if (o.frame(planet, dt, now) === false) {
			drew = false;
			return;
		}
		if (resized) fit();
		planet.update(dt);
		planet.draw();
		o.drawn?.(planet, canvas);
		if (!live) {
			live = true;
			o.onLive();
		}
		// A frame in which an hour arrived says nothing about the device.
		const steady = drew && arrivals === planet.arrivals;
		arrivals = planet.arrivals;
		const verdict = budget.frame((now - lastDrawn) / since, steady, now - t0);
		lastDrawn = now;
		since = 0;
		drew = true;
		if (verdict === 'lower') {
			self.slow = !patient();
			cap = Math.max(0.6, cap * 0.75);
			resized = true;
		} else if (verdict === 'static') self.stop('too slow');
	};
	requestAnimationFrame(loop);
	return self;
}
