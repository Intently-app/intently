/**
 * The home page's day. The page is finished without any of this: each scene has its words and a still
 * picture of its place. This makes it one walk: the words come and go with the scroll, the rail says
 * which hour it is, and the planet (@intently/planet) is fetched once the page is up, drawn from the
 * same viewpoint as the picture on screen, and takes over from it. After that, places are fetched one
 * hour ahead of the visitor. It runs only when they haven't asked for reduced motion or to save data,
 * and WebGL2 works; otherwise the pictures stay.
 */
import Lenis from 'lenis';
import { SCENES } from '@intently/day/scenes';
import type { ChapterId, Tier } from '@intently/world/handoff';
import { parseReturn } from '@intently/world/handoff';
import { canAnimate, deviceSignals } from '@intently/world/capability';
import { ahead } from '@intently/planet/ahead';
import type { Running } from '@intently/planet/run';
import { logoAt } from '@intently/planet/shots';
import { CHAPTERS } from '../../data/chapters.ts';
import { DiveDirector, previewDive } from './dive-ui.ts';
import { attachGrab } from './grab.ts';
import { LAST, nextHour, whereAt } from './walk.ts';
import { afterFirstPaint } from '@intently/planet/when';

/** Without the walk, a link back from an app (#from=) still lands on its hour. */
function landOnReturn(): void {
	const r = parseReturn(location.hash);
	document.documentElement.classList.remove('returning', 'diving');
	if (!r) return;
	history.replaceState(history.state, '', location.pathname + location.search);
	document.querySelector(`[data-scene="${r.ch}"]`)?.scrollIntoView({ block: 'center' });
}

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
	return t * t * (3 - 2 * t);
};

