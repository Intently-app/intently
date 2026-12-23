/**
 * The dive's path: from the visitor's choice of an app until the hub hands over to the app's site, and
 * the same path backwards when they come back. The camera flies into the thing the hour is about (the
 * phone, the pond, the lantern…), it grows and comes to the middle, and the app's colour blooms out of
 * it. Timing comes from @intently/world (the app's site picks the flight up at the same zoom rate);
 * the planet knows where each hour's thing is (@intently/planet, Place.source).
 */
import { RETURN_MS, diveTiming, fillAt, hubLogZoom, hubProgress } from '@intently/world/timing';
import type { Tier } from '@intently/world/handoff';
import type { Flight } from '@intently/planet/hero';
import type { Rgb } from '@intently/day/lib/color';

/** Never quite at the thing itself. */
export const MAX_PUSH = 0.95;

/** `t` ms into the dive. */
export function diveAt(tier: Tier, color: Rgb, t: number): Flight {
	const d = diveTiming(tier);
	if (tier === 'bridge') return { push: 0, aim: 0, fill: fillAt(t, d), color };
	// The zoom is ln(scale) = hubLogZoom, so the app inherits the rate; it turns to the thing a little ahead of that.
	const push = Math.min(MAX_PUSH, 1 - Math.exp(-hubLogZoom(t, d)));
	return { push, aim: Math.min(1, Math.sqrt(hubProgress(t, d)) * 1.5), fill: fillAt(t, d), color };
}

/** The way back: the dive in reverse, from the full colour to the hub at rest, over RETURN_MS. */
export function returnAt(tier: Tier, color: Rgb, t: number): Flight {
	const x = Math.min(Math.max(t / RETURN_MS, 0), 1);
	return diveAt(tier, color, diveTiming(tier).navAt * (1 - x) ** 3);
}

export const diveLength = (tier: Tier) => diveTiming(tier).navAt;
