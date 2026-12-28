/**
 * Runs an hour page: the live scene, the pinned stage over it, the act and the app's piece.
 *
 * The page works without any of this. The act, the app and its links are plain HTML in reading order;
 * here they share one screen, the camera walks from one to the other, and the app's piece comes out
 * of the thing in the scene it belongs to (the phone in the figure's hand, the pond, the lantern).
 */
import { SCENES } from '@intently/day/scenes';
import { ahead } from '@intently/planet/ahead';
import type { Feel, Hero } from '@intently/planet/hero';
import { canAnimate, deviceSignals } from '@intently/world/capability';
import type { ChapterId } from '@intently/world/handoff';
import { attachBridge } from './bridge.ts';
import { beats } from './stage-timing.ts';
import { loaded, placed } from './scroll.ts';
import { Stage } from './stage.ts';
import { afterFirstPaint } from '@intently/planet/when';

const canRun = () => canAnimate(deviceSignals());

export interface HourTools {
	/** The act is done: bring in the app (after `wait` ms, so the visitor sees what they did). */
	done(wait?: number): void;
	/** How far the scene has turned into the app, 0 … 1. */
	turn(): number;
}

export function openHour(id: ChapterId, mount: (tools: HourTools) => Feel): void {
	const root = document.documentElement;
	const section = document.querySelector<HTMLElement>('[data-stage-section]')!;
	const view = section.querySelector<HTMLElement>('.view')!;
	const act = section.querySelector<HTMLElement>('[data-beat="act"]')!;
	const app = section.querySelector<HTMLElement>('[data-beat="app"]')!;
	const words = app.querySelector<HTMLElement>('.app-words')!;
	const thing = app.querySelector<HTMLElement>('.thing')!;
	const stage = new Stage(section, view);

	// Room for everything on one screen? On a very short window the two parts follow each other instead.
	const fits = () => {
		// Where the app's parts end up, not where they are on the way there (`place`).
		const parts = [words, thing].map((el) => [el, el.style.transform] as const);
		for (const [el] of parts) el.style.transform = 'none';
		const h = view.clientHeight + 1;
		const ok = act.scrollHeight <= h && app.scrollHeight <= h;
		for (const [el, transform] of parts) el.style.transform = transform;
		return ok;
	};
	const clear = () => {
		for (const el of [act, words, thing]) el.removeAttribute('style');
	};
	/** From sharing one screen to following each other: what is being read, on the stage or after it, stays where it is. */
	const unpin = () => {
		const { top, bottom } = section.getBoundingClientRect();
		const read = bottom < innerHeight / 2 ? section.nextElementSibling! : stage.target > 0.5 ? words : act;
		const was = read.getBoundingClientRect().top;
		root.classList.remove('staged');
		clear();
		if (top >= 0) return;
		placed();
		scrollBy({ top: read.getBoundingClientRect().top - was, behavior: 'instant' });
	};
	// A phone's address bar coming and going is a resize too, but not of the screen the stage is made for (svh).
	const room = () => `${innerWidth} ${getComputedStyle(act).minHeight}`;
	/** `reading`: the window is what it was. Room that turns up late doesn't take the page from under a reader; at its top the two look the same. */
	const settle = (reading = false) => {
		root.classList.remove('stage-pending');
		if (!canRun()) return;
		const was = root.classList.contains('staged');
		if (reading && !was && section.getBoundingClientRect().top < 0) return;
		root.classList.add('staged');
		const ok = !root.classList.contains('stage-off') && history.state?.flow !== room() && fits();
		if (was && !ok) unpin();
		else root.classList.toggle('staged', ok);
		if (!was && ok) clear();
	};
	/**
	 * The page's entry in the history notes a window that was too small, or a device the scene isn't for, as
	 * `flow`. A reload, or a Back that loads the page again, then starts in the layout the scroll belongs to
	 * (Chapter.astro), and stays in it; a device that can run the scene by then (`still`: it couldn't) gets its
	 * stage. A scene that failed is not noted: it may well work the next time.
	 */
	let noting = false;
	const note = () => {
		if (!noting || (canRun() && root.classList.contains('stage-off'))) return;
		const { flow, ...rest } = history.state ?? {};
		const now = root.classList.contains('staged') ? undefined : canRun() ? room() : `${room()} still`;
		if (now !== flow) history.replaceState(now ? { ...rest, flow: now } : rest, '');
	};
	settle();
	void loaded.then(() => {
		noting = true;
		note();
	});
	let had = room();
	addEventListener('resize', () => {
		const now = room();
		settle(now === had);
		had = now;
		note();
	});
	// A link to a place on this page makes an entry of its own.
	addEventListener('popstate', note);
	document.fonts?.ready.then(() => settle(true));

	let doneTimer = 0;
	const feel = mount({
		done: (wait = 900) => {
			clearTimeout(doneTimer);
			doneTimer = window.setTimeout(() => stage.go('app'), stage.pinned ? wait : 0);
		},
		turn: () => stage.turn,
	});
	// For whoever came for the app: straight to it, past the act.
	section.querySelector('[data-skip]')?.addEventListener('click', (e) => {
		if (!stage.pinned) return;
		e.preventDefault();
		stage.go('app', 1200);
		app.querySelector<HTMLElement>('.doors a')?.focus({ preventScroll: true });
	});
	// An address that ends in the app's name opens there, too. Loaded again, it is where the reader left it.
	const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
	if (location.hash === `#${app.id}` && (nav?.type ?? 'navigate') === 'navigate') requestAnimationFrame(() => stage.go('app', 0));

	let last = performance.now();
	let drawn = -1;
	const place = (source: [number, number]) => {
		const q = stage.turn;
		view.dataset.at = q > 0.5 ? 'app' : 'act';
		view.style.setProperty('--turn', q.toFixed(3));
		if (q === drawn && (q === 0 || q === 1)) return;
		drawn = q;
		const b = beats(q);
		act.style.opacity = b.act.toFixed(3);
		act.style.transform = q > 0 ? `translateY(${(-18 * (1 - b.act)).toFixed(1)}px)` : '';
		words.style.opacity = b.words.toFixed(3);
		words.style.transform = b.words < 1 ? `translateY(${(22 * (1 - b.words)).toFixed(1)}px)` : '';
		if (b.thing >= 1) {
			thing.style.transform = '';
			thing.style.opacity = '1';
			return;
		}
		// The piece grows out of its source: from a speck there to its own place and size.
		const box = thing.getBoundingClientRect();
		const m = new DOMMatrixReadOnly(getComputedStyle(thing).transform);
		const at = view.getBoundingClientRect();
		const cx = box.left + box.width / 2 - at.left - m.m41;
		const cy = box.top + box.height / 2 - at.top - m.m42;
		const e = b.thing;
		const k = 0.04 + 0.96 * e;
		thing.style.opacity = Math.min(1, b.thing * 5).toFixed(3);
		thing.style.transform = `translate(${((source[0] - cx) * (1 - e)).toFixed(1)}px, ${((source[1] - cy) * (1 - e)).toFixed(1)}px) scale(${k.toFixed(4)})`;
	};

	const still = () => {
		root.classList.add('stage-off');
		root.classList.remove('hero-live', 'into');
		if (root.classList.contains('staged')) unpin();
	};
	/** The page is readable, and looks finished, before any of this is fetched. */
	const alive = async (): Promise<Hero | null> => {
		if (!canRun()) {
			still();
			return null;
		}
		// Stepped inside, or back from the app: the scene is carrying on from what is on screen.
		await afterFirstPaint((!!window.__intentlyInto || root.classList.contains('flying-home')) && 'now');
		ahead(SCENES.findIndex((s) => s.id === id));
		const { startHero } = await import('@intently/planet/hero');
		return startHero({
			id,
			host: view,
			feel,
			time: window.__intentlyInto?.time,
			progress: () => {
				if (!stage.pinned) return 0;
				const now = performance.now();
				stage.step(Math.min(0.1, (now - last) / 1000));
				last = now;
				return stage.turn;
			},
			busy: () => stage.moving,
			onFrame: ({ source }) => {
				if (stage.pinned) place(source);
			},
			onLive: () => {
				root.classList.add('hero-live');
				// Lines that only make sense with the scene have just appeared: does it all still fit?
				settle(true);
				note();
				// The picture carried over from the home page steps aside for the scene it was taken from.
				requestAnimationFrame(() => root.classList.remove('into'));
			},
			onStop: () => {
				still();
				trip?.stopped();
			},
		});
	};
	// Until the scene is there (or if it never comes) the stage still turns with the scroll.
	const waiting = () => {
		if (root.classList.contains('hero-live') || root.classList.contains('stage-off')) return;
		if (stage.pinned) {
			const now = performance.now();
			stage.step(Math.min(0.1, (now - last) / 1000));
			last = now;
			const box = view.getBoundingClientRect();
			place([box.width * 0.7, box.height * 0.6]);
		}
		requestAnimationFrame(waiting);
	};
	requestAnimationFrame(waiting);
	let hero: Hero | null = null;
	void alive()
		.catch((e: unknown) => {
			console.warn('[world] the scene stays still:', e);
			still();
			return null;
		})
		.then((h) => (hero = h));
	// The flights into the app and back only make sense in the scene while it can be seen.
	const coming = () => {
		if (!stage.pinned || root.classList.contains('stage-off')) return false;
		const { top, bottom } = view.getBoundingClientRect();
		return top < innerHeight / 2 && bottom > innerHeight / 2;
	};
	const trip = attachBridge(id, {
		coming,
		hero: () => (coming() && root.classList.contains('hero-live') && stage.turn > 0.5 ? hero : null),
		face: (el) => stage.face(el),
	});
}
