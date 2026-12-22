// Respite is on iPhone, Android, Chrome and Firefox (docs/content-guide.md, "Product facts"). These checks catch posts
// that describe Respite with an older platform list, such as "Android, Chrome", "iPhone, Android, Chrome" or
// "iOS isn't here yet".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const dir = new URL("../src/content/blog/", import.meta.url);
const posts = readdirSync(dir)
	.filter((f) => f.endsWith(".md"))
	.map((f) => ({ file: f, lines: readFileSync(new URL(f, dir), "utf8").split("\n") }));

const hasAll = (s) => /iphone|\bios\b/i.test(s) && /android/i.test(s) && /chrome/i.test(s) && /firefox/i.test(s);
const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

/** Platform text that describes Respite: lines under a Respite heading, and table cells in Respite's row or column. */
export function respitePlatforms(lines) {
	const found = [];
	let header = null; // cells of the current table's header row
	lines.forEach((line, i) => {
		const at = i + 1;
		if (/^#+ .*\bRespite\b/.test(line)) {
			for (let j = i + 1; j <= i + 4 && j < lines.length; j++) {
				if (/^\**Platforms?\**:?\**\s*:?/.test(lines[j]) && /platform/i.test(lines[j])) found.push({ at: j + 1, text: lines[j] });
			}
		}
		if (!line.trim().startsWith("|")) {
			header = null;
			return;
		}
		const row = cells(line);
		if (!header) {
			header = row;
			return;
		}
		if (row.every((c) => /^:?-+:?$/.test(c))) return;
		// A row about Respite: its cells that name a platform.
		if (/^\**Respite\**$/.test(row[0])) {
			for (const c of row.slice(1)) if (/\b(android|chrome)\b/i.test(c) && !/apps\b/i.test(c)) found.push({ at, text: c });
		}
		// A "Platforms" row in a table with a Respite column.
		const col = header.findIndex((h) => /^\**Respite\**$/.test(h));
		if (col > 0 && /^\**Platforms?\**$/i.test(row[0]) && row[col]) found.push({ at, text: row[col] });
	});
	return found;
}

test("every Respite platform list names iPhone, Android, Chrome and Firefox", () => {
	const bad = [];
	for (const { file, lines } of posts) {
		for (const { at, text } of respitePlatforms(lines)) if (!hasAll(text)) bad.push(`${file}:${at}: ${text.trim()}`);
	}
	assert.deepEqual(bad, []);
});

/**
 * Sentences (or table rows) about Respite that name Chrome, or Android next to iPhone, but not Firefox. A sentence is about Respite when
 * it says so, or when it describes a phone-and-browser app under no other app's heading and names no other app.
 */
const OTHERS = /freedom|forest|flowbuddy|one sec|screenzen|opal|clearspace|refocus|brick|stayfocusd|leechblock|blocksite|cold turkey|stayfree|actiondash|unhook|news feed|lockin|socratic|rescuetime/i;
const RESPITE_LIST = /\b(iPhone, Android|Android, iPhone|iPhone and Android|Android and iPhone),?( and| or)? Chrome\b/;
export function withoutFirefox(lines) {
	const found = [];
	let heading = "";
	lines.forEach((line, i) => {
		if (/^#+ /.test(line)) heading = line;
		if (/^(tags|heroImage):/.test(line)) return;
		for (const s of line.replace(/\]\([^)]*\)/g, "]").split(/(?<=[.!?])\s+/)) {
			// The list itself, in any order: posts write it this way only for Respite ("iOS, Android, Chrome" is other apps).
			if (RESPITE_LIST.test(s) && !/firefox/i.test(s)) {
				found.push({ at: i + 1, text: s.trim() });
				continue;
			}
			// Next to another app: only what follows "Respite", up to that app's name.
			if (OTHERS.test(s)) {
				const parts = s.split(/\brespite\b/i).slice(1).map((part) => part.split(OTHERS)[0]);
				if (parts.some((part) => /\bchrome\b/i.test(part) && !/firefox/i.test(part))) found.push({ at: i + 1, text: s.trim() });
				continue;
			}
			if (!/\bchrome\b/i.test(s) || /firefox/i.test(s)) continue;
			const respite = /\brespite\b/i.test(s);
			const phones = /\b(android|iphone|ios)\b/i.test(s) && !OTHERS.test(heading);
			if (respite || phones) found.push({ at: i + 1, text: s.trim() });
		}
	});
	return found;
}

