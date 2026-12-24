/** What a visit costs: the words and a picture first, the planet after them, and one hour at a time. */
import { test, expect, type Page } from '@playwright/test';
import { keepLive, noAnalytics, waitForWorld } from './helpers.ts';

/** Scripts, by when they were asked for: before the page had loaded, or after. Uncompressed. */
async function scripts(page: Page, path: string) {
	const sum = { first: 0, later: 0, early: [] as string[] };
	let loaded = false;
	const waits: Promise<void>[] = [];
	page.on('load', () => { loaded = true; });
	page.on('request', (req) => {
		if (loaded) return;
		if (/\/run\.[^/]+\.js|\.bin$/.test(req.url())) sum.early.push(req.url());
	});
	page.on('response', (res) => {
		if (res.request().resourceType() !== 'script') return;
		const when = loaded ? 'later' : 'first';
		waits.push(res.body().then((b) => { sum[when] += b.length; }, () => {}));
	});
	await page.goto(path, { waitUntil: 'load' });
	await page.waitForFunction(() => /world-live|hero-live/.test(document.documentElement.className), null, { timeout: 30_000 });
	await Promise.all(waits);
	return sum;
}

test.beforeEach(async ({ page }, info) => {
	test.skip(!['desktop-chrome', 'android'].includes(info.project.name), 'byte budgets: Chromium is enough');
	await noAnalytics(page);
	await keepLive(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
});

for (const [path, first] of [['/', 90_000], ['/time/', 60_000], ['/attention/', 60_000]] as const) {
	test(`${path}: a small page first, the planet after it`, async ({ page }) => {
		const got = await scripts(page, path);
		expect(got.first, 'scripts the page itself needs').toBeLessThan(first);
		expect(got.early, 'no 3D before the page has loaded').toEqual([]);
		expect(got.later, 'the planet, its first place and creature').toBeLessThan(800_000);
	});
}

test('on a slow line, whoever scrolls at once still gets the picture before the 3D', async ({ page }) => {
	for (const path of ['/', '/time/']) {
		const order: string[] = [];
		await page.route(/-(wide|tall|short)\.[^/]+\.(avif|webp)$/, async (route) => {
			await new Promise((done) => setTimeout(done, 2500));
			order.push('picture');
			await route.continue();
		});
		page.on('request', (r) => /\/(run|hero)\.[^/]+\.js|\.bin$/.test(r.url()) && order.push('3D'));
		await page.goto(path, { waitUntil: 'commit' });
		await page.locator('h1').first().waitFor();
		for (let i = 0; i < 6; i++) {
			await page.mouse.wheel(0, 60);
			await page.waitForTimeout(150);
		}
		await page.waitForFunction(() => /world-live|hero-live/.test(document.documentElement.className), null, { timeout: 30_000 });
		expect(order[0], `${path}: ${order.join(', ')}`).toBe('picture');
		expect(order, path).toContain('3D');
		await page.unrouteAll({ behavior: 'ignoreErrors' });
		await noAnalytics(page);
		page.removeAllListeners('request');
	}
});

test('with the planet live, pictures further down are never downloaded', async ({ page }) => {
	const pictures: string[] = [];
	page.on('request', (r) => /-(wide|tall|short)\.[^/]+\.(avif|webp)$/.test(r.url()) && pictures.push(r.url()));
	await page.goto('/');
	expect(await waitForWorld(page)).toBe(true);
	await page.waitForTimeout(1000);
	for (let i = 0; i < 6; i++) {
		await page.mouse.wheel(0, 1500);
		await page.waitForTimeout(150);
	}
	// The first scenes may be fetched before the planet is there; nothing past them.
	expect(pictures.filter((u) => !/\/(prologue|time)-/.test(u))).toEqual([]);
});

test('nothing moves under the visitor while the page loads', async ({ page }) => {
	for (const path of ['/', '/time/']) {
		await page.addInitScript(() => {
			const w = window as unknown as { __shift: number };
			w.__shift = 0;
			new PerformanceObserver((l) => l.getEntries().forEach((e) => { w.__shift += (e as PerformanceEntry & { value: number }).value; })).observe({ type: 'layout-shift', buffered: true });
		});
		await page.goto(path);
		await page.waitForFunction(() => /world-live|hero-live/.test(document.documentElement.className), null, { timeout: 30_000 });
		expect(await page.evaluate(() => (window as unknown as { __shift: number }).__shift), path).toBeLessThan(0.05);
	}
});
