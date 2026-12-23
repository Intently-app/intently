/**
 * The app sites that open inside their hour (@intently/day site/HourLanding), and the way back to the
 * day on the ones with a design of their own. The built sites are served here from apps/<app>/dist
 * under their real hosts; build them first, otherwise these skip.
 */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { app } from '@intently/registry';
import { HOURS, hourOf } from '@intently/day/hours';
import { collectErrors, expectNoHorizontalScroll, isBuilt, isChromium, keepLive, noAnalytics, serveSite } from './helpers.ts';

const IN_THE_HOUR = ['loop', 'paceshift', 'twohearts', 'mirror'];
const OWN_DESIGN = ['respite', 'hisab', 'qiraat'];
async function serve(page: Page, id: string) {
	await serveSite(page, id);
	// The studio's mark in the footer comes from the hub; nothing else leaves in tests.
	await page.route(/^https:\/\/liveintently\.app\/brand\//, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
	await noAnalytics(page);
}

test.beforeEach(() => {
	const missing = [...IN_THE_HOUR, ...OWN_DESIGN].filter((id) => !isBuilt(id));
	test.skip(missing.length > 0, `build first: ${missing.join(', ')}`);
});

for (const id of IN_THE_HOUR) {
	const a = app(id);
	const h = hourOf(id);

	test(`${id} opens in its own hour, and says what it is`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const errors = collectErrors(page);
		await serve(page, id);
		await page.goto(`https://${a.host}/`);
		await expect(page.locator('html')).toHaveAttribute('data-sky', h.sky);
		await expect(page.locator('h1')).toHaveCount(1);
		await expect(page.locator('h1')).toBeInViewport();
		// The hour's landscape, and the same working piece the hub shows.
		await expect.poll(() => page.locator('.land img').first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
		await expect(page.locator(`[data-piece="${id}"]`)).toBeVisible();
		// The first button is on the first screen.
		await expect(page.locator('.ctas .button').first()).toBeInViewport({ ratio: 1 });
		await expect(page.locator('.when a')).toHaveAttribute('href', `https://liveintently.app${h.path}`);
		// The whole day is the way back, with this hour marked.
		const strip = page.getByRole('navigation', { name: 'The Intently day' }).locator('a');
		await expect(strip).toHaveCount(HOURS.length);
		for (const [i, x] of HOURS.entries()) await expect(strip.nth(i)).toHaveAttribute('href', `https://liveintently.app${x.path}`);
		await expect(strip.and(page.locator('[aria-current="location"]'))).toHaveAttribute('href', `https://liveintently.app${h.path}`);
		await expectNoHorizontalScroll(page);
		expect(errors).toEqual([]);
	});

	test(`${id}: axe`, async ({ page }, info) => {
		test.skip(!['desktop-chrome', 'iphone'].includes(info.project.name), 'one desktop and one phone layout is enough');
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await serve(page, id);
		await page.goto(`https://${a.host}/`);
		const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
		const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
		expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`)).toEqual([]);
	});

	test(`${id}: the scene comes alive`, async ({ page }, info) => {
		test.skip(!isChromium(info), 'the live scene needs WebGL2');
		test.setTimeout(90_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		const errors = collectErrors(page);
		await keepLive(page);
		await serve(page, id);
		await page.goto(`https://${a.host}/`);
		await expect(page.locator('html')).toHaveClass(/hero-live/, { timeout: 40_000 });
		await expect(page.locator('[data-hour-hero] canvas')).toHaveCount(1);
		await expect(page.locator('.land').first()).toBeHidden();
		expect(errors).toEqual([]);
	});

	test(`${id}: a link back carries its hour`, async ({ page }, info) => {
		test.skip(info.project.name !== 'desktop-chrome', 'one browser');
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await serve(page, id);
		await page.route(/^https:\/\/liveintently\.app\/[a-z]*\/?$/, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Intently</title>' }));
		await page.goto(`https://${a.host}/`);
		await page.locator('.when a').click();
		await page.waitForURL(/^https:\/\/liveintently\.app\//);
		expect(new URL(page.url()).pathname).toBe(h.path);
		expect(new URL(page.url()).hash).toBe(`#from=${id}.${h.id}`);
	});
}

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	for (const id of IN_THE_HOUR) {
		test(`${id} still says everything`, async ({ page }, info) => {
			test.skip(info.project.name !== 'desktop-chrome', 'one browser');
			await serve(page, id);
			await page.goto(`https://${app(id).host}/`);
			await expect(page.locator('h1')).toBeVisible();
			await expect(page.locator(`[data-piece="${id}"]`)).toBeVisible();
			// Nothing to press that wouldn't answer.
			for (const el of await page.locator('.piece .piece-js').all()) await expect(el).toBeHidden();
			await expect(page.locator('#features dt').first()).toBeVisible();
		});
	}
});

for (const id of OWN_DESIGN) {
	test(`${id}: whoever came from the day sees the way back to it, and nobody else`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await serve(page, id);
		const h = hourOf(id);
		const back = page.locator('[data-intently-back]');
		await page.goto(`https://${app(id).host}/`);
		await expect(back).toBeHidden();
		// The footer has it for everyone.
		await expect(page.locator(`footer a[href="https://liveintently.app${h.path}"]`)).toBeAttached();
		await page.goto(`https://${app(id).host}/`, { referer: 'https://liveintently.app/' });
		await expect(back).toBeVisible();
		await expect(back).toHaveAttribute('href', `https://liveintently.app${h.path}`);
		// It takes its own room: nothing the site offers is under it.
		const box = (await back.boundingBox())!;
		const covered = await page.locator('h1, header a, header button').evaluateAll((els, b) => els.filter((e) => {
			const r = e.getBoundingClientRect();
			return r.width > 0 && getComputedStyle(e).visibility !== 'hidden' && r.left < b.x + b.width && r.right > b.x && r.top < b.y + b.height - 1 && r.bottom > b.y + 1;
		}).map((e) => e.textContent?.trim().slice(0, 40)), box);
		expect(covered).toEqual([]);
		await expectNoHorizontalScroll(page);
	});
}
