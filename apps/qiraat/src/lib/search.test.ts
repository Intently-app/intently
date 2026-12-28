import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BANGLA_NAMES } from '../data/surah-bn.ts';
import { entry, find, fold } from './search.ts';

interface Row { number: number; slug: string; name: string; simpleName: string; arabic: string; meaning: string; ayahs: number }
const rows: Row[] = JSON.parse(readFileSync(new URL('../data/quran.json', import.meta.url), 'utf8'));
const entries = rows.map((s) =>
	entry({ n: s.number, slug: s.slug, name: s.simpleName, arabic: s.arabic.replace(/^سُورَةُ\s*/, ''), meaning: s.meaning, ayahs: s.ayahs }, [s.name, ...BANGLA_NAMES[s.number - 1]]),
);
const first = (q: string) => find(entries, q)[0]?.entry.n;

test('every surah comes first for its own names, however they are written', () => {
	const wrong: string[] = [];
	for (const s of rows) {
		for (const name of [s.name, s.simpleName, s.arabic]) {
			for (const q of [name, name.replace(/-/g, ' '), name.replace(/-/g, ''), name.toUpperCase(), name.replace(/['’]/g, ''), ...(name === s.arabic ? [] : [`Surah ${name}`])]) {
				if (first(q) !== s.number) wrong.push(`${q}: ${first(q)}, not ${s.number}`);
			}
		}
	}
	assert.deepEqual(wrong, []);
});

test('common spellings open the right surah', () => {
	const expected: Record<string, number> = {
		'An-Nas': 114, 'An Nas': 114, nas: 114, 'As-Saff': 61, saff: 61, Taha: 20, 'Ta Ha': 20,
		Baqarah: 2, Fatihah: 1, Maidah: 5, Waqiah: 56, Sajdah: 32, Qiyamah: 75, Jumuah: 62, Jumma: 62, Rehman: 55,
		'Surat Yasin': 36, 'Surah Yaseen': 36, 'ya sin': 36, 'al baqarah': 2, Ikhlaas: 112, Kahf: 18, Mulk: 67, Nur: 24, Nuh: 71, 'Al Imran': 3,
		'Al-Layl': 92, Mariam: 19, Tauba: 9, Muddassir: 74, Duha: 93, Kauthar: 108, Kausar: 108, Lahab: 111, Inshirah: 94,
		Anbia: 21, Ghashia: 88, Dahr: 76, 'Bani Israil': 17,
		cow: 2, 'the cow': 2, 'The Jinn': 72, 'The Family of Imraan': 3, 'the family of imran': 3, 'The letter Saad': 38, 'The letter Qaaf': 50,
		البقره: 2, الفاتحه: 1, الاعلي: 87, الفاتحة: 1, الملك: 67, يس: 36, 'سورة الكهف': 18, الاخلاص: 112,
		'36': 36, '٣٦': 36, '৩৬': 36,
	};
	const got = Object.fromEntries(Object.keys(expected).map((q) => [q, first(q)]));
	assert.deepEqual(got, expected);
});

test('a reference carries its ayah, and one past the end finds nothing', () => {
	assert.deepEqual(find(entries, '2:255').map((h) => [h.entry.n, h.ayah]), [[2, 255]]);
	assert.deepEqual(find(entries, '2:287'), []);
	assert.deepEqual(find(entries, '115'), []);
});

test('every meaning, typed whole, finds its surah first or beside another of the same meaning', () => {
	const wrong = rows.filter((s) => find(entries, s.meaning)[0]?.entry.meaning !== s.meaning).map((s) => s.meaning);
	assert.deepEqual(wrong, []);
});

test('a name or a meaning finds its surah at every letter while it is typed', () => {
	const lost: string[] = [];
	for (const s of rows) {
		for (const name of [s.name, s.simpleName, s.name.replace(/^[^-]+-/, ''), s.meaning]) {
			for (let i = 1; i <= name.length; i++) {
				const q = name.slice(0, i);
				if (!find(entries, q).some((h) => h.entry.n === s.number)) lost.push(q);
			}
		}
		for (const word of s.meaning.split(' ')) if (!find(entries, word).some((h) => h.entry.n === s.number)) lost.push(word);
	}
	assert.deepEqual(lost, []);
});

test('the word surah alone asks for nothing yet, and nonsense finds nothing', () => {
	for (const q of ['', '  ', 'surah', 'Surah ', 'سورة']) assert.equal(fold(q), '');
	for (const q of ['xyz', 'zzz', 'Allah', 'allah ', 'আল্লাহ', 'আল্লাহ্', 'আল্লাহ্\u200c', 'আল্লা', 'সূরা আল্লাহ']) assert.deepEqual(find(entries, q), [], q);
});

test('every surah comes first for its Bangla names, however they are written', () => {
	assert.equal(BANGLA_NAMES.length, 114);
	const wrong: string[] = [];
	BANGLA_NAMES.forEach((names, i) => {
		for (const name of names) {
			const short = name.replace(/ী/g, 'ি').replace(/ূ/g, 'ু');
			for (const q of [name, short, name.replace(/-/g, ' '), name.replace(/-/g, ''), name.replace(/^আ[লনরসতযদশ]-/, ''), `সূরা ${name}`, `সুরা ${name}`, name.normalize('NFD'), name.normalize('NFC')]) {
				if (first(q) !== i + 1) wrong.push(`${q}: ${first(q)}, not ${i + 1}`);
			}
		}
	});
	assert.deepEqual(wrong, []);
});

test('other Bangla spellings people use open the right surah, alone and after the word surah', () => {
	// The app's list, in its SurahSearchTest. {j} keeps two letters apart: a hasanta and an invisible joiner.
	const spellings = `
		5|মাইদাহ
		9|তাওবাহ/তাওবা/তাওবাহ{j}
		12|ইউসূফ
		13|রা'দ
		14|ইব্রাহিম
		15|হিজর
		17|বনি ইসরাইল/বনী ইসরাইল
		18|ক্বাহাফ
		19|মারিয়ম/মরিয়াম
		20|ত্বহা/ত্বোয়াহা
		21|আম্বিয়া
		22|হজ/হজ্ব/হাজ্জ/হাজ
		23|মুমিনূন/মু'মিনুন
		25|ফোরকান
		26|শুয়ারা/শুআরা/শোয়ারা
		27|নমল/নামল
		30|রূম
		31|লোকমান
		32|সিজদাহ/সিজদা/সেজদা/সেজদাহ/সাজদাহ
		33|আহজাব/আহ{j}যাব
		37|ছাফফাত/সফফাত
		38|ছদ/ছোয়াদ
		41|হামীম সিজদা/হা মীম সাজদাহ/হা-মীম সেজদাহ{j}
		44|দোখান
		45|জাসিয়াহ
		46|আহ{j}কাফ
		47|মুহাম্মদ/মোহাম্মদ
		48|ফাত{j}হ
		53|নজম
		54|ক্বামার/কমর
		55|রহমান
		56|ওয়াকিআ
		59|হাশর
		62|জুমা/জুম্মা/জুমুআহ
		68|ক্বলম/কালাম
		69|হাক্কাহ
		70|মাআরিজ/মায়ারিজ
		71|নুহ
		72|জ্বিন/জীন
		74|মুদ্দাছির/মুদ্দাসির
		75|কিয়ামাহ/কিয়ামত/কেয়ামাহ
		79|নাযিয়াত/নাজিয়াত
		81|তাকভীর/তাকবির
		83|মুতাফফিফিন
		85|বুরূজ
		86|ত্বারিক
		87|আ'লা/আলা
		88|গাশিয়াহ
		89|ফাজর/ফজর
		90|বালাদ
		92|লায়ল/লাইল
		94|ইনশিরাহ/আলাম নাশরাহ
		95|ত্বীন
		96|আলাক্ব
		98|বাইয়্যিনাহ/বায়্যিনাহ
		100|আদিয়াত
		101|ক্বারিয়াহ
		103|আসর
		104|হুমাজাহ
		105|ফিল
		106|কোরাইশ
		107|মাঊন
		109|কাফিরূন/কাফেরুন
		110|নসর/নাসর
		113|ফালাক্ব
		114|নাছ`;
	for (const line of spellings.trim().split('\n')) {
		const [number, words] = line.trim().split('|');
		for (const word of words.replaceAll('{j}', '\u09cd\u200c').split('/')) {
			for (const q of [word, `সূরা ${word}`]) assert.equal(first(q), Number(number), q);
		}
	}
});

test('common Bangla spellings open the right surah', () => {
	const expected: Record<string, number> = {
		ফাতেহা: 1, বাকারাহ: 2, বাক্বারা: 2, বাকারা: 2, 'আল ইমরান': 3, নিসা: 4, মায়েদা: 5, তওবা: 9, ইউসুফ: 12, কাহাফ: 18, মরিয়ম: 19, মারিয়াম: 19, তোয়াহা: 20,
		নুর: 24, ইয়াসিন: 36, 'ইয়া সীন': 36, ছোয়াদ: 38, ফাতাহ: 48, 'আর রহমান': 55, রাহমান: 55, ওয়াকিয়াহ: 56, ওয়াকেয়া: 56, জুমআ: 62, মুলক: 67, মূলক: 67,
		মুজাম্মিল: 73, নাবা: 78, দোহা: 93, 'আদ-দোহা': 93, কদর: 97, ক্বদর: 97, জিলজাল: 99, তাকাছুর: 102, আছর: 103, কাওসার: 108, কাউছার: 108, লাহাব: 111, এখলাস: 112, ইখলাছ: 112, নাস: 114,
	};
	const got = Object.fromEntries(Object.keys(expected).map((q) => [q, first(q)]));
	assert.deepEqual(got, expected);
});
