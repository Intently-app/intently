import type { SiteContent } from '@intently/ui/site';

export const content: SiteContent = {
	headline: 'Hear the Quran, ayah by ayah.',
	subhead:
		"Qira'at plays the Quran ayah by ayah, Arabic first and then its English or Bangla translation, lights each word as it is recited, and keeps going offline, on iPhone, Android and your Wear OS watch.",
	features: [
		{ title: 'Arabic, then the translation', body: 'Arabic only, Arabic with English, or Arabic with Bangla, with three Bangla voices to choose from.' },
		{ title: 'Follow every word', body: 'The reciting ayah and word are highlighted as you listen, with word-by-word meanings in English or Bangla. With the meanings on, tap a word for its root and where else it occurs.' },
		{ title: 'Made for memorising', body: 'A plan with a few new ayahs a day and the earlier ones back in time. Or repeat an ayah or a range as often as you like, slowed down if you need it.' },
		{ title: 'Offline and on your watch', body: 'Download surahs to listen anywhere; on Android, the phone can ask your Wear OS watch to download them too.' },
		{ title: 'Find any ayah fast', body: 'Search by surah name or number, or type a reference like 2:255, in Western, Arabic-Indic or Bengali digits.' },
		{ title: 'Nothing about you goes to us', body: 'No account, no analytics and no ads. Audio streams straight from public recitation hosts.' },
	],
	faq: [
		{ q: 'Is Qira\'at free?', a: 'Yes. No ads, no subscription and no account.' },
		{ q: 'Which reciters are included?', a: "For listening in Arabic only: Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary, Al-Husary's slower teaching recitation, and Muhammad Siddiq Al-Minshawi. With a translation: Mishary Alafasy, or Abdul Basit Abdul Samad (mujawwad) and Abdur-Rahman As-Sudais with two of the Bangla voices." },
		{ q: 'Which translations are included?', a: 'Saheeh International for English and Muhiuddin Khan for Bangla are built in, with word-by-word meanings in both. To read, you can also download Urdu, Indonesian, Turkish, Hindi, French, Spanish and German, and another English and Bangla text. The spoken translations are English and Bangla.' },
		{ q: 'Does it work without internet?', a: 'Yes, for any surah you have downloaded. The Quran text, its English and Bangla translations, the word meanings and the explanations are built in.' },
		{ q: 'Does it work on a watch?', a: "Yes. Qira'at has a Wear OS app that downloads and plays surahs on the watch, with a tile to continue listening." },
		{ q: 'Is there an iPhone app?', a: 'Yes. Qira\'at for iPhone has the same reader, player, Reels and offline downloads. It is free on the App Store and needs iOS 16 or later. The Wear OS watch app pairs with Android phones only.' },
		{ q: 'What does Qira\'at mean?', a: 'قراءات means "recitations", from the same root as iqra\', the first word revealed (Al-\'Alaq 96:1).' },
	],
	legal: { privacy: true, terms: true },
};
