import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datedSitemap, datePages, sitemapPaths, words } from './page-dates.ts';

const page = (main: string, { title = 'Al-Kahf', script = 'a.js', header = 'Menu' } = {}) =>
	`<html><head><title>${title}</title><meta name="description" content="The Cave"><script src="${script}"></script></head>` +
	`<body><header>${header}</header><main class="x-${script}"><h1>${main}</h1><style>.a{}</style><svg><path d="M1"/></svg></main><footer>2026</footer></body></html>`;

test('a page is its title, description and main text, without markup', () => {
	assert.equal(words(page('110 ayahs')), 'Al-Kahf The Cave 110 ayahs');
});

test('a page keeps its date until its words change', () => {
	const first = datePages({ '/a/': page('one'), '/b/': page('two') }, { '/a/': { text: 'old', changed: '2026-11-01' } }, '2026-12-01');
	assert.deepEqual([first.dates['/a/'].changed, first.dates['/b/'].changed], ['2026-12-01', '2026-12-01']);

	const restyled = datePages({ '/a/': page('one', { script: 'b.js', header: 'New menu' }), '/b/': page('three') }, first.dates, '2026-12-29');
	assert.deepEqual([restyled.dates['/a/'].changed, restyled.dates['/b/'].changed], ['2026-12-01', '2026-12-29']);
	assert.deepEqual(restyled.tell, ['/b/']);
});

test('a change is told again for two weeks, in case the search engines refused it the first time', () => {
	const pages = { '/a/': page('one'), '/b/': page('two') };
	const { dates } = datePages(pages, 'none', '2026-11-01');
	const changed = datePages({ ...pages, '/a/': page('new') }, dates, '2026-12-01').dates;
	const later = (today: string) => datePages({ ...pages, '/a/': page('new') }, changed, today);
	assert.deepEqual(['2026-12-01', '2026-12-15', '2026-12-16'].map((day) => later(day).tell), [['/a/'], ['/a/'], []]);
	assert.equal(later('2026-12-15').dates['/a/'].changed, '2026-12-01');
});

test('a new title is a change', () => {
	const { dates } = datePages({ '/a/': page('one') }, 'none', '2026-12-01');
	assert.deepEqual(datePages({ '/a/': page('one', { title: 'The Cave' }) }, dates, '2026-12-29').tell, ['/a/']);
});

test('the first time every page is told and none gets a made-up date', () => {
	const { dates, tell } = datePages({ '/a/': page('one'), '/b/': page('two') }, 'none', '2026-12-29');
	assert.deepEqual(tell, ['/a/', '/b/']);
	assert.deepEqual(Object.values(dates).map((d) => d.changed), [null, null]);
});

test('when the live site does not answer nothing is told and no date is made up', () => {
	const { dates, tell } = datePages({ '/a/': page('one') }, 'unknown', '2026-12-29');
	assert.deepEqual([tell, dates['/a/'].changed], [[], null]);
});

test('a page that is gone is told', () => {
	const { dates } = datePages({ '/a/': page('one'), '/b/': page('two') }, 'none', '2026-12-01');
	assert.deepEqual(datePages({ '/a/': page('one') }, dates, '2026-12-29').tell, ['/b/']);
});

test('the sitemap gets the dates that are known', () => {
	const sitemap = '<urlset><url><loc>https://q.test/a/</loc><lastmod>2020-01-01</lastmod></url><url><loc>https://q.test/b/</loc></url></urlset>';
	assert.deepEqual(sitemapPaths(sitemap), ['/a/', '/b/']);
	const dates = { '/a/': { text: 'x', changed: null }, '/b/': { text: 'y', changed: '2026-12-29' } };
	assert.equal(datedSitemap(sitemap, dates), '<urlset><url><loc>https://q.test/a/</loc></url><url><loc>https://q.test/b/</loc><lastmod>2026-12-29</lastmod></url></urlset>');
});
