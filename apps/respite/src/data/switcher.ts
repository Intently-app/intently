// "What do you use now?" on /compare/ (components/compare/Switcher.astro): for each app, an honest answer in four rows.
// Facts only from docs/competitor-facts.md (the "switcher" section lists the source of each); prices keep its hedged
// wording. Tested by scripts/switcher.test.mjs: every answer has all four rows, a guide and a source.

export type SwitchApp = {
	/** The hash on /compare/ (#one-sec); switcher_pick sends it with underscores (one_sec). Never rename: links use it. */
	id: string;
	name: string;
	/** What stays the same. */
	same: string;
	/** What you gain. */
	gain: string;
	/** What you'd miss: said plainly, or the rest isn't believed. */
	miss: string;
	/** What it costs, next to Respite. */
	cost: string;
	/** The post with the full comparison. */
	guide: { href: string; label: string };
};

export const SWITCH_APPS: SwitchApp[] = [
	{
		id: 'one-sec',
		name: 'one sec',
		same: 'A pause before the app opens. You decide whether to go on.',
		gain: 'As many apps as you like for free, plus daily limits and streaks.',
		miss: "Its breathing exercise on iPhone, where our pause is Apple's own screen, and the published study behind it.",
		cost: 'one sec is free for one app; Pro is around $20 a year. Respite is free for all of them.',
		guide: { href: '/blog/one-sec-alternatives/', label: 'All one sec alternatives' },
	},
	{
		id: 'freedom',
		name: 'Freedom',
		same: 'The apps and sites that distract you get harder to open, on your phone and in your browser.',
		gain: 'A pause all day, with no session to start, and no account needed.',
		miss: 'Locked sessions you can’t quit, and blocking for whole Mac and Windows apps.',
		cost: 'Freedom has a free plan; Premium is around $40 a year. Respite is free.',
		guide: { href: '/blog/freedom-alternatives/', label: 'All Freedom alternatives' },
	},
	{
		id: 'opal',
		name: 'Opal',
		same: 'Daily limits, schedules and focus sessions for the apps you pick.',
		gain: 'A pause as you open the app, before any limit or session, and an extension for Chrome and Firefox.',
		miss: 'Hard Mode, which you can’t cancel (one emergency pass a week), and the Mac app.',
		cost: 'Opal has a free plan; Pro is around $100 a year. Respite is free.',
		guide: { href: '/blog/opal-alternatives/', label: 'All Opal alternatives' },
	},
	{
		id: 'screenzen',
		name: 'ScreenZen',
		same: 'A free pause before the app opens, and daily limits.',
		gain: 'Pauses with questions on Android, an extension for Chrome and Firefox, and a fox who cheers you on.',
		miss: 'Lock Mode, which makes your limits harder to undo, and its Mac and Windows apps.',
		cost: 'Both are free. ScreenZen takes donations; Respite has an optional Plus.',
		guide: { href: '/blog/screenzen-alternatives/', label: 'All ScreenZen alternatives' },
	},
	{
		id: 'forest',
		name: 'Forest',
		same: 'A focus timer, and something that grows when you stay off your phone.',
		gain: 'Help outside focus time too: a pause before the apps you open on autopilot.',
		miss: 'Real trees planted, and focus sessions with friends.',
		cost: 'Forest is free, with a paid Plus subscription. Respite is free, with no ads.',
		guide: { href: '/blog/forest-app-alternatives/', label: 'All Forest alternatives' },
	},
	{
		id: 'apple-screen-time',
		name: 'Apple Screen Time',
		same: 'Daily limits on iPhone, built on the same Apple tools.',
		gain: 'A pause before the app opens, streaks, and the same habit in Chrome and Firefox.',
		miss: 'Parental controls, and limits already built into your iPhone, iPad and Mac.',
		cost: 'Both are free.',
		guide: { href: '/blog/apple-screen-time-alternatives/', label: 'All Screen Time alternatives' },
	},
	{
		id: 'digital-wellbeing',
		name: 'Digital Wellbeing',
		same: 'Daily app timers, and a clear picture of your day on Android.',
		gain: 'A pause with a question before the app opens, a Reels and Shorts block, and streaks.',
		miss: 'Bedtime mode, which turns the screen gray, and having nothing to install.',
		cost: 'Both are free.',
		guide: { href: '/blog/google-digital-wellbeing-alternatives/', label: 'All Digital Wellbeing alternatives' },
	},
];

/** The four rows, in order. */
export const SWITCH_ROWS = [
	{ key: 'same', label: 'Stays the same', icon: 'Equal' },
	{ key: 'gain', label: 'You gain', icon: 'Plus' },
	{ key: 'miss', label: "You'd miss", icon: 'Minus' },
	{ key: 'cost', label: 'What it costs', icon: 'Tag' },
] as const;
