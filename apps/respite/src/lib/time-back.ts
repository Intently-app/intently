// "Time back in 2027": a little less phone each day, added up over one calendar year, as a picture to share.
// Pure (no DOM), like report-card.ts, whose card pieces it reuses: drawn on /screen-time-calculator/, on the
// static share pages /screen-time-calculator/back/2027/60m/, and as their previews at build time
// (scripts/render-report-cards.mjs). Nothing is drawn on the Worker. Tested by scripts/time-back.test.mjs.
import { esc, FONT, PALETTE, place, shadow, SITE, SIZES, type CardOptions } from './report-card.ts';

/** Years with share pages. For a new year, add it at the end: the page offers the last one, and old links keep working. */
export const BACK_YEARS = [2027];
export const BACK_YEAR = BACK_YEARS[BACK_YEARS.length - 1];

/** Minutes less per day (one share page and one preview each). */
export const CUTS = [15, 30, 60, 90, 120] as const;
export type Cut = (typeof CUTS)[number];
export const DEFAULT_CUT: Cut = 60;

// Plain letters and digits only: the card fonts (public/fonts/card/) have no ½.
const CUT_LABEL: Record<Cut, string> = { 15: '15 minutes', 30: '30 minutes', 60: '1 hour', 90: '90 minutes', 120: '2 hours' };
export const cutLabel = (cut: Cut) => CUT_LABEL[cut];

export const isCut = (n: number): n is Cut => (CUTS as readonly number[]).includes(n);

const daysInYear = (year: number) => ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365);

/** Minutes a day over the whole year: hours, and whole days of 24 hours (both rounded). */
export function timeBack(cut: Cut, year: number) {
	const hours = (cut / 60) * daysInYear(year);
	return { hours: Math.round(hours), days: Math.round(hours / 24) };
}

const BACK_BASE = '/screen-time-calculator/back/';
export const backPath = (cut: Cut, year: number) => `${BACK_BASE}${year}/${cut}m/`;
export const backOgPath = (cut: Cut, year: number) => `/images/report-card/back-${year}-${cut}m.png`;

/** One sentence that says what the card shows (alt text, aria-label, share text). */
export const backSentence = (cut: Cut, year: number) =>
	`${cutLabel(cut)} less on my phone each day = ${timeBack(cut, year).days} days back in ${year}.`;

/** The card as a standalone SVG document. */
export function backCardSvg(cut: Cut, year: number, opts: Omit<CardOptions, 'hoursOnly'>): string {
	const c = PALETTE[opts.theme];
	const p = opts.idPrefix ?? 'tb-';
	const { w, h } = SIZES[opts.format];
	const { days, hours } = timeBack(cut, year);
	const text = (x: number, y: number, size: number, fill: string, s: string, weight = 800) =>
		`<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(s)}</text>`;
	const less = `${cutLabel(cut)} less a day`;
	const total = `${hours} hours over the year`;
	const paper = (pad: number, rx: number) =>
		shadow(pad, pad, w - 2 * pad, h - 2 * pad, rx, c.shadow) +
		`<rect x="${pad}" y="${pad}" width="${w - 2 * pad}" height="${h - 2 * pad}" rx="${rx}" fill="${c.paper}"/>`;

	const body =
		opts.format === 'post'
			? [
					paper(48, 64),
					`<circle cx="540" cy="300" r="172" fill="${c.tealSoft}"/>`,
					place(opts.art.fox, `${p}fox-`, 390, 142, 300),
					text(540, 566, 56, c.ink, `My ${year}, with time back`),
					text(540, 790, 230, c.teal, String(days)),
					text(540, 872, 60, c.tealInk, 'days back'),
					`<rect x="172" y="936" width="736" height="156" rx="44" fill="${c.tealSoft}"/>`,
					text(540, 1006, 44, c.tealInk, less),
					text(540, 1058, 32, c.tealInk, total, 700),
					place(opts.art.logo, `${p}logo-`, 512, 1136, 56),
					text(540, 1238, 34, c.soft, SITE),
				]
			: [
					paper(28, 48),
					`<circle cx="290" cy="270" r="182" fill="${c.tealSoft}"/>`,
					place(opts.art.fox, `${p}fox-`, 130, 104, 320),
					place(opts.art.logo, `${p}logo-`, 270, 478, 40),
					text(290, 560, 26, c.soft, SITE),
					text(836, 124, 42, c.ink, `My ${year}, with time back`),
					text(836, 316, 190, c.teal, String(days)),
					text(836, 380, 46, c.tealInk, 'days back'),
					`<rect x="556" y="424" width="560" height="124" rx="36" fill="${c.tealSoft}"/>`,
					text(836, 480, 36, c.tealInk, less),
					text(836, 522, 26, c.tealInk, total, 700),
				];
	const style = opts.fontCss ? `<style>${opts.fontCss}</style>` : '';
	return (
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${FONT}>` +
		`${style}<rect width="${w}" height="${h}" fill="${c.ground}"/>${body.join('')}</svg>`
	);
}
