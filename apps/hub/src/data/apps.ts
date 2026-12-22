/** How the hub talks about an app's availability and where to get it. */
import type { App } from '@intently/registry';

/** A short, true status line, or null when the app is out and its store buttons say enough. */
export function statusLabel(app: App): string | null {
	if (app.status === 'live') return null;
	if (app.status === 'soon') return 'In the workshop';
	return app.platforms.includes('Android') ? 'On Google Play soon' : 'On the App Store soon';
}

export type Store = keyof App['stores'];

/** Every store the app is really in. The page puts the visitor's own first (components/Doors.astro). */
export function stores(app: App): { how: string; where: string; href: string; on: Store }[] {
	const out: { how: string; where: string; href: string; on: Store }[] = [];
	if (app.stores.play) out.push({ how: 'Get it on', where: 'Google Play', href: app.stores.play, on: 'play' });
	if (app.stores.appStore) out.push({ how: 'Download on the', where: 'App Store', href: app.stores.appStore, on: 'appStore' });
	if (app.stores.chrome) out.push({ how: 'Add to', where: 'Chrome', href: app.stores.chrome, on: 'chrome' });
	if (app.stores.firefox) out.push({ how: 'Add to', where: 'Firefox', href: app.stores.firefox, on: 'firefox' });
	return out;
}

export const siteUrl = (app: App) => `https://${app.host}`;

/**
 * The data-cta id for links to an app's site or stores, counted as GA4 cta_click by the script in
 * layouts/Base.astro. Only Respite is measured for now. Never add UTMs to these links: the hub and
 * respite.liveintently.app share one GA4 stream and one session (docs/utm.md).
 */
export const ctaFor = (app: App): string | undefined => (app.id === 'respite' ? 'respite_card' : undefined);

/** "Respite", "Loop and Respite", "A, B and C". */
export function names(apps: App[]): string {
	const n = apps.map((a) => a.name);
	return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}
