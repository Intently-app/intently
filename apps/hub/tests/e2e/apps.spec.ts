/**
 * The apps, shown where they live. On the home page the family is the day laid out from dawn to the
 * lantern hour, one strip of sky per hour; an hour's page has the ways into its app.
 */
import { test, expect } from '@playwright/test';
import { stores } from '../../src/data/apps.ts';
import { CHAPTERS } from '../../src/data/chapters.ts';
import { collectErrors, expectNoHorizontalScroll, noAnalytics } from './helpers.ts';

test.beforeEach(async ({ page }) => {
	await noAnalytics(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('the app family is the day in order: seven skies, each app under its own', async ({ page }) => {
	const errors = collectErrors(page);
	await page.goto('/');
	const hours = page.locator('.day > li');
	await expect(hours).toHaveCount(CHAPTERS.length);
	for (const [i, c] of CHAPTERS.entries()) {
		const hour = hours.nth(i);
		await hour.scrollIntoViewIfNeeded();
		await expect(hour).toHaveAttribute('data-sky', c.sky);
		// One strip, one door: into the hour, where the app is.
		await expect(hour.locator('a')).toHaveCount(1);
		await expect(hour.locator('a')).toHaveAttribute('href', c.path);
		await expect(hour).toContainText(c.clock);
		await expect(hour).toContainText(c.name);
		await expect(hour.locator('.app')).toHaveCount(c.apps.length);
		for (const [k, a] of c.apps.entries()) {
			const app = hour.locator('.app').nth(k);
			await expect(app).toContainText(a.name);
			await expect(app).toContainText(a.tagline);
			// Out in a store: its platforms. Otherwise an honest status.
			await expect(app.locator('.status')).toHaveText(a.status === 'live' ? a.platforms.join(', ') : /soon|workshop/);
		}
		// Its strip of land is decoration.
		await expect(hour.locator('.land svg')).toHaveAttribute('aria-hidden', 'true');
	}
	// Dawn is at the top and the night at the bottom.
	const tops = await hours.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
	expect([...tops].sort((a, b) => a - b)).toEqual(tops);
	await expectNoHorizontalScroll(page);
	expect(errors).toEqual([]);
});

test.describe('the hour it is where the visitor is', () => {
	test.use({ timezoneId: 'Asia/Dhaka' });

	for (const [clock, sky] of [['2026-03-01T15:45:00+06:00', 'afternoon'], ['2026-03-01T06:00:00+06:00', 'dawn'], ['2026-03-01T03:10:00+06:00', 'lantern'], ['2026-03-01T23:50:00+06:00', 'lantern']]) {
		test(`at ${clock.slice(11, 16)} the ${sky} strip says so, and only that one`, async ({ page }) => {
			await page.clock.setFixedTime(new Date(clock));
			await page.goto('/');
			await expect(page.locator(`.day > li[data-sky="${sky}"] .now`)).toBeVisible();
			await expect(page.locator('.day .now:visible')).toHaveCount(1);
		});
	}
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('the family still lists every app, and no strip claims to be now', async ({ page }) => {
		await page.goto('/');
		for (const c of CHAPTERS) for (const a of c.apps) await expect(page.locator(`.day a[href="${c.path}"]`)).toContainText(a.name);
		await expect(page.locator('.day .now:visible')).toHaveCount(0);
	});
});

for (const c of CHAPTERS) {
	test(`${c.id}: the ways into its app`, async ({ page }) => {
		await page.goto(c.path);
		const [a] = c.apps;
		const doors = page.locator('[data-doors]');
		await expect(doors).toHaveCount(1);
		const links = stores(a);
		if (links.length === 0) {
			// Not out yet: its site is the door, with an honest word about when.
			await expect(doors.locator('a')).toHaveCount(1);
			await expect(doors.getByRole('link', { name: `Step into ${a.name}` })).toHaveAttribute('href', `https://${a.host}`);
			await expect(doors.locator('.voice')).toHaveText(/soon|workshop/);
			return;
		}
		for (const l of links) await expect(doors.locator(`a[data-store="${l.on}"]`)).toHaveAttribute('href', l.href);
		await expect(doors.getByRole('link', { name: `See all of ${a.name}` })).toHaveAttribute('href', `https://${a.host}`);
	});
}

test('the visitor\'s own store comes first, and a phone isn\'t offered a computer\'s add-on', async ({ page }, info) => {
	await page.goto('/attention/');
	const first = { 'desktop-chrome': 'chrome', 'desktop-safari': 'appStore', android: 'play', iphone: 'appStore', ipad: 'appStore' }[info.project.name]!;
	await expect(page.locator('.stores a').first()).toHaveAttribute('data-store', first);
	const addOn = page.locator('.stores a[data-store="firefox"]');
	if (info.project.name.startsWith('desktop')) await expect(addOn).toBeVisible();
	else await expect(addOn).toBeHidden();
});
