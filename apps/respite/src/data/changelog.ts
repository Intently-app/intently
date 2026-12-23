// What's new in Respite, newest first on /whats-new/. One entry per feature; link each to its announcement post.
// Entries with `draft: true` are hidden in production (they show in `astro dev` with a Draft label). To publish one,
// delete `draft: true`, set its date to the release date, and publish the announcement post it links to.

/** 'Chrome' is the browser extension; /whats-new/ shows it as "Chrome and Firefox" (one extension, both browsers). */
export type ChangelogPlatform = 'iPhone' | 'Android' | 'Chrome';

export interface ChangelogEntry {
	/** yyyy-mm-dd */
	date: string;
	title: string;
	summary: string;
	platforms: ChangelogPlatform[];
	/** Path of the announcement post, with a trailing slash. */
	link: string;
	/** Hidden in production builds. */
	draft?: boolean;
}

export const changelog: ChangelogEntry[] = [
	{
		date: '2026-12-14',
		title: 'Journey: a living valley',
		summary:
			'Journey opens on a valley that fills most of the screen. Each kept day lays a stepping stone along a footpath, over a creek and its wooden footbridge, and the path glows up to the next landmark you can build. Mist rolls in when an app nears its limit and lifts when you ease off. Levels now have names, from Wanderer to Valley Elder.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'Plus syncs up to 5 devices',
		summary:
			'Respite Plus now syncs up to 5 devices at once; the free plan still syncs one. If you try to add a sixth, the app says so and lets you remove a device to make room. Accounts that already have more than 5 devices keep them.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'Every screen, redesigned',
		summary:
			'Every screen in the iPhone and Android apps now follows the new Respite design, in light and dark: Home, Journey, Insights, You, the limit sheet, the paywall, the lock screen, the shop and settings. What the app does and what it costs are unchanged.',
		platforms: ['iPhone', 'Android'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'A floating tab bar',
		summary:
			'The tab bar is now a floating glass capsule with a bubble that slides under the tab you are on. It is icons only, and every tab still has its name for screen readers.',
		platforms: ['iPhone', 'Android'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'Four limit choices, and pause timing per app',
		summary:
			'Each app limit now offers four clear choices: Pause every open, Pause at my limit, Lock at my limit and Just remind me. With Pause every open, you also choose when it pauses for that app: every open, smart timing or a time budget. In the browser, each site gets the same choices and timing. The global "When to pause" setting is gone from settings and now only sets the default for new apps.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'Insights: week free, month with Plus',
		summary:
			'Day and week insights are free on iPhone, Android and Chrome. Month insights are part of Respite Plus.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'A look at Plus, only when it helps',
		summary:
			'On the free plan, Respite can now show you what Plus adds: your month calendar blurred behind "You kept X of Y days", a card on Home when the same app\'s time added up on another device such as your laptop, and a one-time receipt on day 14 that you can share as an image. At most one a week, never during a pause, and dismissing one hides it for 30 days.',
		platforms: ['iPhone', 'Android'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'A Reels and Shorts card on Home',
		summary:
			'When a Reels or Shorts app is installed, Home shows a card with today\'s minutes in those apps and a Limit button that opens the Reels and Shorts page.',
		platforms: ['Android'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'Calmer pauses, with motion',
		summary:
			'The pause and the lock screen now show a short animation above one line of text, such as a breathing circle on the launch pause. On Android and Chrome, the Reels block and the time budget get one too. It follows light and dark, and with Reduce Motion on you see a still frame instead. On iPhone the shield shows a still frame.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-12-14',
		title: 'Limits on your other devices, by name',
		summary:
			'Limits and pauses in the browser now lists the apps limited on your other devices by name, read-only, with a note that limits count across devices.',
		platforms: ['Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-19',
		title: 'Tell Respite who it is for',
		summary:
			'Respite can now ask who it is for: your studies, work or family. You can skip it, and change or clear your answer any time in the "Who is Respite for?" row in settings.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-18',
		title: 'Focus sessions and unblocks from your AI',
		summary:
			'With Respite Plus, your connected AI can start a focus session for you, and you can approve its request to end one early or to unblock an app for a few minutes. An unblock lifts only that app\'s launch pause and daily limit, never a schedule or a focus session. With strict mode on, an AI unblock lifts nothing.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-18',
		title: '10 more minutes, then locked again',
		summary:
			'When an app is locked for the day, "Continue anyway" now gives you 10 more minutes, and the app locks again afterwards. With strict mode on, the option is hidden.',
		platforms: ['iPhone'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-11',
		title: 'Pause history',
		summary:
			'Insights now has a Pause history that lists your recent pauses and what you chose at each one, such as walking away or continuing, grouped by day. On iPhone and Android, a snooze also shows how long it lasted.',
		platforms: ['Android', 'iPhone', 'Chrome'],
		link: '/blog/pause-history/',
		draft: true,
	},
	{
		date: '2026-11-11',
		title: 'Say why you continued',
		summary:
			'When you continue past a pause, you can say why: a task, a break or habit. Your own AI can read those reasons through Respite Plus, to help you spot patterns.',
		platforms: ['Android', 'iPhone', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-11',
		title: '5 minutes left',
		summary:
			'On iPhone, Respite now sends a calm "5 minutes left" notification shortly before an app, site or category locks or pauses for the day. You can switch it off in You, then Notifications.',
		platforms: ['iPhone'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-11',
		title: 'Pause messages from your AI',
		summary:
			'With Respite Plus, your connected AI can add short messages that appear on your launch pause as "A note from" your AI, and you can remove them in Connected AI.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-10',
		title: 'Badge and quest art, and real app icons',
		summary:
			'Badges, quests, the weekly chest and celebrations now have illustrated art on Android, iPhone and Chrome. In Insights, iPhone shows each app\'s own icon, and Chrome shows a site\'s icon when your browser already has it.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-10',
		title: 'See how often you walked away',
		summary:
			'Insights now has a card like "You walked away 12 times from Instagram in the last 7 days", so you can see your pauses working.',
		platforms: ['Android', 'iPhone', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-09',
		title: 'Setup that gets your pauses working',
		summary:
			'Setting up Respite now asks for the permissions pauses need right after Welcome, says why, and lets you choose Not now; Home asks again later. The steps and words are the same on iPhone, Android and Chrome.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/download/',
		draft: true,
	},
	{
		date: '2026-11-03',
		title: 'Let your AI make your limits stricter',
		summary:
			'Opt in when you connect Claude, ChatGPT or Cursor and your AI can lower a limit or add a schedule, applied at once. Raising or removing a limit, or removing a schedule, becomes a request you approve in the Respite app (the Connected AI screen is arriving in app updates). Every change is logged, and your AI can undo its own. Respite Plus.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/blog/let-ai-change-your-limits/',
	},
	{
		date: '2026-11-03',
		title: 'Privacy policies updated',
		summary:
			'Our iPhone, Android and browser privacy policies now cover connecting an AI app you choose, and correct earlier wording on analytics and crash reports, sign-in, sync, purchases, and rewards, friends and leagues.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/privacy/',
	},
	{
		date: '2026-11-03',
		title: 'Bring your own AI',
		summary:
			'Connect Claude, ChatGPT or Cursor to your Respite account with MCP and ask about your real usage, insights, limits, interruptions and progress. Respite Plus.',
		platforms: ['iPhone', 'Android', 'Chrome'],
		link: '/blog/bring-your-own-ai-to-respite/',
	},
	{
		date: '2026-11-03',
		title: 'Sign-in and sync in the browser extension',
		summary:
			'One account across Android, iPhone and the browser. Sign in with Google or Apple, sync your limits and history, and use Respite Plus in the extension. A free account syncs one device; Plus syncs them all.',
		platforms: ['Chrome'],
		link: '/blog/one-respite-account-phone-and-browser/',
	},
	{
		date: '2026-11-03',
		title: 'Respite Plus',
		summary:
			'An optional upgrade with sync across all your devices, unlimited schedules, focus sessions longer than 25 minutes and richer insights, plus a Live Activity and Control Center control on iPhone. Respite itself stays free.',
		platforms: ['iPhone', 'Android'],
		link: '/blog/respite-plus-whats-included/',
	},
	{
		date: '2026-11-03',
		title: 'Acorns, quests and leagues',
		summary:
			'A free game layer: earn acorns for days kept within your limits, finish daily quests, shop for Biscuit and your garden, protect your streak with freezes, and join optional friends boards and weekly leagues.',
		platforms: ['iPhone', 'Android'],
		link: '/blog/introducing-acorns-quests-and-leagues/',
	},
];

/** Entries to show: drafts only appear when running `astro dev`. Newest first. */
export function getChangelog(): ChangelogEntry[] {
	return changelog
		.filter((entry) => import.meta.env.DEV || !entry.draft)
		.map((entry, index) => ({ entry, index }))
		.sort((a, b) => (a.entry.date < b.entry.date ? 1 : a.entry.date > b.entry.date ? -1 : a.index - b.index))
		.map(({ entry }) => entry);
}
