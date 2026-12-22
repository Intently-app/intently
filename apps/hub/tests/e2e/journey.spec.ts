/**
 * The journey: one door from each hour of the home page into the hour, one small thing to do there,
 * and the app that comes out of it (layouts/Chapter.astro, src/scripts/world/{hour,stage,into}.ts).
 */
import { test, expect, type Page } from '@playwright/test';
import { SCENES } from '@intently/day/world/scenes';
import { CHAPTERS } from '../../src/data/chapters.ts';
import { collectErrors, expectNoHorizontalScroll, hourLive, isChromium, keepLive, scrollToScene, skipSplash, toApp, waitForWorld, world } from './helpers.ts';

test.beforeEach(async ({ page }) => {
	await skipSplash(page);
	await keepLive(page);
});

test('every hour on the home page has one door, and it says where the app is', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	for (const c of CHAPTERS) {
		const links = page.locator(`[data-moment="${c.id}"] a`);
		await expect(links, `${c.id}: one door`).toHaveCount(1);
		await expect(links).toHaveAttribute('href', c.path);
		await expect(links).toHaveText(c.deeper);
		for (const a of c.apps) await expect(page.locator(`[data-moment="${c.id}"]`)).toContainText(a.name);
	}
});

test('the door\'s words are the title on the other side of it', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	const c = CHAPTERS[3];
	await page.locator(`[data-step-inside="${c.id}"]`).click();
	await page.waitForURL(`**${c.path}`);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(c.deeper);
});

test.describe('without the live world', () => {
	for (const c of CHAPTERS) {
		test(`${c.id}: the act, then the app, one after the other`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const errors = collectErrors(page);
			await page.goto(c.path);
			await expect(page.locator('html')).not.toHaveClass(/staged|hero-live/);
			const act = page.locator('[data-beat="act"]');
			const app = page.locator('[data-beat="app"]');
			await expect(act).toHaveCSS('opacity', '1');
			await expect(app.locator('.piece')).toBeVisible();
			const a = (await act.boundingBox())!;
			const b = (await app.boundingBox())!;
			expect(b.y, 'the app comes after the act').toBeGreaterThanOrEqual(a.y + a.height - 1);
			// "Or go straight to" works as a plain link.
			await page.locator('[data-skip]').click();
			await expect(app.getByRole('heading', { level: 2, name: c.inside.title })).toBeInViewport();
			await expectNoHorizontalScroll(page);
			expect(errors).toEqual([]);
		});
	}
});

