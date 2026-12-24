/**
 * Leaving an hour for an app's site, and coming back to it: what the visitor can do about the flight,
 * and the flight itself in both directions. bridge.ts decides which clicks start one. The home page's
 * flights (dive-ui.ts) follow the same rules:
 *
 * - it is announced; any key, press or scroll goes straight to its end, and does nothing else: what it
 *   would hit is under the colour;
 * - Esc, before the hand-over, flies back;
 * - Back from the app, or an app that never comes, flies out of its colour;
 * - whichever way it ends here, the keyboard is on the link it began with, and the page is where the
 *   visitor left it. If they have scrolled or moved on since, it is left alone.
 */
import { app as appOf } from '@intently/registry';
import type { Hero } from '@intently/planet/hero';
import { hexToRgb } from '@intently/day/lib/color';
import { arrivalColor } from '@intently/world/arrival-color';
import type { Tier } from '@intently/world/handoff';
import { forgetDive } from '@intently/world/reverse';
import { cancelSpeculation } from '@intently/world/speculate';
import { RETURN_MS } from '@intently/world/timing';
import { diveAt, diveLength } from './dive.ts';
import { onceSeen } from './when.ts';

const BLOOM_MS = 320;

/** Tests slow the flights down (window.__intentlyDiveSlowmo = 6) to watch them in a software-rendered browser. */
const slowmo = () => Math.max(1, (window as Window & { __intentlyDiveSlowmo?: number }).__intentlyDiveSlowmo ?? 1);

/** The screen on its way into the app's colour, and out of it again. */
export interface Way {
	/** Resolves when the colour covers the screen. Never, once `back` has been asked for. */
	out(): Promise<void>;
	/** From wherever it has got to, back to the page. */
	back(): Promise<void>;
	/** Straight to the end of whichever of the two is playing. */
	hurry(): void;
}

/** The camera goes on into the scene. `covered`: the page is under the app's colour, after a fresh load; start from there. */
export function flight(hero: Hero, app: string, tier: Tier, covered = false): Way {
	const color = hexToRgb(arrivalColor(appOf(app)));
	const end = diveLength(tier);
	const root = document.documentElement;
	/** How far into the dive the screen is (ms). */
	let at = covered ? end : 0;
	let hurry = () => {};
	root.classList.add('leaving');
	const play = (ms: number, where: (k: number) => number) => new Promise<void>((done) => {
		const length = Math.max(1, ms * slowmo());
		let first = -1;
		let hurried = false;
		hurry = () => (hurried = true);
		void hero.flyInto(length, (t) => {
			// Counted from the first frame drawn, so that one is where the page was left.
			if (first < 0) first = Math.min(t, length - 1);
			at = where(hurried ? 1 : (t - first) / (length - first));
			// The scene is the app's colour from this frame on; the page's own cover (Base.astro) has done its work.
			if (covered) root.classList.remove('returning', 'flying-home');
			// The end is on screen in this frame; go on in the next.
			if (hurried) requestAnimationFrame(() => done());
			return diveAt(tier, color, at);
		}).then(done);
	});
	return {
		out: () => play(end, (k) => k * end),
		back: async () => {
			const start = at;
			// The home page's way back (dive.ts returnAt), from here: a shorter way takes less time.
			await play(RETURN_MS * Math.cbrt(start / end), (k) => start * (1 - k) ** 3);
			hero.land();
			root.classList.remove('leaving');
		},
		hurry: () => hurry(),
	};
}

/** Without the scene on screen, the colour blooms from the place that was pressed. */
export function bloom(app: string, x: number, y: number): Way {
	const veil = document.createElement('div');
	veil.setAttribute('aria-hidden', 'true');
	const shut = `circle(0px at ${x}px ${y}px)`;
	const open = `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`;
	const ms = BLOOM_MS * slowmo();
	Object.assign(veil.style, {
		position: 'fixed', inset: '0', zIndex: '2147483000', pointerEvents: 'none', background: arrivalColor(appOf(app)),
		clipPath: shut,
	});
	document.body.append(veil);
	let hurry = () => {};
	const play = (to: string) => new Promise<void>((done) => {
		veil.style.transition = `clip-path ${ms}ms cubic-bezier(.5,0,.75,0)`;
		const timer = setTimeout(done, ms);
		hurry = () => {
			clearTimeout(timer);
			veil.style.transition = 'none';
			veil.style.clipPath = to;
			done();
		};
		requestAnimationFrame(() => requestAnimationFrame(() => { veil.style.clipPath = to; }));
	});
	return {
		out: () => play(open),
		back: async () => {
			await play(shut);
			veil.remove();
		},
		hurry: () => hurry(),
	};
}

/** Keys that would move the page, or the keyboard, under a flight. */
const MOVES = new Set(['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']);

/** The page has loaded, and the first frame after that has been drawn: the scroll is where Back wants it. */
const loaded = new Promise<void>((done) => {
	const drawn = () => requestAnimationFrame(() => requestAnimationFrame(() => done()));
	if (document.readyState === 'complete') drawn();
	else addEventListener('load', drawn, { once: true });
});

/** How long the keyboard waits for `loaded` (ms): a picture that never comes doesn't keep it from the link. */
const PATIENCE = 3000;

