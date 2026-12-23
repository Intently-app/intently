/** Hour pages: something to do, the app it turns into, then the thought, questions, a practice and the next hour. */
import { test, expect } from '@playwright/test';
import { CHAPTERS, neighbours } from '../../src/data/chapters.ts';
import { collectErrors, expectNoHorizontalScroll, noAnalytics } from './helpers.ts';

test.beforeEach(async ({ page }) => {
	await noAnalytics(page);
	// What the page says; the live scene has its own checks (journey.spec.ts).
	await page.emulateMedia({ reducedMotion: 'reduce' });
});

for (const c of CHAPTERS) {
	test(`chapter ${c.id}`, async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto(c.path);
		await expect(page.locator('html')).toHaveAttribute('data-sky', c.sky);
		await expect(page.getByRole('heading', { level: 1, name: c.deeper })).toBeVisible();
		await expect(page.locator('[data-beat="act"] .when')).toContainText(c.clock);
		await expect(page.getByText(c.inside.ask)).toBeVisible();

		const land = page.locator('.view .land img');
		await expect.poll(() => land.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);

		// One app, as a working piece of itself, with a way to it.
		const app = page.locator('[data-beat="app"]');
		const [a] = c.apps;
		await expect(app.getByRole('heading', { level: 2, name: c.inside.title })).toBeAttached();
		await expect(app.locator(`[data-piece="${a.id}"]`)).toHaveCount(1);
		await expect(app.locator(`.doors a[href="https://${a.host}"]`)).toHaveCount(1);

		await expect(page.getByRole('heading', { level: 2, name: c.title })).toBeAttached();
		await expect(page.locator('.reflection li')).toHaveCount(3);
		for (const q of c.reflection) await expect(page.getByText(q)).toBeAttached();
		await expect(page.getByRole('heading', { level: 2, name: c.practice.heading })).toBeAttached();

		const { prev, next } = neighbours(c.id);
		const nav = page.getByRole('navigation', { name: 'The rest of the day' });
		await expect(nav.locator('a.next')).toHaveAttribute('href', next.path);
		await expect(nav.locator('a.next')).toContainText(next.deeper);
		await expect(nav.locator('a.prev')).toHaveAttribute('href', prev.path);
		await expect(nav.getByRole('link', { name: 'Back to the whole day' })).toHaveAttribute('href', `/#${c.id}`);

		const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
		expect(schema.some((s) => s.includes('"BreadcrumbList"'))).toBe(true);
		await expectNoHorizontalScroll(page);
		expect(errors).toEqual([]);
	});
}

test('the faith verse is marked up as Arabic, right to left, with its translation and source', async ({ page }) => {
	await page.goto('/faith/');
	const arabic = page.locator('[data-piece="qiraat"] p.arabic');
	await expect(arabic).toHaveAttribute('lang', 'ar');
	await expect(arabic).toHaveAttribute('dir', 'rtl');
	await expect(page.locator('[data-piece="qiraat"] footer')).toContainText('Saheeh International');
	await expect(page.locator('[data-piece="qiraat"] footer')).toContainText('13:28');
});
