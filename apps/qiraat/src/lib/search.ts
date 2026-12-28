/**
 * Finding a surah the way people type it, by the same rules as the app's search (SurahSearch.kt in
 * Intently-app/qiraat): Yasin or Yaseen, Baqara or Baqarah, with or without the "al-", الفاتحة or
 * الفاتحه, by meaning, by number, or by reference (2:255), in Western, Arabic-Indic, Persian or
 * Bengali digits. Shared by the search dialog (every page) and the list at /surah/.
 */
export interface Entry {
	/** number */
	n: number;
	slug: string;
	name: string;
	arabic: string;
	meaning: string;
	ayahs: number;
	/** the usual name in Bangla */
	bangla?: string;
	/** the folded names without spaces, with and without the article */
	names: string[];
	/** every folded word of the names and the meaning */
	key: string;
	/** the letters of the names and the meaning as written, for a name that is still being typed */
	plain: string[];
}

const ZEROS = [0x0660, 0x06f0, 0x09e6];

export const westernDigits = (s: string): string =>
	s.replace(/[٠-٩۰-۹০-৯]/g, (c) => {
		const code = c.charCodeAt(0);
		const zero = ZEROS.find((z) => code >= z && code <= z + 9)!;
		return String(code - zero);
	});

const once = (s: string): string => s.replace(/([a-z])\1+/g, '$1');

/**
 * Bangla writes the Arabic sounds in several ways: ইয়াসীন and ইয়াসিন, বাকারা and বাক্বারাহ, যিলযাল and জিলজাল. One
 * spelling for all: a vowel for য় with its sign (নাযিয়াত and নাযিআত), short vowels, i for e and u for o, one s, one j,
 * one n, one t, and no doubled letters, joins or final h. An invisible joiner after the hasanta keeps two letters
 * apart: the য of আহ্‌যাব is no য-ফলা.
 */
const bengali = (word: string): string =>
	word
		.normalize('NFC')
		.replace(/\u09cd\u200c|[\u200c\u200d]/g, '')
		.replace(/\u09af\u09bc(\u09cd\u09af)?/g, '\u09df')
		.replace(/\u09dfা/g, 'আ')
		.replace(/\u09df[িীে]/g, 'ই')
		.replace(/\u09df[ুূো]/g, 'উ')
		.replace(/\u09df/g, '')
		.replace(/[\u09bc\u0981\u0983]/g, '')
		.replace(/্[বয]/g, '')
		.replace(/[ীে]/g, 'ি')
		.replace(/[ূো]/g, 'ু')
		.replace(/[ঈএই]+/g, 'ই')
		.replace(/[ঊও]/g, 'উ')
		.replace(/[শষছ]/g, 'স')
		.replace(/[যঝ]/g, 'জ')
		.replace(/ণ/g, 'ন')
		.replace(/ৎ/g, 'ত')
		.replace(/্/g, '')
		.replace(/([ক-হ])\1+/g, '$1')
		.replace(/(?<=.)হ$/, '');

/**
 * One spelling for all: marks and apostrophes gone, long vowels and doubled letters once, no final h, and
 * the sounds people write two ways made one (Layl and Lail, Tauba and Tawba, Mariam and Maryam, Duha and Dhuha).
 */
