/** The search index, built from the surah data: served at /search.json and used by /surah/. */
import { SURAHS, arabicName } from './quran';
import { entry, type Entry } from './search';

export const ENTRIES: Entry[] = SURAHS.map((s) =>
	entry({ n: s.number, slug: s.slug, name: s.simpleName, arabic: arabicName(s), meaning: s.meaning, ayahs: s.ayahs }, [s.name]),
);

/** How many opening ayahs a surah's page shows; later ones are in the app. */
export const OPENING = Math.max(...SURAHS.map((s) => s.opening.length));
