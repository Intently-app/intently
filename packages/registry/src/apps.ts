/**
 * Every app the Intently studio ships, in one place. The hub's app directory, each site's
 * footer and the legal pages read from here, so a new app or a changed address is one edit.
 */
/** live: public in a store. review: submitted, listing not public yet. soon: in development. */
export type AppStatus = 'live' | 'review' | 'soon';

export interface StoreLinks {
	play?: string;
	appStore?: string;
	chrome?: string;
	firefox?: string;
}

export interface App {
	id: string;
	name: string;
	/** One line for cards and meta descriptions. */
	tagline: string;
	host: string;
	status: AppStatus;
	/** Per-app inbox on the apex, routed by Cloudflare Email Routing. */
	email: string;
	platforms: string[];
	stores: StoreLinks;
	/** Brand colour for cards and the app's site theme. */
	color: string;
	/**
	 * How the app's site finishes the flight from liveintently.app (packages/world): with the shared `mist`
	 * in its colour, or with something of its `own` (Respite's 3D phone after the mist, Hisab's ledger).
	 * Absent: links to it are plain links.
	 */
	arrival?: 'own' | 'mist';
	/** Square icon in the hub's public/icons/, or a monogram in the brand colour when absent. */
	icon?: string;
	/** Three short, true statements for the app's showcase row. */
	highlights?: string[];
	/** Hosts that should 301 to this app's site (old names). */
	aliases?: string[];
	/**
	 * The fragment of the app's schema.org SoftwareApplication `@id` on its own site, when it isn't
	 * `#app` (Respite's predates the convention). Read it through appSchemaId().
	 */
	schemaFragment?: string;
}

export const STUDIO = {
	name: 'Intently',
	host: 'liveintently.app',
	url: 'https://liveintently.app',
	email: 'support@liveintently.app',
	owner: 'MD Sadakat Hussain Fahad',
} as const;

export const APPS: App[] = [
	{
		id: 'respite',
		name: 'Respite',
		tagline: 'A short pause before the apps that eat your day.',
		host: 'respite.liveintently.app',
		status: 'live',
		// No per-app inbox yet (Email Routing needs a token scope); the studio inbox works today.
		email: 'support@liveintently.app',
		platforms: ['iOS', 'Android', 'Chrome', 'Firefox'],
		stores: {
			appStore: 'https://apps.apple.com/us/app/respite-screen-time-control/id6757760293',
			play: 'https://play.google.com/store/apps/details?id=dev.sadakat.thinkfaster',
			chrome: 'https://chromewebstore.google.com/detail/respite-screen-time-contr/acjndeeecacgplloeefjjhlnlpgnonop',
			firefox: 'https://addons.mozilla.org/firefox/addon/respite-screen-time-control/',
		},
		color: '#2F6079',
		arrival: 'own',
		icon: '/icons/respite.svg',
		schemaFragment: '#software',
		highlights: [
			'A short, kind pause before the apps you choose',
			'Daily limits and gentle timers, plus an app lock on iPhone',
			'On iPhone, Android, Chrome and Firefox; your history stays on your device',
		],
		// Former names redirect here: Pawse (Android, Chrome and Firefox), and InFocus before it.
		aliases: ['pawse.liveintently.app', 'infocus.liveintently.app'],
	},
	{
		id: 'qiraat',
		name: "Qira'at",
		tagline: 'The Quran on your phone and your watch, offline and in sync.',
		host: 'qiraat.liveintently.app',
		status: 'live',
		email: 'qiraat@liveintently.app',
		// Google Play since 2026-12-20 (one listing installs the phone and the Wear OS app), the App
		// Store since 2026-12-21.
		platforms: ['iOS', 'Android', 'Wear OS'],
		stores: {
			appStore: 'https://apps.apple.com/app/id6842373284',
			play: 'https://play.google.com/store/apps/details?id=dev.sadakat.qandeel',
		},
		color: '#195039',
		arrival: 'mist',
		icon: '/icons/qiraat.svg',
		highlights: [
			'Recitations and translations, downloaded for offline listening',
			'Android phone and Wear OS watch stay in sync',
			'No account, no analytics, no ads',
		],
		// Former names redirect here: Qandeel, and QIt before it.
		aliases: ['qandeel.liveintently.app', 'qit.liveintently.app'],
	},
	{
		id: 'loop',
		name: 'Loop',
		tagline: 'Fit recurring tasks into your week without the juggling.',
		host: 'loop.liveintently.app',
		status: 'review',
		email: 'loop@liveintently.app',
		platforms: ['Android'],
		stores: {},
		color: '#5B6CFF',
		arrival: 'mist',
		highlights: [
			'Recurring tasks placed into your free time automatically',
			'Reminders right when a task is due',
			'Everything stays on your phone',
		],
	},
	{
		id: 'mirror',
		name: 'Mirror',
		tagline: 'Find the hairstyles and looks that suit your face.',
		host: 'mirror.liveintently.app',
		status: 'soon',
		email: 'mirror@liveintently.app',
		platforms: ['Android', 'iOS'],
		stores: {},
		color: '#C2185B',
		arrival: 'mist',
	},
	{
		id: 'paceshift',
		name: 'PaceShift',
		tagline: 'Marathon training that adapts to how your runs actually go.',
		host: 'paceshift.liveintently.app',
		status: 'soon',
		email: 'paceshift@liveintently.app',
		platforms: ['Android', 'iOS'],
		stores: {},
		color: '#1E88E5',
		arrival: 'mist',
	},
	{
		id: 'twohearts',
		name: 'TwoHearts',
		tagline: 'One daily question for two people who love each other.',
		host: 'twohearts.liveintently.app',
		status: 'soon',
		email: 'twohearts@liveintently.app',
		platforms: ['Android', 'iOS'],
		stores: {},
		color: '#E53950',
		arrival: 'mist',
	},
	{
		id: 'hisab',
		name: 'Hisab',
		tagline: 'A ledger you fill in by talking to your AI, or by letting bank texts do it.',
		host: 'hisab.liveintently.app',
		status: 'soon',
		email: 'support@liveintently.app',
		platforms: ['Web', 'Android'],
		stores: {},
		color: '#2E9E5B',
		arrival: 'own',
	},
];

export function app(id: string): App {
	const found = APPS.find((a) => a.id === id);
	if (!found) throw new Error(`Unknown app id: ${id}`);
	return found;
}

/**
 * The schema.org `@id` of an app's SoftwareApplication, as its own site declares it. The hub and every
 * app site use this, so search engines and answer engines join them into one graph:
 * Intently (https://liveintently.app/#organization) publishes each app.
 */
export function appSchemaId(a: App): string {
	return `https://${a.host}/${a.schemaFragment ?? '#app'}`;
}