test("no sentence about Respite names Chrome without Firefox", () => {
	const bad = [];
	for (const { file, lines } of posts) {
		if (file === "best-chrome-extensions-focus.md") continue; // a list of Chrome extensions, on purpose
		for (const { at, text } of withoutFirefox(lines)) bad.push(`${file}:${at}: ${text}`);
	}
	assert.deepEqual(bad, []);
});

test("the sentence check catches prose, bullets, answers and linked rows, and leaves other apps alone", () => {
	const caught = [
		"Respite is free on iPhone, Android and Chrome.",
		"- Free on iPhone, Android and Chrome; no account needed",
		"answer: 'Pick Respite for a free pause on iPhone, Android and Chrome.'",
		"| [Respite](/download/) | Free | iPhone, Android, Chrome |",
		"On Android and Chrome the pause rotates questions.",
		"description: 'Free screen time apps for iPhone, Android and Chrome'",
		"Respite is a free digital wellbeing app for iPhone, Android, Chrome.",
		"The best are Forest (a timer), Respite (free, on iPhone, Android and Chrome) and ScreenZen.",
	];
	for (const s of caught) assert.equal(withoutFirefox([s]).length, 1, s);
	for (const s of ["Freedom covers iOS, Android and Chrome.", "Respite is on iPhone, Android, Chrome and Firefox."]) assert.equal(withoutFirefox([s]).length, 0, s);
	assert.equal(withoutFirefox(["### Cold Turkey", "It is free on iPhone, Android and Chrome."]).length, 1);
	assert.equal(withoutFirefox(["### Forest", "Free | iOS, Android, Chrome"]).length, 0);
});

test("no post says Respite's iPhone app is missing or coming", () => {
	const stale = /(ios|iphone)( support| app| version)? (isn.t|is not) (here|available|out)( yet)?|coming (soon )?to (ios|iphone)|(ios|iphone)( support| app| version)? (is )?coming soon|no (ios|iphone) (app|version) yet/i;
	const bad = [];
	for (const { file, lines } of posts) {
		lines.forEach((line, i) => {
			if (/respite/i.test(line) && stale.test(line)) bad.push(`${file}:${i + 1}`);
		});
	}
	assert.deepEqual(bad, []);
});

test("the checks catch the old wording", () => {
	const old = ["### Respite — The Full Toolkit", "", "**Platform**: Android, Chrome | **Price**: Free"];
	assert.equal(respitePlatforms(old).length, 1);
	assert.equal(hasAll(respitePlatforms(old)[0].text), false);
	const table = ["| | Respite | ClearSpace |", "|---|---|---|", "| Platforms | Android, Chrome | iPhone |"];
	assert.equal(hasAll(respitePlatforms(table)[0].text), false);
	const row = ["| App | Price | Platforms |", "|---|---|---|", "| **Respite** | Free | Android, Chrome |"];
	assert.equal(hasAll(respitePlatforms(row)[0].text), false);
	const noFirefox = ["| | Respite | One Sec |", "|---|---|---|", "| Platforms | iPhone, Android, Chrome | iPhone, Android |"];
	assert.equal(hasAll(respitePlatforms(noFirefox)[0].text), false);
	const now = ["| | Respite | One Sec |", "|---|---|---|", "| Platforms | iPhone, Android, Chrome, Firefox | iPhone, Android |"];
	assert.equal(hasAll(respitePlatforms(now)[0].text), true);
});
