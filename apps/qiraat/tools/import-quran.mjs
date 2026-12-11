#!/usr/bin/env node
/**
 * Builds src/data/quran.json, the data behind /surah/, from the Qira'at app's own bundled assets, so
 * the site shows exactly what the app plays and reads:
 *
 *   node tools/import-quran.mjs <path to qiraat>/core/data/src/androidMain/assets/quran
 *
 * Per surah: names, meaning, Meccan or Medinan, ayah count, how long Mishary Alafasy's recitation
 * runs, and the opening ayahs (Arabic, Saheeh International English, word-by-word English). Commit the
 * output; the build does not read the app repo.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const OPENING = 7;

const src = process.argv[2];
if (!src) {
	console.error('usage: node tools/import-quran.mjs <qiraat>/core/data/src/androidMain/assets/quran');
	process.exit(1);
}
const read = (p) => JSON.parse(readFileSync(join(src, p), 'utf8'));
const pad = (n) => String(n).padStart(3, '0');

/** The transliteration people type: doubled vowels collapsed (Al-Faatiha → Al-Fatiha, Yaseen → Yasin). */
const simplify = (name) =>
	name
		.replace(/aa/gi, (m) => m[0])
		.replace(/ee/g, 'i')
		.replace(/oo/g, 'u')
		.replace(/ii/g, 'i')
		.replace(/uu/g, 'u');

const kebab = (s) =>
	s
		.toLowerCase()
		.replace(/['’`]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

const surahs = read('surahs.json');
const durations = read('audio/durations.json').verses.ar; // Alafasy, ms per ayah, in mushaf order

let g = 0;
const out = surahs.map((s) => {
	const text = read(`text/${pad(s.number)}.json`);
	const words = new Map(read(`words/en/${pad(s.number)}.json`));
	let ms = 0;
	for (let i = 0; i < s.ayahCount; i++) ms += durations[g + i];
	g += s.ayahCount;
	const simple = simplify(s.nameEnglish);
	return {
		number: s.number,
		slug: `${s.number}-${kebab(simple)}`,
		name: s.nameEnglish,
		simpleName: simple,
		arabic: s.nameArabic,
		meaning: s.meaningEnglish,
		ayahs: s.ayahCount,
		revelation: s.revelation === 'MECCAN' ? 'Meccan' : 'Medinan',
		seconds: Math.round(ms / 1000),
		opening: text.slice(0, OPENING).map((a) => ({ n: a.n, ar: a.ar, en: a.en, words: words.get(a.n) ?? [] })),
	};
});

if (g !== 6236) throw new Error(`expected 6236 ayahs, counted ${g}`);
const dest = join(dirname(fileURLToPath(import.meta.url)), '../src/data/quran.json');
writeFileSync(dest, JSON.stringify(out, null, '\t') + '\n');
console.log(`wrote ${out.length} surahs to ${dest}`);
