/**
 * The feature pages (/features/<slug>/). Each says only what the app does today (see the qiraat
 * README), in the words people search with.
 */
import type { ImageMetadata } from 'astro';
import home from '../assets/shots/home-night.png';
import lyrics from '../assets/shots/lyrics-night.png';
import wordByWord from '../assets/shots/word-by-word-night.png';
import player from '../assets/shots/player-night.png';
import reels from '../assets/shots/reels-night.png';
import quranJump from '../assets/shots/quran-jump.png';
import wearNowPlaying from '../assets/shots/wear-now-playing.png';
import wearHome from '../assets/shots/wear-home.png';
import shareCard from '../assets/shots/share-card.png';

export interface FeatureShot {
	src: ImageMetadata;
	alt: string;
	device: 'phone' | 'watch';
}

export interface FeaturePage {
	slug: string;
	/** The short name, in lists. */
	name: string;
	title: string;
	description: string;
	eyebrow: string;
	h1: string;
	intro: string;
	shots: FeatureShot[];
	sections: { h: string; p: string }[];
	faq: { q: string; a: string }[];
}

export const FEATURES: FeaturePage[] = [
	{
		slug: 'word-by-word-quran',
		name: 'Word by word',
		title: 'Word by word Quran with audio: follow each word as it is recited',
		description:
			"Qira'at lights each Arabic word as Mishary Alafasy recites it, with the word's meaning in English or Bangla under it. Learn Quranic vocabulary while you listen.",
		eyebrow: 'Word by word',
		h1: 'Follow the Quran word by word, as it is recited',
		intro:
			"While a surah plays, Qira'at's reader becomes lyrics: the reciting ayah is lit, and inside it the word being recited sits on a solid pill of gold. Turn on word by word and every word gets its meaning underneath, lit together with the word.",
		shots: [
			{ src: wordByWord, alt: 'Word by word in Al-Kahf: each Arabic word with its English meaning, the recited word highlighted.', device: 'phone' },
			{ src: lyrics, alt: 'Lyrics mode: the reciting ayah lit and the recited word on a gold pill.', device: 'phone' },
		],
		sections: [
			{
				h: 'A word pointer that keeps your place',
				p: 'Words already recited stay in full ink, the current word is on the pill and the words ahead are quieter, so your eyes always know where the recitation is. In long ayahs the recited line stays on screen.',
			},
			{
				h: 'Meanings in English or Bangla',
				p: "Word-by-word meanings come in English or Bangla. Choose them in the settings or from the reader's \"Aa\" sheet; the player also shows the meaning of the word being recited.",
			},
			{
				h: 'Read anywhere, come back in one tap',
				p: 'Scroll away to read another ayah while the surah plays, and a "jump to reciting ayah" chip brings you back.',
			},
		],
		faq: [
			{ q: 'Which reciter does the word pointer follow?', a: "Mishary Rashid Alafasy by default. With a Bangla voice, the pointer follows that voice's own reciter: Abdul Basit (mujawwad) or Abdur-Rahman As-Sudais." },
			{ q: 'Can I tap a word?', a: 'Tap an ayah to play the surah from there.' },
		],
	},
	{
		slug: 'quran-memorization',
		name: 'Memorising',
		title: 'Quran memorization app: repeat ayahs, ranges and speed',
		description:
			'Memorise the Quran by listening: repeat one ayah or a range as many times as you need, slow the recitation to 0.75×, and track every ayah you have heard.',
		eyebrow: 'Hifz',
		h1: 'Memorise by listening, one ayah at a time',
		intro:
			"Memorising starts with hearing an ayah until it stays. Qira'at repeats what you choose, at the speed you choose, and counts what you have heard.",
		shots: [{ src: player, alt: 'The player on Al-Kahf ayah 2 with repeat set to three times.', device: 'phone' }],
		sections: [
			{ h: 'Repeat an ayah or a range', p: 'Repeat each ayah N times, the current ayah forever, or a range of ayahs N times or forever. The repeat stays as you move through the surah.' },
			{ h: 'Speed without the chipmunk', p: 'Play from 0.75× to 1.5× with natural pitch. Slower helps with new ayahs and harder words; faster helps with revision. Your speed is remembered.' },
			{ h: 'See what you have heard', p: 'Every ayah heard to its end counts, and each memorising repeat counts too. The reader shows how often each ayah was heard, and Progress shows each surah with its full rounds.' },
			{ h: 'A sleep timer for the last review of the day', p: 'Stop after some minutes or at the end of the surah, with a gentle fade-out.' },
		],
		faq: [
			{ q: 'Does repeating count towards my progress?', a: 'Yes. Each repeat of an ayah heard to its end counts. Skipping does not.' },
			{ q: 'Can I memorise on my watch?', a: 'Yes. The Wear OS app has the same speed, repeat and sleep options.' },
		],
	},
	{
		slug: 'quran-wear-os',
		name: 'Wear OS',
		title: 'Quran on Wear OS: listen to surahs on your watch, offline',
		description:
			"Qira'at has a full Wear OS app: browse surahs and juz, download to the watch, play with repeat and speed, and continue from a tile. Your phone can send downloads to it.",
		eyebrow: 'Wear OS',
		h1: 'The Quran on your wrist',
		intro:
			"Qira'at's Wear OS app is a real player, not a remote: download surahs to the watch and listen with only earbuds, on a walk or at the masjid.",
		shots: [
			{ src: wearNowPlaying, alt: 'Now playing on a round Wear OS watch, showing the ayah text.', device: 'watch' },
			{ src: wearHome, alt: "Qira'at's watch hub: surahs, juz, downloaded and recitation.", device: 'watch' },
		],
		sections: [
			{ h: 'Browse, download, play', p: 'A small hub on the watch: surahs, juz, what is downloaded, and the recitation mode. Download a surah to the watch and it plays without your phone.' },
			{ h: 'Now playing, at a glance', p: 'An ayah-progress ring, crown volume, the whole ayah text, and speed, repeat and sleep options.' },
			{ h: 'Send downloads from the phone', p: "In the phone's reader, send a surah to the watch and it downloads there. The watch follows the phone's choice of Bangla voice." },
			{ h: 'A tile one swipe away', p: 'The Qira\'at tile continues where you stopped, or shows the ayah playing with a pause button.' },
		],
		faq: [
			{ q: 'Which watches does it work on?', a: 'Wear OS watches. There is no Apple Watch app yet.' },
			{ q: 'Does the watch need the phone nearby?', a: 'Not for surahs downloaded to the watch.' },
		],
	},
	{
		slug: 'offline-quran-audio',
		name: 'Offline',
		title: 'Offline Quran audio: download surahs and listen without internet',
		description:
			"Download any surah's recitation in Qira'at and listen with no connection. The Quran text and translations are built in, so reading always works offline.",
		eyebrow: 'Offline',
		h1: 'Download a surah once, listen anywhere',
		intro:
			'On a flight, underground, or with no data left: surahs you download play without a network, and the Arabic, English and Bangla text is already in the app.',
		shots: [{ src: home, alt: "Qira'at's home screen: the voice arches, Al-Kahf playing and recently heard surahs.", device: 'phone' }],
		sections: [
			{ h: 'Downloads you can see', p: 'Download the audio of any surah for the recitation mode you use. Each surah shows its progress, and the notification shows the whole batch, for example "Downloading Al-Kahf · 64%", and says when each surah is ready offline.' },
			{ h: 'Text that never needs a connection', p: 'The Uthmani Arabic, Saheeh International English and Muhiuddin Khan Bangla are part of the app, along with word-by-word meanings.' },
			{ h: 'Filter to what is on the phone', p: 'The Quran tab can show only downloaded surahs, so you know what will play offline.' },
		],
		faq: [{ q: 'Does streaming need an account?', a: 'No. There is no account. Audio streams from public recitation hosts.' }],
	},
	{
		slug: 'quran-bangla-translation-audio',
		name: 'Bangla',
		title: 'Quran with Bangla translation audio: three Bangla voices',
		description:
			"Listen to the Quran in Arabic followed by its Bangla translation, in one of three voices, with Muhiuddin Khan's Bangla text and word-by-word Bangla meanings.",
		eyebrow: 'বাংলা',
		h1: 'Arabic, then its meaning in Bangla',
		intro:
			"Choose Arabic + Bangla and Qira'at plays each ayah in Arabic and then its Bangla translation, so you hear the words and understand them, ayah by ayah.",
		shots: [{ src: lyrics, alt: 'The reader with the Arabic and its translation while the surah plays.', device: 'phone' }],
		sections: [
			{
				h: 'Three Bangla voices',
				p: 'The Islamic Foundation translation with Mishary Alafasy; Sayed Ismat Toha with Abdul Basit (mujawwad); or Shareef Baezeed Mahmood with Abdur-Rahman As-Sudais. Each plays with its own recording\'s reciter.',
			},
			{ h: 'Bangla text and word by word', p: 'Read Muhiuddin Khan\'s Bangla translation under each ayah, and turn on word-by-word meanings in Bangla.' },
			{ h: 'Search in Bengali digits', p: 'Type a reference such as ২:২৫৫ (or 2:255) to jump straight to the ayah.' },
		],
		faq: [{ q: 'Can I listen to Arabic only?', a: 'Yes. Recitation modes are Arabic only, Arabic + English, and Arabic + Bangla.' }],
	},
	{
		slug: 'quran-reels',
		name: 'Reels',
		title: 'Quran reels without the noise: short passages, swiped calmly',
		description:
			"Qira'at's Reels play the Quran a short passage at a time: complete passages of one to five ayahs, recited as they come to rest, with no likes, no counts and no music.",
		eyebrow: 'Reels',
		h1: 'The Quran, a passage at a time',
		intro:
			'Swipe through short, complete passages that never start or stop mid-sentence. Each is recited as it comes to rest, in your recitation mode and voice, with the word pointer.',
		shots: [
			{ src: reels, alt: 'A Reels passage from Al-Ikhlaas with the recited word highlighted.', device: 'phone' },
			{ src: shareCard, alt: 'A shareable passage card with the Arabic, translation and reference.', device: 'phone' },
		],
		sections: [
			{ h: 'Calm on purpose', p: 'No counts, no likes, no music. After every ten passages Reels offers a pause.' },
			{ h: 'Favouring what you have not heard', p: 'Passages are shuffled without repeats and lean towards ayahs you have not heard yet.' },
			{ h: 'Save, read in context, share', p: 'Save a passage, open it in the reader, share it as a 1080 × 1920 picture, or listen to the whole surah.' },
		],
		faq: [{ q: 'Does Reels lose my place in a surah?', a: 'No. Reels plays on the side: your place, the continue card and the mini player stay as they were.' }],
	},
];

export const extraShots = { quranJump };
