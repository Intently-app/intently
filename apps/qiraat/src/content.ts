import type { SiteContent } from '@intently/ui/site';

export const content: SiteContent = {
	headline: 'Hear the Quran, ayah by ayah.',
	subhead:
		"Qira'at plays the Quran ayah by ayah, Arabic first and then its English or Bangla translation, lights each word as it is recited, and keeps going offline, on iPhone, Android and your Wear OS watch.",
	features: [
		{ title: 'Arabic, then the translation', body: 'Arabic only, Arabic with English, or Arabic with Bangla, with three Bangla voices to choose from.' },
		{ title: 'Follow every word', body: 'The reciting ayah and word are highlighted as you listen, with word-by-word meanings in English or Bangla.' },
		{ title: 'Made for memorising', body: 'Repeat an ayah or a range as many times as you like, slow down or speed up, and set a sleep timer.' },
		{ title: 'Offline and on your watch', body: 'Download surahs to listen anywhere; on Android, the phone can ask your Wear OS watch to download them too.' },
		{ title: 'Find any ayah fast', body: 'Search by surah name or number, or type a reference like 2:255, in Western, Arabic-Indic or Bengali digits.' },
		{ title: 'Nothing about you leaves the phone', body: 'No account, no analytics and no ads. Audio streams straight from public recitation hosts.' },
	],
	faq: [
		{ q: 'Is Qira\'at free?', a: 'Yes. No ads, no subscription and no account.' },
		{ q: 'Which reciters are included?', a: 'Mishary Rashid Alafasy for the Arabic, with Abdul Basit Abdul Samad (mujawwad) and Abdur-Rahman As-Sudais through the Bangla voices.' },
		{ q: 'Which translations are included?', a: 'Saheeh International for English and Muhiuddin Khan for Bangla, plus word-by-word meanings in both.' },
		{ q: 'Does it work without internet?', a: 'Yes, for any surah you have downloaded. The Quran text and translations are built in.' },
		{ q: 'Does it work on a watch?', a: "Yes. Qira'at has a Wear OS app that downloads and plays surahs on the watch, with a tile to continue listening." },
		{ q: 'Is there an iPhone app?', a: 'Yes. Qira\'at for iPhone has the same reader, player, Reels and offline downloads. It is free on the App Store and needs iOS 16 or later. The Wear OS watch app pairs with Android phones only.' },
		{ q: 'What does Qira\'at mean?', a: 'قراءات means "recitations", from the same root as iqra\', the first word revealed (Al-\'Alaq 96:1).' },
	],
	legal: { privacy: true, terms: true },
};
