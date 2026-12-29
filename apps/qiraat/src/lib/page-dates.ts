/**
 * When each page last changed. A page has changed when its words have: its title, its description or the text in its
 * main part. A new header, footer, style or script changes no page.
 *
 * The site carries these dates itself, as `/page-dates.json`: the next build reads them from the live site and keeps
 * the date of every page that says the same.
 */
import { createHash } from 'node:crypto';

/** By path: what the page says, as a fingerprint, and the day it last changed; null while that isn't known. */
export type PageDates = Record<string, { text: string; changed: string | null }>;

const TOLD_AGAIN_FOR = 14 * 24 * 60 * 60 * 1000;

/** What a page says, without its markup. */
export function words(html: string): string {
	const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '';
	const description = /<meta name="description" content="([^"]*)"/i.exec(html)?.[1] ?? '';
	const main = /<main[^>]*>([\s\S]*)<\/main>/i.exec(html)?.[1] ?? /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
	const text = main.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ');
	return [title, description, text].join(' ').replace(/\s+/g, ' ').trim();
}

export const fingerprint = (html: string): string => createHash('sha256').update(words(html)).digest('hex').slice(0, 16);

/**
 * The dates of `pages` (their HTML by path) on `today`, and the paths to tell search engines about: what changed since
 * the last deploy, and once more what changed in the two weeks before. The dates are live before the search engines
 * have taken the message, so a page they refused can't be told from one they took.
 *
 * `live` is what the live site says: its dates, 'none' when it has no dates yet, or 'unknown' when it didn't answer.
 * With 'none' every page is told and with 'unknown' none is; in both nobody knows since when a page has said what it
 * says, so no date is made up.
 */
export function datePages(pages: Record<string, string>, live: PageDates | 'none' | 'unknown', today: string): { dates: PageDates; tell: string[] } {
	const dates: PageDates = {};
	const tell: string[] = [];
	for (const [path, html] of Object.entries(pages)) {
		const text = fingerprint(html);
		if (typeof live === 'string') {
			dates[path] = { text, changed: null };
			if (live === 'none') tell.push(path);
		} else if (live[path]?.text === text) {
			const { changed } = live[path];
			dates[path] = { text, changed };
			if (changed && Date.parse(today) - Date.parse(changed) <= TOLD_AGAIN_FOR) tell.push(path);
		} else {
			dates[path] = { text, changed: today };
			tell.push(path);
		}
	}
	// A page that is gone is told too, so it leaves the results.
	if (typeof live !== 'string') tell.push(...Object.keys(live).filter((path) => !(path in pages)));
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