export const fold = (s: string): string =>
	once(
		westernDigits(s)
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[\u0300-\u036f\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed'’‘ʿʾ`]/g, '')
			.replace(/\u0671/g, 'ا')
			.replace(/ة/g, 'ه')
			.replace(/[ىی]/g, 'ي')
			.replace(/ک/g, 'ك')
			.replace(/[-\s]+/g, ' ')
			.trim()
			.replace(/^\s*স[ূু]রা(\s+|$)/, '')
			.replace(/[\u0980-\u09ff\u200c\u200d]+/g, bengali)
			.replace(/^(sura[ht]?|سوره)( +|$)/, '')
			.replace(/ee/g, 'i')
			.replace(/oo/g, 'u')
			.replace(/eh/g, 'ah'),
	)
		.replace(/([aeiou])h(?= |$)/g, '$1')
		.replace(/dh/g, 'd')
		.replace(/ay(?![aeiou])/g, 'ai')
		.replace(/au/g, 'aw')
		.replace(/iy(?=[aeiou])/g, 'i')
		.replace(/([^aeiou ])y(?=[aeiou])/g, '$1i');

const letters = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');

const bare = (folded: string): string => folded.replace(/^(al|an|ar|as|ash|ad|adh|at|ath|az) (?=.)/, '').replace(/^ال(?=.)/, '').replace(/^(আল|আন|আর|আস|আত|আজ|আদ) (?=.)/, '');
const join = (folded: string): string => once(folded.replace(/ /g, '')).replace(/([ক-হ])\1+/g, '$1');

// Common names that no folding reaches.
const ALSO: Record<number, string[]> = {
	17: ['Bani Israil'], 62: ['Juma'], 74: ['Al-Muddassir'], 76: ['Ad-Dahr'], 94: ['Al-Inshirah'], 108: ['Al-Kausar'], 111: ['Al-Lahab'],
};

/** What is no surah's name but folds into one: a letter held down (zzz), and Allah, which would open Al-A'la. */
const NO_NAME = /^(([a-z])\2{2,}|allah|(স[ূু]রা\s+)?আল্লা(হ্?\u200c?)?)$/i;

export function entry(s: Omit<Entry, 'names' | 'key' | 'plain'>, spellings: string[]): Entry {
	const names = [...spellings, s.name, s.arabic, ...(ALSO[s.n] ?? [])].map(fold);
	return {
		...s,
		names: [...new Set(names.flatMap((n) => [join(n), join(bare(n))]))],
		key: [...new Set([...names, fold(s.meaning)].join(' ').split(' '))].join(' '),
		plain: [...new Set([s.name, ...spellings, s.meaning].map(letters))],
	};
}

export interface Hit {
	entry: Entry;
	/** the ayah asked for, when the query was a reference such as 2:255 */
	ayah?: number;
}

/** Best match first: the whole name, a whole word, the start of a name or word, then anywhere. */
export function find(entries: Entry[], query: string): Hit[] {
	const q = fold(query);
	if (!q || NO_NAME.test(query.trim())) return [];
	const ref = q.match(/^(\d{1,3})(?:\s*[:.]\s*(\d{0,3}))?$/);
	if (ref) {
		const entry = entries.find((e) => e.n === Number(ref[1]));
		if (!entry) return [];
		const ayah = Number(ref[2] || 0);
		return ayah > entry.ayahs ? [] : [{ entry, ayah: ayah || undefined }];
	}
	const whole = join(q);
	const stem = join(bare(q));
	const typed = letters(query.replace(/^\s*sura[ht]?\s+/i, ''));
	const rank = (e: Entry): number => {
		const meaning = fold(e.meaning);
		if (e.names.includes(whole) || meaning === q) return 0;
		if (e.names.includes(stem)) return 1;
		const words = e.key.split(' ');
		if (words.includes(q)) return 2;
		if (e.names.some((n) => n.startsWith(whole) || n.startsWith(stem)) || meaning.startsWith(q) || words.some((w) => w.startsWith(q))) return 3;
		// Folding depends on the next letter, which may not be typed yet (Bay, Mumino): so the plain letters count too.
		if (typed && e.plain.some((p) => p.startsWith(typed))) return 3;
		return e.key.includes(q) || e.names.some((n) => n.includes(stem)) || (typed && e.plain.some((p) => p.includes(typed))) ? 4 : 9;
	};
	return entries
		.map((entry) => ({ entry, r: rank(entry) }))
		.filter((x) => x.r < 9)
		.sort((a, b) => a.r - b.r || a.entry.n - b.entry.n)
		.map(({ entry }) => ({ entry }));
}
