/**
 * After each build: gives the sitemap the day each page last changed, and writes which pages did for
 * `tell-search-engines.ts`. What counts as a change, and why the live site is asked: `src/lib/page-dates.ts`.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { datedSitemap, datePages, sitemapPaths, type PageDates } from '../src/lib/page-dates.ts';
import { thrice } from '../src/lib/thrice.ts';

// The Worker's own address: on the site's domain, the bot protection turns GitHub's runners away.
const LIVE = process.env.PAGE_DATES_URL ?? 'https://qiraat-site.fsadakathussain.workers.dev/page-dates.json';
const dist = new URL('../dist/', import.meta.url);

async function ask(): Promise<PageDates | 'none'> {
	const answer = await fetch(LIVE, { signal: AbortSignal.timeout(15_000) });
	if (answer.status === 404) return 'none';
	if (!answer.ok) throw new Error(`The live site answered ${answer.status}`);
	return (await answer.json()) as PageDates;
}

const live = await thrice(ask, 5_000).catch((error) => {
	console.warn(`${error}. The dates known so far are lost, and the next deploy tells search engines about every page.`);
	return 'unknown' as const;
});

const sitemaps = readdirSync(dist).filter((name) => /^sitemap-\d+\.xml$/.test(name));
const read = (name: string) => readFileSync(new URL(name, dist), 'utf8');
const paths = sitemaps.flatMap((name) => sitemapPaths(read(name)));
if (paths.length === 0) throw new Error('No pages in the sitemap');

const pages = Object.fromEntries(paths.map((path) => [path, read(`.${path}index.html`)]));
const { dates, tell } = datePages(pages, live, new Date().toISOString().slice(0, 10));

for (const name of sitemaps) writeFileSync(new URL(name, dist), datedSitemap(read(name), dates));
// Without this file the next build finds none, and tells every page: also those that changed in this one.
if (live !== 'unknown') writeFileSync(new URL('page-dates.json', dist), JSON.stringify(dates));
writeFileSync(new URL('../changed-pages.json', import.meta.url), JSON.stringify(tell));
console.log(`${paths.length} pages, ${tell.length} to tell search engines about after the deploy`);
