/**
 * Brings the place behind an app's page to life (HourLanding.astro). There is one place, and the page
 * has two windows on it: its first screen and its end. In between, the words stand on plain ground.
 *
 * The page is complete without this. It has a still picture in each window, taken from the same spots
 * the camera goes to here, and holding still in the same way as the page scrolls past.
 */
import { SCENES } from '@intently/day/scenes';
import type { Told } from '@intently/day/pieces/carry';
import type {} from '@intently/world/arrival';
import { canAnimate, deviceSignals } from '@intently/world/capability';
import type { ChapterId } from '@intently/world/handoff';
import { ahead } from '../ahead.ts';
import type { Feel, Hero } from '../hero.ts';
import { clamp, ease } from '../math.ts';
import type { View } from '../planet.ts';
import { isTall, shot } from '../shots.ts';
import { afterFirstPaint } from '../when.ts';
import { ANSWERS } from './answers.ts';

export function openSite(main: HTMLElement): void {
	const root = document.documentElement;
	const first = main.querySelector<HTMLElement>('[data-hour-hero]')!;
	const last = main.querySelector<HTMLElement>('[data-hour-end]');
	const picture = first.querySelector<HTMLElement>('.hold')!;
	const id = first.dataset.hourHero as ChapterId;
	const app = main.dataset.app as keyof Told;
	const hour = SCENES.findIndex((s) => s.id === id);
	/** The very line HourLanding.astro and Still.astro draw: no room for the card beside the place. */
	const narrow = matchMedia('(max-width: 1279.98px), (max-aspect-ratio: 27/20)');

	let hero: Hero | null = null;
	/** How far the visitor is from the first window (0) to the last one (1). */
	let end = 0;
	const answer = ANSWERS[app]?.((move) => hero?.play(move), () => end) as (Feel & { told(what: unknown): void }) | undefined;
	main.addEventListener(`piece:${app}`, (e) => answer?.told((e as CustomEvent).detail));

	let waved = false;
	let then = performance.now();
	const view = (): Partial<View> => {
		const now = performance.now();
		const canvas = main.querySelector('canvas')!;
		// The pictures are as tall as the smallest screen (a phone with its browser's bars showing).
		const tall = picture.offsetHeight;
		const wide = innerWidth;
		const [a, b] = [first.getBoundingClientRect(), last?.getBoundingClientRect()];
		const inFirst = Math.max(0, a.bottom);
		const inLast = b ? Math.max(0, innerHeight - b.top) : 0;
		const to = inLast > inFirst ? 1 : 0;
		// Never both at once on most screens; where they are, the camera walks over.
		end = inFirst && inLast ? end + (to - end) * ease(4, Math.min(0.1, (now - then) / 1000)) : to;
		then = now;
		if (inLast > innerHeight * 0.55 && !waved) {
			waved = true;
			hero?.play('wave');
		} else if (!inLast) waved = false;
		const room = tall / canvas.clientHeight;
		if (end > 0.001) return { room, from: narrow.matches && !isTall(wide / tall) ? 'bye' : 'site', to: 'bye', app: end };
		// On a phone the place moves up with the page, as far as the top of the card needs.
		const [from, up] = [shot(hour, 'site', wide / tall), shot(hour, 'card', wide / tall)];
		const lift = from.sy - up.sy;
		if (isTall(wide / tall)) return { room, from: 'site', to: 'card', app: clamp(-a.top / (lift * tall)) };
		return { room, from: narrow.matches ? 'bye' : 'site', to: 'site', app: 0 };
	};

	// An arrival from the hub waits a moment for the scene, to part onto it (@intently/ui AppLayout).
	const settled = () => {
		first.dataset.sceneReady = '';
		first.dispatchEvent(new Event('intently:scene'));
	};
	const alive = async () => {
		if (!canAnimate(deviceSignals())) return settled();
		// Only the flag: the arrival's own code is for those who flew here.
		const arriving = window.__intentlyArrival && !window.__intentlyArrival.done;
		await afterFirstPaint(arriving ? 'now' : scrollY > 0 && 'soon');
		ahead(hour);
		const { startHero } = await import('../hero.ts');
		hero = await startHero({
			id,
			host: main,
			windows: last ? [first, last] : [first],
			close: true,
			view,
			feel: answer,
			onLive: () => {
				root.classList.add('hero-live');
				settled();
			},
			onStop: () => {
				root.classList.remove('hero-live');
				settled();
			},
		});
	};
	alive().catch((e: unknown) => {
		console.warn('[world] the scene stays still:', e);
		settled();
	});
}
