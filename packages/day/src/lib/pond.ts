/**
 * The pond in the afternoon as a tally: how full it is for an amount set aside, and what has come to
 * live in it by then. The planet draws it (packages/planet places/wealth.ts); the page says it in words.
 */

/** When each arrival comes, as a share of a full pond. */
export const ARRIVES = { reeds: 0.15, lilies: 0.3, jetty: 0.42, boat: 0.55, blooms: 0.72 } as const;

/** What has arrived in a pond this full: 0 a puddle, then reeds, lily pads, a jetty, a paper boat, 5 the lilies flower. */
export const pondStage = (fill: number) =>
	fill >= ARRIVES.blooms ? 5 : fill >= ARRIVES.boat ? 4 : fill >= ARRIVES.jetty ? 3 : fill >= ARRIVES.lilies ? 2 : fill >= ARRIVES.reeds ? 1 : 0;

/** 0 for a few hundred set aside (a puddle) … 1 for half a million (a wide pool). */
export const pondFill = (total: number) => Math.min(1, Math.max(0, (Math.log10(Math.max(total, 1)) - 2) / 3.8));
