/**
 * From an hour into the app's own site. While the scene is on screen the camera goes on, into the
 * thing the app came out of, and the arrival colour blooms from it; anywhere else on the page the
 * colour blooms from where the visitor clicked (leave.ts has both, and the way back). The app's site
 * finishes the flight either way (the hand-over is the same as the home page's dive). Plain links
 * everywhere else, and with reduced motion, Save-Data or no WebGL2.
 */
import { app as appOf } from '@intently/registry';
import type { Hero } from '@intently/planet/hero';
import { browserDiveEnabled } from '@intently/world/flags';
import { diveTarget } from '@intently/world/links';
import { encodeHandoff, type ChapterId, type Tier } from '@intently/world/handoff';
import { browserOrigin } from '@intently/world/hosts';
import { detectTier } from '@intently/world/capability';
import { speculate } from '@intently/world/speculate';
import { forgetDive, readReturn, rememberDive } from '@intently/world/reverse';
import { bloom, flight, Trip } from './leave.ts';
import { placed } from './scroll.ts';

/** The link again, on a page that was loaded anew: the same one of the app's links (the stage's, or the footer's). */
const selectorOf = (a: HTMLAnchorElement) =>
	`${a.closest('.doors') ? '.doors ' : a.closest('footer') ? 'footer ' : ''}a[href="${a.getAttribute('href')}"]`;

/** The app's door, for whoever came by the app's own link back: they didn't leave by any here. */
const doorOf = (app: string) => `.doors a[href^="https://${appOf(app).host}"]`;

declare global {
	interface Window {
		/** The #from=<app>.<chapter> this page was opened with (layouts/Base.astro takes it out of the address). */
		__intentlyFrom?: string;
		/** The visitor already did something here while the scripts were on their way (layouts/Chapter.astro). */
		__intentlyMoved?: boolean;
	}
}

/** The hour's scene, as far as a flight is concerned (hour.ts). */
export interface Scene {
	/** On screen, or about to be. */
	coming(): boolean;
	/** The scene itself, once it is on screen and turned to the app. */
	hero(): Hero | null;
	/** Turns the stage to a control on it, at once. False if there was nothing to do. */
	face(el: Element): boolean;
}

/** The trips from this hour, for whoever runs its scene; null where there are none. */
export function attachBridge(ch: ChapterId, scene: Scene): Trip | null {
	const root = document.documentElement;
	const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
	const back = readReturn(history.state, nav?.type ?? 'navigate', false, window.__intentlyFrom ?? '');
	if (back) history.replaceState(forgetDive(history.state), '');
	if (!browserDiveEnabled()) return null;
	const trip = new Trip((link) => scene.face(link));

	if (back?.ch === ch) {
		const link = document.querySelector<HTMLElement>(back.at?.focus ?? doorOf(back.app));
		const tier = detectTier();
		const flies = tier === 'full' || tier === 'lite';
		// By the app's own link the page opens at its top; by Back, the hour may be laid out differently until its
		// letters are here. The stage turns to the door under the colour, or (at the top) not at all.
		const covered = root.classList.contains('flying-home') && scene.coming() && !trip.moved;
		if (covered && link && scene.face(link)) placed();
		const arrive = () => {
			// While the app's colour covers the whole page, the flight can take over from it: its first frame is that colour.
			if (flies && root.classList.contains('flying-home') && scene.coming()) {
				const hero = scene.hero();
				if (!hero) return requestAnimationFrame(arrive);
				return void trip.arrive(flight(hero, back.app, tier, true), link);
			}
			// No flight, or too late for one: the colour fades by itself (tokens.css).
			root.classList.remove('flying-home');
			if (back.at || covered) void trip.focusBack(link);
		};
		arrive();
	}

	const target = (a: HTMLAnchorElement, e?: MouseEvent) => {
		const click = e ?? { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
		const id = diveTarget(click, a);
		const tier = detectTier();
		return id && tier !== 'instant' ? { id, tier, url: (t: Tier) => `${browserOrigin(id)}/${encodeHandoff({ app: id, ch, tier: t })}` } : null;
	};
	document.addEventListener('pointerover', (e) => {
		const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
		const t = a && target(a);
		if (t) speculate(t.url(t.tier));
	}, { passive: true });
	document.addEventListener('click', (e) => {
		const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
		const t = a && target(a, e);
		if (!t) return;
		e.preventDefault();
		if (trip.active) return;
		history.replaceState(rememberDive(history.state, { app: t.id, ch, y: scrollY, u: 0, focus: selectorOf(a) }), '');
		const hero = t.tier === 'bridge' ? null : scene.hero();
		// The keyboard has no place on the screen: the link has.
		const box = a.getBoundingClientRect();
		const [x, y] = e.detail ? [e.clientX, e.clientY] : [box.left + box.width / 2, box.top + box.height / 2];
		const way = hero ? flight(hero, t.id, t.tier) : bloom(t.id, x, y);
		void trip.leave(a, appOf(t.id).name, t.url(t.tier), way);
	});
	return trip;
}
