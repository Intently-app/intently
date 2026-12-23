/**
 * Without the live planet, the day still reads: reduced motion, ?world=static, no WebGL2, and no
 * JavaScript at all each get a picture of every place and every word.
 */
import { test, expect, type Page } from '@playwright/test';
import { SCENES } from '@intently/day/world/scenes';
import { CHAPTERS } from '../../src/data/chapters.ts';
import { collectErrors, expectNoHorizontalScroll, isMobile, keepLive, noAnalytics, scrollToScene, wordsOpacity } from './helpers.ts';

async function expectStaticDay(page: Page, tall: boolean) {
	await expect(page.locator('canvas.world')).toHaveCount(0);
	await expect(page.locator('html')).not.toHaveClass(/world-live/);
	for (const s of SCENES) {
		const scene = page.locator(`[data-scene="${s.id}"]`);
		await scene.scrollIntoViewIfNeeded();
		await expect(scene.locator('.words')).toHaveCSS('opacity', '1');
		// The end of the day is only its sky, with the logo and its lights on it.
		if (s.id === 'finale') continue;
		const img = scene.locator('.land img');
		await expect(img).toBeVisible();
		await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), { message: `${s.id} picture loads` }).toBe(true);
		const src = await img.evaluate((i: HTMLImageElement) => i.currentSrc);
		expect(src, `${s.id} picks the ${tall ? 'tall' : 'wide'} picture`).toMatch(tall ? /-tall\.[\w-]+\.(avif|webp)$/ : /-wide\.[\w-]+\.(avif|webp)$/);
	}
}

for (const [what, file] of [['the walk', 'boot'], ['a part of the walk', 'shots']]) {
	test(`the script for ${what} never arrives: every picture and word is there`, async ({ page }) => {
		await noAnalytics(page);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		const errors: string[] = [];
		page.on('pageerror', (e) => errors.push(e.message));
		let cut = 0;
		await page.route(new RegExp(`/_astro/${file}\\.[^/]+\\.js`), (r) => (cut++, r.abort()));
		await page.goto('/');
		await expect(page.locator('html')).not.toHaveClass(/\bwalk\b/, { timeout: 4000 });
		test.skip(cut === 0, 'this browser never asks for it');
		await expectStaticDay(page, await page.evaluate(() => innerWidth / innerHeight <= 0.9));
		expect(errors).toEqual([]);
	});
}

test('the planet itself never arrives: the walk goes on over the pictures', async ({ page }) => {
	await noAnalytics(page);
	await keepLive(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.route(/\/_astro\/run\.[^/]+\.js/, (r) => r.abort());
	await page.goto('/');
	for (const i of [0, 2, 7]) {
		await scrollToScene(page, i);
		const scene = page.locator('[data-scene]').nth(i);
		await expect.poll(() => wordsOpacity(page, i)).toBeGreaterThan(0.9);
		const img = scene.locator('.land img');
		await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
		await expect(scene.locator('.land')).toHaveCSS('opacity', '1');
	}
	await expect(page.locator('canvas.world')).toHaveCount(0);
});

test('reduced motion: the static day, every picture and every word', async ({ page }, info) => {
	await noAnalytics(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const errors = collectErrors(page);
	await page.goto('/');
	const tall = await page.evaluate(() => innerWidth / innerHeight <= 0.9);
	expect(tall, 'phones and portrait tablets get the tall compositions').toBe(isMobile(info));
	await expectStaticDay(page, tall);
	await expectNoHorizontalScroll(page);
	expect(errors).toEqual([]);
});

test('?world=static keeps the static day even when motion is fine', async ({ page }) => {
	await noAnalytics(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.goto('/?world=static');
	await page.waitForTimeout(1500);
	await expectStaticDay(page, await page.evaluate(() => innerWidth / innerHeight <= 0.9));
});

test('without WebGL2 the page falls back quietly', async ({ page }) => {
	await noAnalytics(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.addInitScript(() => {
		const get = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
			if (type === 'webgl2') return null;
			return (get as (...a: unknown[]) => unknown).call(this, type, ...rest);
		} as typeof get;
	});
	const errors = collectErrors(page);
	await page.goto('/');
	await page.waitForTimeout(1500);
	await expectStaticDay(page, await page.evaluate(() => innerWidth / innerHeight <= 0.9));
	expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('the home page still tells the whole day', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByRole('heading', { level: 1, name: 'Most days just happen.' })).toBeVisible();
		for (const c of CHAPTERS) await expect(page.getByRole('heading', { level: 2, name: c.title })).toBeAttached();
		await expect(page.locator('[data-scene="prologue"] .land img')).toBeVisible();
		await expectNoHorizontalScroll(page);
	});

	test('hour pages show the worked example, the app and the thought', async ({ page }) => {
		for (const c of CHAPTERS) {
			await page.goto(c.path);
			await expect(page.getByRole('heading', { level: 1, name: c.deeper })).toBeVisible();
			await expect(page.locator('.act-do .no-js-only')).toHaveText(c.feel.example);
			await expect(page.locator(`[data-piece="${c.apps[0].id}"]`)).toBeVisible();
			await expect(page.getByRole('heading', { level: 2, name: c.inside.title })).toBeVisible();
			await expect(page.getByRole('heading', { level: 2, name: c.title })).toBeVisible();
			for (const el of await page.locator('.needs-js').all()) await expect(el).toBeHidden();
		}
	});
});

// When the hour can't be one pinned screen, the act's scene is as tall as its words need, and leaves the
// figure room below them: words never run over the figure, or past the end of the landscape.
for (const size of [{ width: 375, height: 553 }, { width: 320, height: 568 }, { width: 667, height: 375 }]) {
	test(`the words keep clear of the figure at ${size.width}×${size.height}`, async ({ page }, info) => {
		test.skip(!['desktop-chrome', 'desktop-safari'].includes(info.project.name), 'the sizes are set here: one Chromium and one WebKit');
		await page.setViewportSize(size);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		for (const c of CHAPTERS) {
			await page.goto(c.path);
			const at = await page.evaluate(() => {
				const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
				return { land: box('.view .land').bottom, act: box('.beat.act').bottom, words: box('.act-do').bottom, app: box('.beat.app').top, sideways: document.documentElement.scrollWidth - innerWidth };
			});
			expect(Math.abs(at.land - at.act), `${c.id}: the scene ends with its part`).toBeLessThan(2);
			expect(at.app, `${c.id}: the app comes after it`).toBeGreaterThanOrEqual(at.act - 1);
			expect(at.act - at.words, `${c.id}: room for the figure`).toBeGreaterThan(200);
			expect(at.sideways, c.id).toBeLessThanOrEqual(0);
		}
	});
}