/** One trip at a time: the visitor's say in it, the hand-over, and the way home. */
export class Trip {
	private now: { way: Way; link: HTMLElement | null; gone: boolean; returning: boolean } | null = null;
	private live: HTMLElement;
	/** The last press began during a flight. */
	private blind = false;
	/** The visitor has gone on to something else on this page since it loaded (Chapter.astro listens before this does), or since they left by a link. */
	moved = !!window.__intentlyMoved;

	constructor() {
		this.live = document.createElement('p');
		this.live.className = 'visually-hidden';
		this.live.setAttribute('aria-live', 'polite');
		document.body.append(this.live);
		addEventListener('keydown', (e) => this.key(e), { capture: true });
		addEventListener('pointerdown', () => {
			this.blind = !!this.now;
			if (!this.now) this.moveOn();
			this.hurry();
		}, { capture: true, passive: true });
		for (const e of ['wheel', 'touchmove']) addEventListener(e, () => {
			this.moveOn();
			this.hurry();
		}, { capture: true, passive: true });
		for (const e of ['click', 'auxclick']) addEventListener(e, (ev) => {
			// Before a flight takes over from the page's own colour, Chapter.astro does the same. A press that
			// brought the flight to its end comes up after it; the keyboard's click (detail 0) has no press.
			if (!this.now && !(this.blind && (ev as MouseEvent).detail)) return;
			ev.preventDefault();
			ev.stopImmediatePropagation();
		}, { capture: true });
		// Back restores the page as it was left (the bfcache), covered in the app's colour.
		addEventListener('pageshow', (e) => {
			if (e.persisted) void this.home();
		});
	}

	get active(): boolean {
		return !!this.now;
	}

	/** Off to `url`, which finishes the flight. */
	async leave(link: HTMLElement, name: string, url: string, way: Way): Promise<void> {
		const trip = { way, link, gone: false, returning: false };
		this.now = trip;
		this.moved = false;
		this.live.textContent = `Opening ${name}…`;
		await way.out();
		if (this.now !== trip || trip.returning) return;
		trip.gone = true;
		location.assign(url);
		// Stopped on the way out: there is no colour to wait in.
		if (document.documentElement.classList.contains('stage-off')) this.stopped();
		// If the app's page never comes (offline, or Stop), give the hour back.
		setTimeout(() => onceSeen(() => {
			if (this.now === trip) void this.home();
			else if (!this.now) this.forget();
		}), 6000);
	}

	/** The scene has stopped. If it was what covered the hour, the hour is there again while the app is still on its way. */
	stopped(): void {
		if (this.now?.gone && document.documentElement.classList.contains('leaving')) void this.home(true);
	}

	/** Loaded again by Back: out of the app's colour, to the link that was followed. */
	arrive(way: Way, link: HTMLElement | null): Promise<void> {
		this.now = { way, link, gone: true, returning: false };
		return this.home();
	}

	/** `coming`: the app may still open, and then Back is a way back from it, unless the visitor has moved on here. */
	private async home(coming = false): Promise<void> {
		const trip = this.now;
		if (!trip || trip.returning) return;
		trip.returning = true;
		this.live.textContent = '';
		if (!coming) this.forget();
		await trip.way.back();
		if (this.now === trip) this.now = null;
		void this.focusBack(trip.link);
	}

	/** Told once: coming back here later, from anywhere else, is not a way back from the app. */
	private forget(): void {
		if (history.state?.dive) history.replaceState(forgetDive(history.state), '');
	}

	private moveOn(): void {
		this.moved = true;
		if (!this.now) this.forget();
	}

	/** The keyboard goes back to the link, which brings the stage to it too; not for someone who has moved on. */
	async focusBack(link: HTMLElement | null): Promise<void> {
		if (!link) return;
		const alone = () => {
			const at = document.activeElement;
			return this.now || this.moved || (at && at !== document.body && at !== link);
		};
		// The page may be laid out differently now: the scene has stopped, or the browser put it back too early.
		const show = () => {
			const { top, bottom } = link.getBoundingClientRect();
			if (!alone() && (top < 0 || bottom > innerHeight)) link.scrollIntoView({ block: 'center', behavior: 'instant' });
		};
		show();
		// While the page loads, the browser is still putting the scroll back; a focus in the middle of that sends it astray.
		await Promise.race([loaded, new Promise((done) => setTimeout(done, PATIENCE))]);
		if (alone()) return;
		// From here on the page is placed by the link. A `load` that comes later still would have the browser
		// put its own scroll back once more, and the link off the screen with it.
		const auto = () => (history.scrollRestoration = 'auto');
		history.scrollRestoration = 'manual';
		addEventListener('pagehide', auto);
		link.focus({ preventScroll: true });
		show();
		await loaded;
		removeEventListener('pagehide', auto);
		auto();
		show();
	}

	private key(e: KeyboardEvent): void {
		const trip = this.now;
		if (!trip) {
			this.moveOn();
			return;
		}
		if (MOVES.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
		// A key still held down from pressing the link says nothing new.
		if (e.repeat) return;
		if (e.key === 'Escape' && !trip.gone && !trip.returning) {
			e.preventDefault();
			cancelSpeculation();
			void this.home();
		} else this.hurry();
	}

	private hurry(): void {
		if (this.now && (this.now.returning || !this.now.gone)) this.now.way.hurry();
	}
}
