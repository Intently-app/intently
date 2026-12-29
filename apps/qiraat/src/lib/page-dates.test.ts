import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datedSitemap, datePages, sitemapPaths, words } from './page-dates.ts';

const page = (main: string, { title = 'Al-Kahf', script = 'a.js', header = 'Menu' } = {}) =>
	`<html><head><title>${title}</title><meta name="description" content="The Cave"><script src="${script}"></script></head>` +
	`<body><header>${header}</header><main class="x-${script}"><h1>${main}</h1><style>.a{}</style><svg><path d="M1"/></svg></main><footer>2026</footer></body></html>`;

/** The dates of `pages` on a live site that has nothing left to tell. */
const settled = (pages: Record<string, string>) => datePages(pages, datePages(pages, 'none', '2026-10-01').dates, '2026-10-02').dates;

test('a page is its title, description and main text, without markup', () => {
	assert.equal(words(page('110 ayahs')), 'Al-Kahf The Cave 110 ayahs');
});

test('a page keeps its date until its words change', () => {
	const pages = { '/a/': page('one'), '/b/': page('two') };
	const first = datePages(pages, { '/a/': { text: 'old', changed: '2026-11-01' } }, '2026-12-01');
	assert.deepEqual([first.dates['/a/'].changed, first.dates['/b/'].changed], ['2026-12-01', '2026-12-01']);

	const { dates } = datePages(pages, first.dates, '2026-12-02');
	const restyled = datePages({ '/a/': page('one', { script: 'b.js', header: 'New menu' }), '/b/': page('three') }, dates, '2026-12-29');
	assert.deepEqual([restyled.dates['/a/'].changed, restyled.dates['/b/'].changed], ['2026-12-01', '2026-12-29']);
	assert.deepEqual(restyled.tell, ['/b/']);
});

test('a change is told once more, with the first deploy on a later day', () => {
	const old = { '/a/': page('one'), '/b/': page('two'), '/c/': page('three') };
	const now = { '/a/': page('new'), '/b/': page('two') };
	let live = settled(old);
	const told = ['2026-12-01', '2026-12-01', '2026-12-04', '2026-12-04', '2026-12-05'].map((day) => {
		const deploy = datePages(now, live, day);
		live = deploy.dates;
		return deploy.tell;
	});
	assert.deepEqual(told, [['/a/', '/c/'], [], ['/a/', '/c/'], [], []]);
	assert.deepEqual([live['/a/'].changed, Object.keys(live)], ['2026-12-01', ['/a/', '/b/']]);
});

test('the first whole list is told once more too, still without made-up dates', () => {
	const pages = { '/a/': page('one'), '/b/': page('two') };
	const first = datePages(pages, 'none', '2026-12-01');
	const second = datePages(pages, first.dates, '2026-12-02');
	assert.deepEqual([second.tell, datePages(pages, second.dates, '2026-12-03').tell], [['/a/', '/b/'], []]);
	assert.deepEqual(Object.values(second.dates).map((d) => d.changed), [null, null]);
});

test('a new title is a change', () => {
	assert.deepEqual(datePages({ '/a/': page('one', { title: 'The Cave' }) }, settled({ '/a/': page('one') }), '2026-12-29').tell, ['/a/']);
});

test('the first time every page is told and none gets a made-up date', () => {
	const { dates, tell } = datePages({ '/a/': page('one'), '/b/': page('two') }, 'none', '2026-12-29');
	assert.deepEqual(tell, ['/a/', '/b/']);
	assert.deepEqual(Object.values(dates).map((d) => d.changed), [null, null]);
});

test('when the live site does not answer nothing is told and no date is made up', () => {
	assert.deepEqual(datePages({ '/a/': page('one') }, 'unknown', '2026-12-29'), { dates: {}, tell: [] });
});

test('a page that is gone is told', () => {
	assert.deepEqual(datePages({ '/a/': page('one') }, settled({ '/a/': page('one'), '/b/': page('two') }), '2026-12-29').tell, ['/b/']);
});

test('the sitemap gets the dates that are known', () => {
	const sitemap = '<urlset><url><loc>https://q.test/a/</loc><lastmod>2020-01-01</lastmod></url><url><loc>https://q.test/b/</loc></url></urlset>';
	assert.deepEqual(sitemapPaths(sitemap), ['/a/', '/b/']);
	const dates = { '/a/': { text: 'x', changed: null }, '/b/': { text: 'y', changed: '2026-12-29' } };
	assert.equal(datedSitemap(sitemap, dates), '<urlset><url><loc>https://q.test/a/</loc></url><url><loc>https://q.test/b/</loc><lastmod>2026-12-29</lastmod></url></urlset>');
});
