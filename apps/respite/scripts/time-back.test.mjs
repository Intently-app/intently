// The time-back card (src/lib/time-back.ts): a year's sums, the share links and the drawing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACK_YEAR, BACK_YEARS, backCardSvg, backOgPath, backPath, backSentence, CUTS, cutLabel, DEFAULT_CUT, isCut, timeBack } from "../src/lib/time-back.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const art = { fox: read("../src/assets/card/biscuit-read-chart.svg"), logo: read("../src/assets/card/respite-mark.svg") };

test("the sums: minutes a day over the whole year, in hours and 24-hour days", () => {
	const want = { 15: [91, 4], 30: [183, 8], 60: [365, 15], 90: [548, 23], 120: [730, 30] };
	for (const cut of CUTS) assert.deepEqual(timeBack(cut, 2027), { hours: want[cut][0], days: want[cut][1] }, String(cut));
});

test("a leap year has a day more", () => {
	assert.equal(timeBack(60, 2028).hours, 366);
	assert.equal(timeBack(60, 2100).hours, 365);
});

test("the offered year has share pages, and the default is one of the steps", () => {
	assert.ok(BACK_YEARS.includes(BACK_YEAR));
	assert.ok(isCut(DEFAULT_CUT));
	for (const n of [0, 45, Number.NaN]) assert.equal(isCut(n), false);
});

test("share links and previews: one per year and step", () => {
	assert.equal(backPath(60, 2027), "/screen-time-calculator/back/2027/60m/");
	assert.equal(backOgPath(90, 2027), "/images/report-card/back-2027-90m.png");
	assert.equal(backSentence(60, 2027), "1 hour less on my phone each day = 15 days back in 2027.");
});

test("the drawing: both sizes and themes say the days, the cut and the year", () => {
	for (const cut of CUTS)
		for (const format of ["og", "post"])
			for (const theme of ["light", "dark"]) {
				const svg = backCardSvg(cut, 2027, { format, theme, art });
				for (const s of [`>${timeBack(cut, 2027).days}<`, `${cutLabel(cut)} less a day`, "2027"]) assert.ok(svg.includes(s), `${s} in ${format} ${theme}`);
				assert.doesNotMatch(svg, /NaN|undefined/);
				// The build draws with the card fonts only: a character they lack becomes an empty box.
				for (const [, s] of svg.matchAll(/<text[^>]*>([^<]*)</g)) assert.match(s, /^[\x20-\x7e]+$/, s);
			}
});
