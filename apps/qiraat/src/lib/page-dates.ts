/**
 * When each page last changed. A page has changed when its words have: its title, its description or the text in its
 * main part. A new header, footer, style or script changes no page.
 *
 * The site carries these dates itself, as `/page-dates.json`: the next build reads them from the live site and keeps
 * the date of every page that says the same.
 */
import { createHash } from 'node:crypto';

/**
 * By path: what the page says, as a fingerprint, and the day it last changed; null while that isn't known. `told` is
 * the day search engines were first told, until they are told once more.
 */
export type PageDates = Record<string, { text: string; changed: string | null; told?: string }>;

/** What a page says, without its markup. */
export function words(html: string): string {
	const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '';
	const description = /<meta name="description" content="([^"]*)"/i.exec(html)?.[1] ?? '';
	const main = /<main[^>]*>([\s\S]*)<\/main>/i.exec(html)?.[1] ?? /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
	const text = main.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
	return [title, description, text].join(' ').replace(/\s+/g, ' ').trim();
}

export const fingerprint = (html: string): string => createHash('sha256').update(words(html)).digest('hex').slice(0, 16);

/** What a page says that is gone: it is told too, so it leaves the results. */
const GONE = 'gone';

/**
 * The dates of `pages` (their HTML by path) on `today`, and the paths to tell search engines about.
 *
 * These dates are live before the search engines have taken the message, so nobody can see here whether they did. A
 * change is therefore told twice: with its own deploy, and with the first one on a later day. Not more often, because
 * they turn away a site that keeps sending what they know.
 *
 * `live` is what the live site says: its dates, 'none' when it has no dates yet, or 'unknown' when it didn't answer.
 * With 'none' every page is told, without a date: nobody knows since when it has said what it says. With 'unknown'
 * there is nothing to go by, so there are no dates and nothing is told.
 */
export function datePages(pages: Record<string, string>, live: PageDates | 'none' | 'unknown', today: string): { dates: PageDates; tell: string[] } {
	const dates: PageDates = {};
	const tell: string[] = [];
	if (live === 'unknown') return { dates, tell };
	const known = live === 'none' ? {} : live;
	for (const path of new Set([...Object.keys(pages), ...Object.keys(known)])) {
		const text = path in pages ? fingerprint(pages[path]) : GONE;
		const before = known[path];
		if (before?.text !== text) {
			dates[path] = { text, changed: live === 'none' ? null : today, told: today };
			tell.push(path);
		} else if (before.told && before.told < today) {
			if (text !== GONE) dates[path] = { text, changed: before.changed };
			tell.push(path);
		} else {
			dates[path] = before;
		}
	}
	return { dates, tell };
}

/** The paths a sitemap lists. */
export const sitemapPaths = (sitemap: string): string[] => [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);

/** The sitemap with each page's date, where it is known. */
export const datedSitemap = (sitemap: string, dates: PageDates): string =>
	sitemap.replace(/<loc>([^<]+)<\/loc>(<lastmod>[^<]*<\/lastmod>)?/g, (_, url: string) => {
		const changed = dates[new URL(url).pathname]?.changed;
		return `<loc>${url}</loc>${changed ? `<lastmod>${changed}</lastmod>` : ''}`;
	});
