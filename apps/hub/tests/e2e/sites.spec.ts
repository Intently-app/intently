/**
 * The app sites that open inside their hour (@intently/planet site/HourLanding), and the way back to the
 * day on the ones with a design of their own. The built sites are served here from apps/<app>/dist
 * under their real hosts; build them first, otherwise these skip.
 */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { app } from '@intently/registry';
import { HOURS, hourOf } from '@intently/day/hours';
import type { HeroState } from '@intently/planet/hero';
import sharp from 'sharp';
import { collectErrors, expectNoHorizontalScroll, hourLive, isBuilt, isChromium, isMobile, keepLive, noAnalytics, serveSite } from './helpers.ts';

const IN_THE_HOUR = ['loop', 'paceshift', 'twohearts', 'mirror'];
const OWN_DESIGN = ['respite', 'hisab', 'qiraat'];
type Act = HeroState['act'];
/** One thing to press on each card, and what it does in the place. */
const PRESS: Record<string, { button: string; before(a: Act): void; after(a: Act): void }> = {
	loop: { button: '[data-task="call"]', before: (a) => expect(a.week).toEqual([0, 0, 0, 0, 0, 0, 0]), after: (a) => expect(a.week![3]).toBe(1) },
	paceshift: { button: '[data-felt="hard"]', before: (a) => expect(a.rest).toBe(false), after: (a) => expect(a.rest).toBe(true) },
	twohearts: { button: '[data-mine-pick]', before: (a) => expect(a.answered).toBe(0), after: (a) => expect(a.answered).toBe(1) },
	mirror: { button: '[data-style="long"]', before: (a) => expect(a.style).toBe('crop'), after: (a) => expect(a.style).toBe('long') },
};
const hero = (page: Page) => page.evaluate(() => {
	const { act, frames, doing } = (window as unknown as { __intentlyHero: HeroState }).__intentlyHero;
	return { act, frames, doing };
});

