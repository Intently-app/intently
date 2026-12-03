import surahs from '../data/quran.json';

export type Surah = (typeof surahs)[number];

export const SURAHS: Surah[] = surahs;

/** "سُورَةُ الكَهۡفِ" → "الكَهۡفِ": the name without the word surah, for display beside "Surah …". */
export const arabicName = (s: Surah): string => s.arabic.replace(/^سُورَةُ\s*/, '');

/** How long a recitation lasts, in words: "about 33 minutes", "about 2 hours". */
export function duration(seconds: number): string {
	if (seconds < 50) return `about ${Math.max(10, Math.round(seconds / 5) * 5)} seconds`;
	const minutes = Math.round(seconds / 60);
	if (minutes <= 1) return 'about a minute';
	if (minutes < 90) return `about ${minutes} minutes`;
	const h = Math.floor(minutes / 60);
	const m = Math.round((minutes - h * 60) / 5) * 5;
	return m ? `about ${h} hour${h > 1 ? 's' : ''} ${m} minutes` : `about ${h} hour${h > 1 ? 's' : ''}`;
}

const ORDINAL = ['th', 'st', 'nd', 'rd'];
export function ordinal(n: number): string {
	const v = n % 100;
	return n + (ORDINAL[(v - 20) % 10] || ORDINAL[v] || ORDINAL[0]);
}

/** The other spellings people search with, besides the one shown. */
export function spellings(s: Surah): string[] {
	return [...new Set([s.name, s.simpleName, s.simpleName.replace(/-/g, ' ')])].filter((x) => x !== s.simpleName);
}
