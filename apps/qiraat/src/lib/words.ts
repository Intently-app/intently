/** What every page's frame says, in the two languages of the site. Each Bangla page has an English one behind it. */
export type Lang = 'en' | 'bn';

/** The pages that are in both languages: the English address, and the Bangla one. */
export const IN_BANGLA: Record<string, string> = {
	'/': '/bn/',
	'/features/quran-bangla-translation-audio/': '/bn/features/quran-bangla-translation-audio/',
	'/guides/quran-with-bangla-translation-audio/': '/bn/guides/quran-with-bangla-translation-audio/',
};

/** Both addresses of a page that is in both languages. */
export function pair(path: string): { en: string; bn: string } | undefined {
	const found = Object.entries(IN_BANGLA).find((p) => p.includes(path));
	return found && { en: found[0], bn: found[1] };
}

const en = {
	home: '/',
	skip: 'Skip to content',
	main: 'Main',
	breadcrumb: 'Breadcrumb',
	nav: [
		{ href: '/surah/', name: 'Surahs' },
		{ href: '/features/', name: 'Features' },
		{ href: '/guides/', name: 'Guides' },
		{ href: '/support/', name: 'Support' },
	],
	find: 'Find a surah',
	aa: {
		open: 'Text size and theme',
		size: 'Text size',
		sizes: ['Small', 'Normal', 'Large', 'Largest'],
		theme: 'Theme',
		themes: ['Auto', 'Night', 'Dawn'],
	},
	finder: {
		label: 'Surah name, number or reference',
		example: 'Kahf, 36, 2:255, الملك',
		close: 'Close',
		suggestions: 'Suggestions',
		all: 'See all 114 surahs',
		ayahs: '{n} ayahs',
		beyond: 'This page has the opening ayahs; {ref} is in the app',
		one: '1 surah',
		many: '{n} surahs',
		none: 'Nothing found. Try the surah’s number, 1 to 114.',
		failed: 'Search could not load. Use the full list below.',
	},
	stores: { ios: 'Download on the App Store', android: 'Get it on Google Play', code: "QR code that opens Qira'at in your phone's app store", scan: ['On a computer?', 'Scan with your phone.'] },
	foot: { popular: 'Popular surahs', all: 'All 114 surahs' },
};

const bn: typeof en = {
	home: '/bn/',
	skip: 'মূল অংশে যান',
	main: 'প্রধান মেনু',
	breadcrumb: 'আপনি এখানে আছেন',
	nav: [
		{ href: '/bn/', name: 'প্রথম পাতা' },
		{ href: '/bn/features/quran-bangla-translation-audio/', name: 'বাংলা অডিও' },
		{ href: '/bn/guides/quran-with-bangla-translation-audio/', name: 'নির্দেশিকা' },
	],
	find: 'সূরা খুঁজুন',
	aa: {
		open: 'লেখার আকার ও রঙ',
		size: 'লেখার আকার',
		sizes: ['ছোট', 'সাধারণ', 'বড়', 'সবচেয়ে বড়'],
		theme: 'রঙ',
		themes: ['ফোনের মতো', 'রাত', 'ভোর'],
	},
	finder: {
		label: 'সূরার নাম, নম্বর বা আয়াত',
		example: 'ইয়াসীন, ৩৬, ২:২৫৫',
		close: 'বন্ধ',
		suggestions: 'কয়েকটি সূরা',
		all: '১১৪টি সূরার তালিকা (ইংরেজিতে)',
		ayahs: '{n} আয়াত',
		beyond: 'এই পাতায় শুরুর আয়াতগুলো আছে; {ref} অ্যাপে পাবেন',
		one: '১টি সূরা',
		many: '{n}টি সূরা',
		none: 'কিছু পাওয়া যায়নি। সূরার নম্বর লিখে দেখুন, ১ থেকে ১১৪।',
		failed: 'খোঁজার ব্যবস্থাটি চালু হয়নি। নিচের তালিকা থেকে বেছে নিন।',
	},
	stores: { ios: 'App Store থেকে নামান', android: 'Google Play থেকে নামান', code: "QR কোড: ফোনে Qira'at-এর অ্যাপ স্টোরের পাতা খোলে", scan: ['কম্পিউটারে আছেন?', 'ফোন দিয়ে স্ক্যান করুন।'] },
	foot: { popular: 'পরিচিত কয়েকটি সূরা', all: '১১৪টি সূরার তালিকা' },
};

export const WORDS = { en, bn };
