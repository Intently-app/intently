/** What the pages ask the network for, beyond themselves: Google Analytics on the real site only, and no preloads that Cloudflare would refuse. */
import { test, expect, type Page } from '@playwright/test';
import { keepLive, noAnalytics, waitForWorld } from './helpers.ts';

const GOOGLE = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;

function googleRequests(page: Page): string[] {
	const seen: string[] = [];
	page.on('request', (r) => GOOGLE.test(r.url()) && seen.push(r.url()));
	return seen;
}

test.beforeEach(async ({ page }) => {
	await noAnalytics(page);
});

test('nothing is sent to Google from a local server or a preview', async ({ page }) => {
	const seen = googleRequests(page);
	for (const path of ['/', '/time/', '/about/']) {
		await page.goto(path);
		await page.waitForLoadState('load');
	}
	expect(seen).toEqual([]);
});

test('liveintently.app itself loads the Google tag', async ({ page, baseURL }) => {
	// The local build, under the real name.
	await page.route('https://liveintently.app/**', async (route) => {
		const url = new URL(route.request().url());
		await route.fulfill({ response: await route.fetch({ url: baseURL + url.pathname + url.search }) });
	});
	const seen = googleRequests(page);
	await page.goto('https://liveintently.app/about/');
	await expect.poll(() => seen).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-40F2MVBEQE']);
	// The favicon may still be on its way: nobody is waiting for it.
	await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('pages bring their own, empty, speculation rules, so Cloudflare adds none', async ({ request }) => {
	for (const path of ['/', '/time/', '/about/', '/legal/privacy/']) {
		expect((await request.get(path)).headers()['speculation-rules'], path).toBe('"data:application/speculationrules+json,{}"');
	}
});

test('reaching for a door and going through it asks for the hour once', async ({ page }) => {
	const asked: string[] = [];
	page.on('request', (r) => new URL(r.url()).pathname === '/time/' && asked.push(r.resourceType()));
	await keepLive(page);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');
	const door = page.locator('a[data-step-inside="time"]').first();
	await door.scrollIntoViewIfNeeded();
	await door.focus();
	await door.dispatchEvent('pointerover', { bubbles: true });
	await page.waitForTimeout(300);
	expect(asked).toEqual([]);
	await expect(page.locator('link[rel="prefetch"]')).toHaveCount(0);
	await door.click();
	await page.waitForURL('**/time/', { timeout: 30_000 });
	expect(asked).toEqual(['document']);
});