// The pinned stage, where the live world runs. Drawn in software here, so a few hours stand for all.
test.describe('the stage', () => {
	test.beforeEach(({}, info) => test.skip(!isChromium(info), 'the live scene needs WebGL2'));

	const beat = (page: Page, which: 'act' | 'app') => page.locator('.view').evaluate((v, w) => (v as HTMLElement).dataset.at === w, which);

	for (const id of ['time', 'relationships', 'faith']) {
		test(`${id}: scrolling turns the scene into the app, and back`, async ({ page }) => {
			test.setTimeout(90_000);
			await page.emulateMedia({ reducedMotion: 'no-preference' });
			const errors = collectErrors(page);
			await page.goto(`/${id}/`);
			expect(await hourLive(page)).toBe(true);
			await expect(page.locator('html'), 'the act and the app each fit one screen').toHaveClass(/staged/);
			await expect(page.locator('.app-words')).toHaveCSS('opacity', '0');
			await toApp(page);
			await expect(page.locator('.app-words')).toHaveCSS('opacity', '1');
			await expect(page.locator('.thing')).toHaveCSS('opacity', '1');
			await expect(page.locator('[data-beat="act"]')).toHaveCSS('opacity', '0');
			// The app's door is really there to press, on screen, with nothing over it.
			await page.locator('.doors a').first().click({ trial: true });
			await expect(page.locator('.doors a').first()).toBeInViewport({ ratio: 1 });
			await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
			await expect(page.locator('[data-beat="act"]')).toHaveCSS('opacity', '1');
			expect(await beat(page, 'act')).toBe(true);
			expect(errors).toEqual([]);
		});
	}

	test('"or go straight to" skips the act, and hands the keyboard to the app\'s door', async ({ page }) => {
		test.setTimeout(90_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.goto('/health/');
		expect(await hourLive(page)).toBe(true);
		await page.locator('[data-skip]').click();
		await expect.poll(() => beat(page, 'app'), { timeout: 20_000 }).toBe(true);
		await expect(page.locator('.doors a').first()).toBeFocused();
	});

	test('a control reached with the keyboard brings its half of the stage along', async ({ page }) => {
		test.setTimeout(90_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.goto('/time/');
		expect(await hourLive(page)).toBe(true);
		await page.locator('[data-task]').first().focus();
		await expect.poll(() => beat(page, 'app')).toBe(true);
		await page.locator('[data-age]').focus();
		await expect.poll(() => beat(page, 'act')).toBe(true);
	});

	test('a window too short for one screen gets the parts one after the other', async ({ page }) => {
		test.setTimeout(90_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.setViewportSize({ width: 740, height: 360 });
		await page.goto('/wealth/');
		expect(await hourLive(page)).toBe(true);
		await expect(page.locator('html')).not.toHaveClass(/staged/);
		await expect(page.locator('[data-beat="app"] .app-words')).toHaveCSS('opacity', '1');
		await expectNoHorizontalScroll(page);
	});
});

test.describe('stepping inside from the home page', () => {
	test.describe.configure({ mode: 'serial' });
	test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-chrome', 'the flight itself is checked in one browser'));

	async function atHour(page: Page, id: string, slowmo = 1) {
		await page.addInitScript((k) => { (window as unknown as { __intentlyDiveSlowmo: number }).__intentlyDiveSlowmo = k; }, slowmo);
		await page.goto('/');
		expect(await waitForWorld(page)).toBe(true);
		await scrollToScene(page, SCENES.findIndex((s) => s.id === id));
		await page.waitForTimeout(600);
		return page.locator(`[data-step-inside="${id}"]`);
	}

	test('the last frame of the flight is the first of the hour, and Back steps out where you were', async ({ page }) => {
		test.setTimeout(120_000);
		const errors = collectErrors(page);
		const door = await atHour(page, 'attention');
		const y = await page.evaluate(() => scrollY);
		await door.click({ noWaitAfter: true });
		await expect(page.locator('html')).toHaveClass(/stepping/);
		await page.waitForURL('**/attention/');
		const into = await page.evaluate(() => ({ ...window.__intentlyInto, painted: getComputedStyle(document.documentElement).getPropertyValue('--into').slice(0, 27) }));
		expect(into.ch).toBe('attention');
		expect(into.time).toBeGreaterThan(0);
		expect(into.painted).toMatch(/^url\("?data:image\/jpeg;base/);
		expect(await hourLive(page)).toBe(true);
		await expect(page.locator('html'), 'the carried frame steps aside for the live scene').not.toHaveClass(/\binto\b/);
		// The frame is used once on the way in, and kept for the way back.
		expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('intently:into')!).used)).toBe(true);
		await page.goBack();
		await page.waitForURL('**/');
		expect(await waitForWorld(page)).toBe(true);
		await expect(page.locator('html')).not.toHaveClass(/stepping|diving|returning/, { timeout: 20_000 });
		expect(await page.evaluate(() => history.state?.step ?? null)).toBeNull();
		expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(40);
		expect((await world(page))!.scene).toBe('attention');
		expect(errors).toEqual([]);
	});

	test('Esc on the way in steps back out', async ({ page }) => {
		test.setTimeout(120_000);
		const door = await atHour(page, 'wealth', 60);
		await door.click({ noWaitAfter: true });
		await expect(page.locator('html')).toHaveClass(/stepping/);
		await page.keyboard.press('Escape');
		await expect(page.locator('html')).not.toHaveClass(/stepping/, { timeout: 60_000 });
		expect(new URL(page.url()).pathname).toBe('/');
		await expect(door).toBeFocused();
	});

	test('a modified click is the browser\'s', async ({ page, context }) => {
		const door = await atHour(page, 'self');
		const popup = context.waitForEvent('page');
		await door.click({ modifiers: ['ControlOrMeta'] });
		// Ask the tab itself: with two scenes drawn in software, Playwright can miss its navigation.
		const tab = await popup;
		await expect.poll(() => tab.evaluate(() => location.pathname).catch(() => ''), { timeout: 40_000 }).toBe('/self/');
		await expect(page.locator('html')).not.toHaveClass(/stepping/);
	});
});