/** Each line of words against what is really behind it: the page photographed without its letters. */
async function contrasts(page: Page, words: string): Promise<{ text: string; large: boolean; ratio: number }[]> {
	const lines = await page.locator(words).evaluate((root) => {
		const found: { text: string; ink: number[]; large: boolean; box: number[] }[] = [];
		const dot = document.createElement('canvas').getContext('2d')!;
		const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		while (walk.nextNode()) {
			const text = walk.currentNode as Text;
			const cs = getComputedStyle(text.parentElement!);
			// The app's own mark is a picture of a letter.
			if (!text.data.trim() || text.parentElement!.closest('svg, [aria-hidden="true"]')) continue;
			dot.fillStyle = cs.color;
			dot.fillRect(0, 0, 1, 1);
			const size = parseFloat(cs.fontSize);
			const range = document.createRange();
			range.selectNodeContents(text);
			for (const r of range.getClientRects()) if (r.width > 4 && r.top >= 0 && r.bottom <= innerHeight) found.push({ text: text.data.trim(), ink: [...dot.getImageData(0, 0, 1, 1).data].slice(0, 3), large: size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700), box: [r.left, r.top, r.right, r.bottom].map(Math.round) });
		}
		return found;
	});
	const bare = await page.addStyleTag({ content: '* { color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important }' });
	const { data, info } = await sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
	await bare.evaluate((e) => (e as Element).remove());
	const light = (c: number[]) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
	return lines.map(({ text, ink, large, box: [x0, y0, x1, y1] }) => {
		const all: number[] = [];
		for (let y = y0; y < y1; y += 2) for (let x = Math.max(0, x0); x < Math.min(info.width, x1); x += 2) {
			const k = (y * info.width + x) * 3;
			const [a, b] = [light(ink), light([data[k], data[k + 1], data[k + 2]])];
			all.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
		}
		// A star or a floating seed is a speck, not a background: the worst few in a hundred don't count.
		return { text, large, ratio: +all.sort((a, b) => a - b)[Math.floor(all.length * 0.03)].toFixed(2) };
	});
}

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
		// The hour's place, and the same working piece the hub shows.
		await expect.poll(() => page.locator('.hero .land img').first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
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
		await expect(page.locator('.hour-site > canvas')).toHaveCount(1);
		await expect(page.locator('.hero .still')).toBeHidden();
		expect(errors).toEqual([]);
	});

	test(`${id}: what is pressed in the card happens in the place, and at the end it waves`, async ({ page }, info) => {
		test.skip(!isChromium(info), 'the live scene needs WebGL2');
		test.setTimeout(120_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await keepLive(page);
		await serve(page, id);
		await page.goto(`https://${a.host}/`);
		expect(await hourLive(page, 60_000)).toBe(true);
		const before = await hero(page);
		PRESS[id].before(before.act);
		const press = page.locator(PRESS[id].button).first();
		await press.scrollIntoViewIfNeeded();
		await press.click();
		await expect(async () => PRESS[id].after((await hero(page)).act)).toPass({ timeout: 60_000 });
		// Nothing is drawn while neither window is in sight.
		await page.locator('#features-title').evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - 8, behavior: 'instant' }));
		if (await page.evaluate(() => [...document.querySelectorAll('.window')].every((w) => { const r = w.getBoundingClientRect(); return r.bottom <= 0 || r.top >= innerHeight; }))) {
			await page.waitForTimeout(500);
			const { frames } = await hero(page);
			await page.waitForTimeout(500);
			expect((await hero(page)).frames - frames, 'it rests').toBeLessThanOrEqual(1);
		}
		await page.locator('[data-hour-end]').evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
		await page.waitForFunction(() => (window as unknown as { __intentlyHero: HeroState }).__intentlyHero.doing === 'wave', null, { timeout: 30_000 });
	});

	test(`${id}: the place is seen through its windows and nowhere else`, async ({ page }, info) => {
		test.skip(!isChromium(info), 'the live scene needs WebGL2');
		test.setTimeout(120_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await keepLive(page);
		await serve(page, id);
		await page.goto(`https://${a.host}/`);
		expect(await hourLive(page, 60_000)).toBe(true);
		// A sheet of one loud colour right where the live place is: wherever that shows, the place would.
		await page.locator('.hour-site > canvas').evaluate((c) => {
			const sheet = document.createElement('div');
			sheet.style.cssText = 'position:fixed;inset:0;z-index:0;background:#f0f;pointer-events:none';
			c.after(sheet);
		});
		const [tall, screen] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight]);
		let seen = 0;
		for (let top = 0; top < tall; top += screen * 0.8) {
			const windows = await page.evaluate((y) => {
				scrollTo({ top: y, behavior: 'instant' });
				return [...document.querySelectorAll('.window')].map((w) => w.getBoundingClientRect()).map((r) => [r.top, r.bottom]);
			}, top);
			const { data, info: { width, height } } = await sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
			const leaks: number[] = [];
			for (let y = 0; y < height; y++) {
				let loud = 0;
				for (let x = 0; x < width; x++) {
					const i = (y * width + x) * 3;
					if (data[i] > 225 && data[i + 1] < 30 && data[i + 2] > 225) loud++;
				}
				// (The edge of a window can fall in the middle of a line.)
				if (windows.some(([from, to]) => y > from - 2 && y < to + 2)) seen += loud;
				else if (loud) leaks.push(y);
			}
			expect(leaks.length, `lines where it shows outside its windows, ${Math.round(top)} px down (from line ${leaks[0]})`).toBe(0);
		}
		expect(seen, 'and through them it is seen').toBeGreaterThan(1000);
		await expect(page.locator('.site-footer')).toBeInViewport();
	});

	test(`${id}: a small page first, the place after it`, async ({ page }, info) => {
		test.skip(!isChromium(info), 'the live scene needs WebGL2');
		test.setTimeout(90_000);
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await keepLive(page);
		await serve(page, id);
		const scripts: Promise<number>[] = [];
		page.on('response', (r) => r.request().resourceType() === 'script' && r.url().includes(a.host) && scripts.push(r.body().then((b) => b.length)));
		const sum = async () => (await Promise.all(scripts)).reduce((n, x) => n + x, 0) / 1024;
		// What the page itself asks for, before anything is drawn (three.js alone is 400 KB).
		await page.goto(`https://${a.host}/`, { waitUntil: 'domcontentloaded' });
		expect(await sum(), 'KB of script, unpacked').toBeLessThan(60);
		expect(await hourLive(page, 60_000)).toBe(true);
		expect(await sum(), 'and the place came after it').toBeGreaterThan(300);
	});

	test(`${id}: the words, then the place, then the card`, async ({ page }, info) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await serve(page, id);
		await page.goto(`https://${a.host}/`);
		const box = (s: string) => page.locator(s).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; });
		const [words, card, vw, vh] = [await box('.hero .words h1'), await box('.piece'), ...(await page.evaluate(() => [innerWidth, innerHeight]))];
		if (vw >= 1280 && vw / vh > 1.35) {
			// Beside each other, with room between them for the place.
			expect(card.left - (await box('.hero .lead')).right).toBeGreaterThan(vw * 0.2);
			expect(words.right).toBeLessThan(vw * 0.45);
			expect(card.bottom).toBeLessThanOrEqual(vh);
		} else {
			expect(card.top, 'the card waits below the first screen').toBeGreaterThanOrEqual(vh - 1);
			if (vw / vh < 0.9) expect((await box('.ctas')).bottom, 'the place has the rest of the screen').toBeLessThan(vh * 0.66);
			// Bring the card up: the place is still there above it (or beside it), and not behind it.
			await page.locator('.piece').evaluate((e) => scrollTo({ top: e.getBoundingClientRect().bottom + scrollY - innerHeight + 12, behavior: 'instant' }));
			const [still, now] = [await box('.hero .hold'), await box('.piece')];
			if (vw / vh < 0.9) expect(Math.min(now.top, still.bottom) - Math.max(0, still.top), 'what is seen of the place').toBeGreaterThan(vh * 0.2);
			else expect(vw - now.right).toBeGreaterThan(vw * 0.4);
		}
		if (isMobile(info)) await expectNoHorizontalScroll(page);
	});

	// The picture grows with the window, the words don't: wide windows are sizes of their own.
	for (const [sizes, windows] of Object.entries({
		'laptops': [[1440, 900], [1536, 703], [1920, 945]],
		'wide screens': [[2560, 1080], [3440, 1440], [3840, 1600]],
		'tablets and phones': [[1024, 768], [820, 1180], [768, 1024], [390, 844], [390, 664], [360, 640]],
	})) test(`${id}: the words read over the picture behind them (${sizes})`, async ({ page }, info) => {
		test.skip(info.project.name !== 'desktop-chrome', 'the sizes are set here');
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await serve(page, id);
		for (const [width, height] of windows) {
			await page.setViewportSize({ width, height });
			await page.goto(`https://${a.host}/`);
			for (const part of ['[data-hour-hero]', '[data-hour-end]']) {
				await page.locator(part).evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
				await expect.poll(() => page.locator(`${part} .still img`).evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
				for (const w of await contrasts(page, `${part} .words`)) expect.soft(w.ratio, `"${w.text}" at ${width}x${height}`).toBeGreaterThanOrEqual(w.large ? 3 : 4.5);
			}
		}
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
