/**
 * The live planet on the home page: it takes over from the picture, follows the scroll through the
 * whole day, and keeps working when the visitor scrolls back up. Runs on every device project.
 */
import { test, expect } from '@playwright/test';
import { SCENES } from '@intently/day/scenes';
import { SKY } from '@intently/day/sky';
import { CHAPTERS } from '../../src/data/chapters.ts';
import { collectErrors, gesture, isChromium, isMobile, keepLive, noAnalytics, scrollToScene, waitForWorld, wordsOpacity, world } from './helpers.ts';

test.use({ reducedMotion: 'no-preference' });

test.beforeEach(async ({ page }) => {
	await noAnalytics(page);
	await keepLive(page);
});

test('the planet takes over from the picture, or the pictures stay', async ({ page }, info) => {
	const errors = collectErrors(page);
	await page.goto('/');
	const live = await waitForWorld(page);
	if (isChromium(info)) expect(live, 'Chromium has WebGL2: the world should run').toBe(true);
	if (live) {
		await expect(page.locator('html')).toHaveClass(/world-live/);
		await expect(page.locator('canvas.world')).toHaveCount(1);
		// The pictures fade, and then they are gone (so further ones are never fetched).
		await expect(page.locator('[data-scene="time"] .still')).toBeHidden();
		await expect(page.locator('[data-scene="prologue"] .still')).toBeHidden();
	} else {
		await expect(page.locator('canvas.world')).toHaveCount(0);
		await expect(page.locator('[data-scene="prologue"] .land img')).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test('the footer is the end of the page: nothing of the place shows below it', async ({ page }) => {
	for (const path of ['/', '/time/']) {
		await page.goto(path);
		await waitForWorld(page);
		// The dive adds its line for screen readers to the end of the page.
		await expect(page.locator('body > .visually-hidden')).toHaveCount(1);
		expect(await page.evaluate(() => document.documentElement.scrollHeight - Math.round(document.querySelector('.site-footer')!.getBoundingClientRect().bottom + scrollY)), path).toBeLessThanOrEqual(0);
	}
});

// Headless browsers draw the world in software (no GPU), so a full journey is slow: allow it time.
test('walks through the whole day and back, with the right light and words at every hour', async ({ page }) => {
	test.setTimeout(240_000);
	const errors = collectErrors(page);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');

	const visit = async (i: number) => {
		await scrollToScene(page, i);
		await expect.poll(async () => (await world(page))?.scene, { message: `scene ${SCENES[i].id}` }).toBe(SCENES[i].id);
		await expect.poll(async () => (await world(page))?.zenith, { message: `light at ${SCENES[i].id}` }).toBe(SKY[SCENES[i].sky].zenith);
		await expect.poll(async () => { const w = (await world(page))!; return i === 0 || i === 8 ? w.out : w.out + Math.abs(w.hour - i); }, { message: `standing at ${SCENES[i].id}` }).toBe(i === 0 || i === 8 ? 1 : 0);
		await expect.poll(() => wordsOpacity(page, i), { message: `words of ${SCENES[i].id}` }).toBeGreaterThan(0.9);
		const heading = page.locator(`[data-scene="${SCENES[i].id}"] .words :is(h1, h2)`).first();
		const box = (await heading.boundingBox())!;
		expect(box.y, 'heading on screen').toBeGreaterThanOrEqual(0);
		expect(box.y, 'heading in the upper half').toBeLessThan(page.viewportSize()!.height / 2);
		for (const j of [i - 1, i + 1]) {
			if (j >= 0 && j < SCENES.length) expect(await wordsOpacity(page, j), `neighbour ${SCENES[j].id} hidden`).toBeLessThan(0.1);
		}
	};

	for (let i = 0; i < SCENES.length; i++) await visit(i);
	for (let i = SCENES.length - 1; i >= 0; i--) await visit(i);

	await expect(page.locator('html')).toHaveClass(/world-live/);
	const before = (await world(page))!.frames;
	await page.mouse.move(10, 10);
	await expect.poll(async () => (await world(page))!.frames, { message: 'still drawing at the top' }).toBeGreaterThan(before);
	expect(errors).toEqual([]);
});

test('real scrolling to the end and back up keeps the world alive (wheel, or touch on phones)', async ({ page }, info) => {
	test.setTimeout(240_000);
	const errors = collectErrors(page);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');

	const height = await page.evaluate(() => document.documentElement.scrollHeight);
	for (let y = 0; y < height; y += 900) {
		await gesture(page, info, 900);
		await page.waitForTimeout(80);
	}
	await expect.poll(() => page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 4), { timeout: 15_000 }).toBe(true);
	await expect.poll(async () => (await world(page))!.resting, { message: 'rests under the app list' }).toBe(true);

	for (let y = height; y > 0; y -= 900) {
		await gesture(page, info, -900);
		await page.waitForTimeout(80);
	}
	await expect.poll(() => page.evaluate(() => scrollY), { timeout: 15_000 }).toBeLessThan(10);
	await expect.poll(async () => (await world(page))?.scene).toBe('prologue');
	await expect(page.locator('html')).toHaveClass(/world-live/);
	await expect(page.locator('canvas.world')).toHaveCount(1);
	await expect.poll(() => wordsOpacity(page, 0)).toBeGreaterThan(0.9);
	const before = (await world(page))!.frames;
	await expect.poll(async () => (await world(page))!.frames).toBeGreaterThan(before);
	expect(errors).toEqual([]);
});

test('the storyteller says how to begin, then speaks beside each creature when the visitor pauses', async ({ page }) => {
	test.setTimeout(180_000);
	const errors = collectErrors(page);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');
	const teller = page.locator('[data-storyteller]');
	await expect(teller).toHaveAttribute('aria-hidden', 'true');
	await expect(teller).toHaveClass(/\bon\b/, { timeout: 30_000 });
	await expect(teller).toHaveText('Scroll, and the day starts walking.');
	const vp = page.viewportSize()!;
	const inside = async () => {
		const box = (await teller.boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
		expect(box.y).toBeGreaterThanOrEqual(0);
		expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
		return box;
	};
	await inside();

	// Moving on, it steps back at once; at the next hour it says that hour's line, above the creature's head.
	const wealth = SCENES.findIndex((s) => s.id === 'wealth');
	await scrollToScene(page, wealth);
	await expect(teller).not.toHaveClass(/\bon\b/);
	await expect(teller).toHaveClass(/\bon\b/, { timeout: 90_000 });
	await expect(teller).toHaveText(CHAPTERS.find((c) => c.id === 'wealth')!.aside);
	await expect(teller).toHaveAttribute('data-sky', 'afternoon');
	const box = await inside();
	expect(box.y + box.height, 'above the creature').toBeLessThan((await world(page))!.walker.head + 2);
	expect(errors).toEqual([]);
});

test('hours arrive one ahead of the visitor, not all at once', async ({ page }) => {
	test.setTimeout(120_000);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');
	await expect.poll(async () => (await world(page))!.here, { timeout: 30_000 }).toEqual([0, 1]);
	await page.waitForTimeout(1500);
	expect((await world(page))!.here, 'nothing more until they move on').toEqual([0, 1]);
	await scrollToScene(page, 3);
	await expect.poll(async () => (await world(page))!.here, { timeout: 30_000 }).toEqual([0, 1, 3, 4]);
});

test('the planet can be turned by hand, and comes to rest at an hour', async ({ page }, info) => {
	test.skip(isMobile(info), 'the mouse: touch drags are the same code');
	test.setTimeout(90_000);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');
	await scrollToScene(page, 3);
	await expect.poll(async () => (await world(page))!.scene).toBe('health');
	const vp = page.viewportSize()!;
	await page.mouse.move(vp.width * 0.9, vp.height * 0.85);
	await page.mouse.down();
	await page.mouse.move(vp.width * 0.5, vp.height * 0.85, { steps: 6 });
	await expect(page.locator('.journey')).toHaveClass(/holding/);
	expect((await page.evaluate(() => getSelection()!.toString())), 'nothing gets selected').toBe('');
	await page.mouse.move(vp.width * 0.2, vp.height * 0.85, { steps: 6 });
	await page.waitForTimeout(200);
	await page.mouse.up();
	await expect(page.locator('.journey')).not.toHaveClass(/holding/);
	await expect.poll(async () => (await world(page))!.u, { timeout: 20_000 }).toBeCloseTo(4, 1);
});

test('"Start at dawn" goes to the first chapter', async ({ page }) => {
	await page.goto('/');
	await waitForWorld(page);
	await page.getByRole('link', { name: 'Start at dawn' }).click();
	await expect(page.locator('#time-title')).toBeInViewport();
});

test('turning a phone or resizing the window keeps the world drawing', async ({ page }) => {
	const errors = collectErrors(page);
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');
	const vp = page.viewportSize()!;
	await page.setViewportSize({ width: vp.height, height: vp.width });
	await scrollToScene(page, 3);
	await expect.poll(async () => (await world(page))?.scene).toBe('health');
	await page.setViewportSize(vp);
	await scrollToScene(page, 6);
	await expect.poll(async () => (await world(page))?.scene).toBe('self');
	const before = (await world(page))!.frames;
	await expect.poll(async () => (await world(page))!.frames).toBeGreaterThan(before);
	await expect(page.locator('html')).toHaveClass(/world-live/);
	expect(errors).toEqual([]);
});

test('the day rail marks the current hour and travels to it', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop-chrome' && info.project.name !== 'desktop-safari', 'the rail shows on wide screens');
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	test.skip(!(await waitForWorld(page)), 'no WebGL2 in this browser');
	await scrollToScene(page, 4);
	await expect(page.locator('[data-rail="wealth"]')).toHaveAttribute('aria-current', 'step');
	await page.locator('[data-rail="faith"]').click();
	await expect.poll(async () => (await world(page))?.scene, { timeout: 15_000 }).toBe('faith');
	await expect(page.locator('[data-rail="faith"]')).toHaveAttribute('aria-current', 'step');
});

test('there is no loading screen: the page is readable before any 3D has been asked for', async ({ page }) => {
	const asked: string[] = [];
	page.on('request', (r) => /\/_astro\/(run\.|.*\.bin)/.test(r.url()) && asked.push(r.url()));
	await page.goto('/', { waitUntil: 'commit' });
	await expect(page.getByRole('heading', { level: 1, name: 'Most days just happen.' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Start at dawn' })).toBeVisible();
	const picture = page.locator('[data-scene="prologue"] .land img');
	await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
	const order = await page.evaluate(() => {
		const t = performance.getEntriesByType('resource');
		const first = (re: RegExp) => Math.min(...t.filter((e) => re.test(e.name)).map((e) => e.startTime));
		return { picture: first(/prologue-(wide|tall|short)/), planet: first(/\/run\./) };
	});
	expect(order.picture).toBeLessThan(order.planet);
});
