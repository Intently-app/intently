/**
 * Where the camera stands at each hour: on the path (the home page), at the act and at the app (the
 * hour's page); and on the site of the app that lives there, on its first screen, beside its card on a
 * phone, and at the end of the page. Nothing is imported here: the page templates read it too, to line
 * up the still pictures with the live view that takes over from them.
 */

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (a: number, b: number, x: number) => clamp((x - a) / (b - a));

export interface Shot {
	/** How much of the world is in the picture, top to bottom, at the creature (which is about 3 tall). */
	h: number;
	/** What it looks at, from the creature's feet: along the path, and up. */
	x: number;
	y: number;
	/** Where on screen that is, 0 … 1 across and down. */
	sx: number;
	sy: number;
	/** How far it looks down, in radians. */
	tilt: number;
}
export type Beat = 'home' | 'act' | 'app' | 'site' | 'card' | 'bye';
type Own = Partial<Record<Beat, Partial<Shot>>>;

const WIDE: Record<Beat, Shot> = {
	home: { h: 12.6, x: 0, y: 1, sx: 0.62, sy: 0.64, tilt: 0.2 },
	act: { h: 10.6, x: 1.6, y: 1.8, sx: 0.71, sy: 0.62, tilt: 0.17 },
	/** The creature stands between the words and the app's piece. */
	app: { h: 10.4, x: 0, y: 1.5, sx: 0.505, sy: 0.72, tilt: 0.15 },
	/** The place has the middle, between the words and the card. */
	site: { h: 11.4, x: 1.05, y: 1.5, sx: 0.51, sy: 0.7, tilt: 0.17 },
	card: { h: 11.4, x: 1.05, y: 1.5, sx: 0.51, sy: 0.7, tilt: 0.17 },
	bye: { h: 9.6, x: 0.8, y: 1.6, sx: 0.66, sy: 0.68, tilt: 0.15 },
};
const TALL: Record<Beat, Shot> = {
	home: { h: 19.6, x: 0.35, y: 1, sx: 0.5, sy: 0.86, tilt: 0.2 },
	act: { h: 17, x: 0.6, y: 1, sx: 0.5, sy: 0.82, tilt: 0.17 },
	app: { h: 15, x: -1.2, y: 1, sx: 0.5, sy: 0.9, tilt: 0.15 },
	site: { h: 17, x: 0.9, y: 1, sx: 0.5, sy: 0.85, tilt: 0.17 },
	/** The card has the lower half; the place moves up with the page and stands over it. */
	card: { h: 17, x: 0.9, y: 1, sx: 0.5, sy: 0.36, tilt: 0.17 },
	bye: { h: 14, x: 0.7, y: 1, sx: 0.5, sy: 0.8, tilt: 0.15 },
};
/** By hour, 0 … 7: camp, time, attention, health, wealth, relationships, self, faith. */
const OWN: { wide: Own; tall: Own }[] = [
	{ wide: { home: { h: 12.2 } }, tall: {} },
	{ wide: { act: { y: 2.3, h: 11.6 } }, tall: {} },
	{ wide: { home: { h: 13 }, act: { y: 2.4, h: 12.2 }, app: { h: 10.6 } }, tall: {} },
	{ wide: { act: { x: 1.7, y: 2.6, h: 11.8 }, app: { x: 0.1, y: 3.2, h: 11, sy: 0.62 } }, tall: { home: { x: 1.5 }, act: { x: 1.5 }, app: { x: 0.8, y: 2 } } },
	{ wide: { home: { h: 13, tilt: 0.25 }, act: { x: 2, y: 1.8, h: 11.4, tilt: 0.25 }, app: { sy: 0.68, tilt: 0.22 } }, tall: { home: { x: 0.8 }, act: { x: 1 } } },
	{ wide: { home: { tilt: 0.24 }, act: { x: 1.9, y: 1.9, h: 11.2, tilt: 0.24 }, app: { h: 10.6 } }, tall: {} },
	{ wide: { act: { x: 1.7, y: 2.2, h: 10.8 } }, tall: {} },
	{ wide: { home: { h: 11.8 }, act: { x: 1.9, y: 1.5, h: 9.8 }, app: { h: 9.8 } }, tall: {} },
];

/** On a wide screen the words have the left side; on a tall one they have the top. */
export const isTall = (aspect: number) => aspect < 0.9;

/**
 * 0 … 1 for a phone with its browser's bars showing (about 390 × 664): the words fill most of it, so
 * everything stands lower and further away.
 */
const short = (aspect: number) => ramp(0.47, 0.5, aspect) * (1 - ramp(0.6, 0.7, aspect));

export function shot(hour: number, beat: Beat, aspect: number): Shot {
	const own = OWN[((hour % 8) + 8) % 8];
	if (!isTall(aspect)) {
		const s = { ...WIDE[beat], ...own.wide[beat] };
		// Between a phone and a laptop there is less room beside the words: step back a little.
		const narrow = clamp((1.5 - aspect) / 0.6);
		return { ...s, h: s.h * (1 + 0.28 * narrow), sx: mix(s.sx, Math.min(0.66, s.sx + 0.02), narrow) };
	}
	const s = { ...TALL[beat], ...own.tall[beat] };
	// The width is what is scarce on a phone: always the same share of the place across it.
	return { ...s, h: s.h * mix(clamp(0.462 / aspect, 0.72, 1.06), 1.18, short(aspect)), sy: s.sy + 0.06 * short(aspect) * (beat === 'app' ? 0 : 1) };
}

export function between(a: Shot, b: Shot, t: number): Shot {
	const m = (k: keyof Shot) => mix(a[k], b[k], t);
	return { h: a.h * (b.h / a.h) ** t, x: m('x'), y: m('y'), sx: m('sx'), sy: m('sy'), tilt: m('tilt') };
}

/** The shape of the still pictures (scripts/stills.mjs), width over height. */
export const STILL = { wide: 16 / 9, tall: 390 / 844, short: 390 / 664 };
export type Shape = keyof typeof STILL;

/** Which picture a window gets; the same lines are drawn in Still.astro. */
export const stillFor = (aspect: number): Shape => (!isTall(aspect) ? 'wide' : aspect >= 0.485 && aspect <= 0.65 ? 'short' : 'tall');

/** `object-position` for a still, so that whatever is cropped, the place stays where the live view has it. */
export function stillAt(hour: number, beat: Beat): Record<Shape, string> {
	const at = (s: Shot) => `${+(s.sx * 100).toFixed(1)}% ${+(s.sy * 100).toFixed(1)}%`;
	return { wide: at(shot(hour, beat, STILL.wide)), tall: at(shot(hour, beat, STILL.tall)), short: at(shot(hour, beat, STILL.short)) };
}

/** Where the logo stands on screen when the planet is its dot: its middle, and its height as a share of the screen's. */
export interface LogoAt {
	x: number;
	y: number;
	h: number;
}
export const logoAt = (aspect: number): LogoAt => (isTall(aspect) ? { x: 0.5, y: mix(0.745, 0.84, short(aspect)), h: mix(0.33 * clamp(aspect / 0.462, 0.9, 1.5), 0.26, short(aspect)) } : { x: 0.72, y: 0.52, h: 0.62 * clamp(aspect / 1.5, 0.6, 1) });
