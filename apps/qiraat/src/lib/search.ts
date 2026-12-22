/**
 * Finding a surah the way people type it, like the app's search: Yasin or Yaseen, Ikhlas or Ikhlaas,
 * with or without the "al-", by number, or by reference (2:255), in Western, Arabic-Indic, Persian or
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
	/** folded text to match against */
	key: string;
}

const ZEROS = [0x0660, 0x06f0, 0x09e6];

export const westernDigits = (s: string): string =>
	s.replace(/[٠-٩۰-۹০-৯]/g, (c) => {
		const code = c.charCodeAt(0);
		const zero = ZEROS.find((z) => code >= z && code <= z + 9)!;
		return String(code - zero);
	});

export const fold = (s: string): string =>
	westernDigits(s)
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
		.replace(/\u0671/g, '\u0627')
		.replace(/['’`-]/g, ' ')
		.replace(/aa/g, 'a')
		.replace(/ee|ii/g, 'i')
		.replace(/oo|uu/g, 'u')
		.replace(/^(surah?|sura|سوره|سورة) +/, '')
		.replace(/\s+/g, ' ')
		.trim();

export interface Hit {
	entry: Entry;
	/** the ayah asked for, when the query was a reference such as 2:255 */
	ayah?: number;
}

export function find(entries: Entry[], query: string): Hit[] {
	const q = fold(query);
	if (!q) return [];
	const ref = q.match(/^(\d{1,3})(?:\s*[:.]\s*(\d{0,3}))?$/);
	if (ref) {
		const entry = entries.find((e) => e.n === Number(ref[1]));
		if (!entry) return [];
		const ayah = Number(ref[2] || 0);
		return ayah > entry.ayahs ? [] : [{ entry, ayah: ayah || undefined }];
	}
	const compact = q.replace(/ /g, '');
	const rank = (e: Entry): number => {
		const words = e.key.split(' ');
		if (words.some((w) => w === q)) return 0;
		if (words.some((w) => w.startsWith(q))) return 1;
		if (e.key.includes(q)) return 2;
		return e.key.replace(/ /g, '').includes(compact) ? 3 : 9;
	};
	return entries
		.map((entry) => ({ entry, r: rank(entry) }))
		.filter((x) => x.r < 9)
		.sort((a, b) => a.r - b.r || a.entry.n - b.entry.n)
		.map(({ entry }) => ({ entry }));
}
