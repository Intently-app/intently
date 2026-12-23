/**
 * From an hour into the app's own site. While the scene is on screen the camera goes on, into the
 * thing the app came out of, and the arrival colour blooms from it; anywhere else on the page the
 * colour blooms from where the visitor clicked. The app's site finishes the flight either way (the
 * hand-over is the same as the home page's dive). Plain links everywhere else, and with reduced
 * motion, Save-Data or no WebGL2.
 */
import { app as appOf } from '@intently/registry';
import type { Hero } from '@intently/planet/hero';
import { hexToRgb } from '@intently/day/lib/color';
import { browserDiveEnabled } from '@intently/world/flags';
import { diveTarget } from '@intently/world/links';
import { encodeHandoff, type ChapterId, type Tier } from '@intently/world/handoff';
import { browserOrigin } from '@intently/world/hosts';
import { detectTier } from '@intently/world/capability';
import { arrivalColor } from '@intently/world/arrival-color';
import { speculate } from '@intently/world/speculate';
import { rememberDive } from '@intently/world/reverse';
import { diveAt, diveLength } from './dive.ts';

const BLOOM_MS = 320;

export function attachBridge(ch: ChapterId, scene: () => Hero | null = () => null): void {
	if (!browserDiveEnabled()) return;
	const target = (a: HTMLAnchorElement, e?: MouseEvent) => {
		const click = e ?? { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
		const id = diveTarget(click, a);
		const tier = detectTier();
		return id && tier !== 'instant' ? { id, tier, url: (t: Tier) => `${browserOrigin(id)}/${encodeHandoff({ app: id, ch, tier: t })}` } : null;
	};
	// The way out can end up here again: Back restores the page as it was left (the bfcache), and an app's
	// site may never come (offline, or Stop). Then the scene and its words come back.
	let undo: (() => void) | null = null;
	const back = () => {
		undo?.();
		undo = null;
	};
	addEventListener('pageshow', (e) => e.persisted && back());
	const go = (url: string) => {
		location.assign(url);
		const mine = undo;
		setTimeout(() => {
			if (undo === mine && document.visibilityState === 'visible') back();
		}, 6000);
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
		// Already on the way.
		if (undo) return;
		history.replaceState(rememberDive(history.state, { app: t.id, ch, y: scrollY, u: 0 }), '');
		const color = arrivalColor(appOf(t.id));
		const hero = scene();
		if (hero && t.tier !== 'bridge') {
			const root = document.documentElement;
			root.classList.add('leaving');
			undo = () => {
				root.classList.remove('leaving');
				hero.land();
			};
			// On from where the camera is, into the thing the app came out of.
			void hero.flyInto(diveLength(t.tier), (ms) => diveAt(t.tier, hexToRgb(color), ms)).then(() => go(t.url(t.tier)));
			return;
		}
		const veil = document.createElement('div');
		veil.setAttribute('aria-hidden', 'true');
		const x = e.clientX || innerWidth / 2;
		const y = e.clientY || innerHeight / 2;
		Object.assign(veil.style, {
			position: 'fixed', inset: '0', zIndex: '2147483000', pointerEvents: 'none', background: color,
			clipPath: `circle(0px at ${x}px ${y}px)`, transition: `clip-path ${BLOOM_MS}ms cubic-bezier(.5,0,.75,0)`,
		});
		document.body.append(veil);
		requestAnimationFrame(() => requestAnimationFrame(() => { veil.style.clipPath = `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`; }));
		undo = () => veil.remove();
		setTimeout(() => go(t.url(t.tier)), BLOOM_MS);
	});
}