export function start(): void {
	const root = document.documentElement;
	const scenes = SCENES.map((s) => document.querySelector<HTMLElement>(`[data-scene="${s.id}"]`)!);
	if (!canAnimate(deviceSignals()) || scenes.some((s) => !s)) {
		root.classList.remove('walk');
		landOnReturn();
		return;
	}
	// The scenes have room to unfold from the first paint on (Base.astro); make sure of it.
	root.classList.add('walk');

	const words = scenes.map((s) => s.querySelector<HTMLElement>('.words'));
	const asides = scenes.map((s) => s.dataset.aside ?? '');
	const family = document.querySelector<HTMLElement>('.family-wrap');
	const figure = document.querySelector<HTMLElement>('.constellation .figure');
	const teller = document.querySelector<HTMLElement>('[data-storyteller]');
	const rail = new Map(CHAPTERS.map((c) => [c.id, document.querySelector<HTMLElement>(`[data-rail="${c.id}"]`)]));

	// ——— Where the visitor is ———
	let tops: number[] = [];
	let heights: number[] = [];
	const lenis = new Lenis({ autoRaf: false, anchors: { duration: 1.2 }, lerp: 0.09 });
	const measure = () => {
		scenes.forEach((s, i) => {
			const r = s.getBoundingClientRect();
			tops[i] = r.top + scrollY;
			heights[i] = r.height;
		});
		lenis.resize();
	};
	/** The scroll position that puts scene i in the middle; the opening is simply the top of the page. */
	const restAt = (i: number) => (i === 0 ? 0 : tops[i] + heights[i] / 2 - innerHeight / 2);
	const uAt = (y: number) => {
		if (y <= 0) return 0;
		for (let i = 0; i < LAST; i++) {
			const [a, b] = [restAt(i), restAt(i + 1)];
			if (y < b) return i + (y - a) / (b - a);
		}
		return LAST;
	};
	measure();
	new ResizeObserver(measure).observe(document.body);
	addEventListener('resize', measure);
	document.fonts?.ready.then(measure);

	let u = uAt(scrollY);
	let velocity = 0;
	let heading = 1;
	let current = '';
	let moved = performance.now();

	/** Read-only state for tests and debugging: what the page and the planet are doing right now. */
	const state = {
		u, scene: '', hour: 0, out: 1, frames: 0, resting: false, zenith: '',
		/** The creature on screen, in CSS pixels. */
		walker: { x: 0, y: 0, head: 0 },
		/** Hours fetched so far. */
		here: [] as number[],
		dive: null as { push: number; fill: number } | null,
		/** Draws that moment of a dive instead of the live one; nothing navigates. */
		preview: null as { app: string; t: number; tier?: Tier; back?: boolean } | null,
	};
	(window as Window & { __intentlyWorld?: typeof state }).__intentlyWorld = state;

	let live: Running | null = null;
	const director = new DiveDirector({
		u: () => u,
		begin: () => {
			lenis.stop();
			root.classList.add('diving');
		},
		end: () => {
			lenis.start();
			root.classList.remove('diving');
		},
		restore: (y) => {
			lenis.scrollTo(y, { immediate: true, force: true });
			u = uAt(y);
		},
		sceneY: (ch: ChapterId) => {
			const i = SCENES.findIndex((s) => s.id === ch);
			return i < 0 ? null : restAt(i);
		},
		slow: () => !!live?.slow,
		ready: () => root.classList.contains('world-live'),
	});

	// ——— The storyteller: one line above the creature once the visitor has paused at an hour ———
	let told = -1;
	let size = [0, 0];
	const tell = (now: number, i: number, logo: { x: number; y: number; h: number } | null) => {
		// Not measured before it can be seen.
		if (!teller || !root.classList.contains('world-live')) return;
		if (i < 0 || !asides[i]) moved = now;
		if (now - moved < 700 || director.active) {
			teller.classList.remove('on');
			return;
		}
		if (told !== i) {
			told = i;
			teller.textContent = asides[i];
			teller.dataset.sky = SCENES[i].sky;
			size = [teller.offsetWidth, teller.offsetHeight];
		}
		// Clear of the day rail on wide screens, and of the screen's edge on any; and never over the words.
		if (logo) {
			// At the opening there is only the logo: the line stands under it, and says how to begin.
			const left = logo.x * innerWidth - size[0] / 2;
			teller.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.min(innerHeight - size[1] - 14, (logo.y + logo.h / 2) * canvasHeight() + 18))}px)`;
			teller.classList.add('on');
			return;
		}
		const { x, head } = state.walker;
		const right = innerWidth - size[0] - (innerWidth > 1180 ? 76 : 12);
		const top = head - size[1] - 14;
		const said = words[i]?.lastElementChild?.getBoundingClientRect();
		const crowded = !!said && said.width > 0 && innerWidth < 821 && top < said.bottom + 8;
		teller.style.transform = `translate(${Math.round(Math.min(Math.max(12, x - 18), right))}px, ${Math.round(top)}px)`;
		teller.classList.toggle('on', !crowded);
	};

	// ——— The page, once a frame, with or without the planet ———
	let reading = -1;
	const page = (now: number) => {
		lenis.raf(now);
		const was = u;
		u = uAt(scrollY);
		velocity += (u - was - velocity) * 0.2;
		if (Math.abs(u - was) > 1e-4) {
			heading = Math.sign(u - was);
			moved = now;
		}
		// Words fade in as their scene arrives and out as it leaves.
		const middle = scrollY + innerHeight / 2;
		reading = -1;
		words.forEach((w, i) => {
			if (!w) return;
			const p = (middle - tops[i]) / heights[i];
			const o = i === 0 ? 1 - smooth(0.02, 0.13, u) : smooth(0.08, 0.24, p) * (i === LAST ? 1 : 1 - smooth(0.66, 0.86, p));
			if (o > 0.92) reading = i;
			const v = o.toFixed(3);
			if (w.style.opacity !== v) {
				w.style.opacity = v;
				// Words that can't be seen can't be pressed either.
				w.style.visibility = o < 0.02 ? 'hidden' : '';
			}
		});
		const nearest = SCENES[Math.round(u)]?.id ?? '';
		if (nearest !== current) {
			rail.forEach((a, id) => a && (id === nearest ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')));
			current = nearest;
		}
		state.u = u;
		state.scene = nearest;
	};
	let own = true;
	const alone = (now: number) => {
		if (!own) return;
		page(now);
		requestAnimationFrame(alone);
	};
	requestAnimationFrame(alone);

	director.attach();
	const back = director.returning();
	if (back) director.back(back);
	else if (!director.stepOut()) root.classList.remove('returning', 'diving');

	const still = (why: string) => {
		live = null;
		director.abandon();
		root.classList.remove('world-live', 'world-near', 'returning', 'diving');
		teller?.classList.remove('on');
		if (!own) {
			own = true;
			requestAnimationFrame(alone);
		}
		console.warn('[world] the pictures stay still:', why);
	};

	// ——— The planet ———
	void (async () => {
		// Coming back out of an hour or an app, the flight is waiting for it.
		await afterFirstPaint(director.active ? 'now' : scrollY > innerHeight * 0.4 && 'soon');
		const where = () => whereAt(director.u ?? u);
		ahead(where().hour, true);
		const { run } = await import('@intently/planet/run');
		let wanted = -1;
		let since = 0;
		live = await run({
			host: document.body,
			className: 'world',
			prepare: async (planet) => {
				const w = where();
				Object.assign(planet.view, w);
				await Promise.all([planet.walker(), w.out > 0.2 ? planet.figure() : null, planet.need(w.hour)]);
				planet.arrive();
			},
			frame: (planet, dt, now) => {
				own = false;
				page(now);
				// Once the list of apps covers the screen, the planet can rest (unless a flight starts there).
				state.resting = !!family && family.getBoundingClientRect().top <= 0 && !director.active;
				if (state.resting) return false;
				const w = where();
				const flight = state.preview ? previewDive(state.preview) : director.view(now);
				Object.assign(planet.view, { inside: 0, app: 0, push: 0, aim: 0, fill: 0 }, w, flight);
				// The seven lights are the page's own: at the end the logo stands exactly behind them.
				planet.view.logo = null;
				if (w.hour > LAST / 2 && w.out > 0 && figure) {
					const r = figure.getBoundingClientRect();
					if (r.width > 0) planet.view.logo = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height * 0.47) / canvasHeight(), h: (r.height * 0.94) / canvasHeight() };
				}
				state.dive = flight && 'push' in flight ? { push: flight.push!, fill: flight.fill! } : null;
				// The page's own colour layer (Base.astro) steps aside once the planet draws the way back.
				if (flight && root.classList.contains('returning')) requestAnimationFrame(() => root.classList.remove('returning'));

				// This hour at once; the next one when things have been calm for a moment.
				const i = Math.round(w.hour);
				if (!planet.spots[i % 8]) void planet.need(i);
				if (w.out > 0.05 || w.hour > LAST - 1.4) void planet.figure();
				const next = nextHour(w, heading);
				if (next !== wanted) {
					wanted = next ?? -1;
					since = 0;
				}
				since += dt;
				if (next !== null && since > 0.5 && planet.spots[i % 8]) void planet.need(next);
			},
			drawn: (planet, canvas) => {
				director.drawn(canvas, planet.time);
				const at = planet.figureAt();
				const h = canvas.clientHeight;
				state.walker = { x: at.head[0] * innerWidth, y: at.feet[1] * h, head: at.head[1] * h };
				state.frames++;
				state.hour = planet.view.hour;
				state.out = planet.view.out;
				state.zenith = `#${planet.light.zenith.getHexString().toUpperCase()}`;
				state.here = planet.spots.flatMap((s, k) => (s ? [k] : []));
				const opening = planet.view.out > 0.995 && reading === 0;
				tell(performance.now(), opening || planet.view.out < 0.05 ? reading : -1, opening ? logoAt(innerWidth / h) : null);
			},
			busy: () => Math.abs(velocity) > 2e-5 || director.active || !!state.preview || planet_busy(),
			onLive: () => root.classList.add('world-near'),
			onStop: still,
		});
		if (!live) return;
		const { planet, canvas } = live;
		// The still picture fades from over its double.
		requestAnimationFrame(() => root.classList.add('world-live'));

		const at = (e: PointerEvent): [number, number] => [e.clientX / canvas.clientWidth, e.clientY / canvas.clientHeight];
		const journey = document.querySelector<HTMLElement>('.journey')!;
		journey.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && planet.watch(at(e)), { passive: true });
		attachGrab(journey, {
			free: () => !!live && !director.active,
			// A drag across most of the screen is one hour.
			rate: () => (heights[1] / innerWidth) * 1.35,
			scrollTo: (y, smoothly) => lenis.scrollTo(y, smoothly ? { duration: 1.1 } : { immediate: true }),
			settle: (y) => restAt(Math.round(uAt(y))),
			tap: (e) => {
				planet.poke(...at(e));
				poked = performance.now();
			},
		});
	})().catch((e: unknown) => still(String(e)));

	let poked = -1e4;
	const planet_busy = () => performance.now() - poked < 2500;
	const canvasHeight = () => live?.canvas.clientHeight || innerHeight;
}
