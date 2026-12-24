/**
 * From an hour's page into the app's own site, and back (src/scripts/world/{bridge,leave}.ts): the same
 * say in the flight as on the home page (dive.spec.ts). The app's site is stubbed here.
 */
import { test, expect, type Page } from '@playwright/test';
import { hourLive, keepLive, noAnalytics, toApp } from './helpers.ts';

test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-chrome', 'the flight itself is checked in one browser'));
// Each flight is drawn in software here; one at a time keeps them on schedule.
test.describe.configure({ mode: 'serial' });

const html = (page: Page) => page.locator('html');
const live = (page: Page) => page.locator('p.visually-hidden[aria-live="polite"]');
const door = (page: Page) => page.locator('.doors a[href^="https://loop"]');
const fill = (page: Page) => page.evaluate(() => (window as unknown as { __intentlyHero?: { fill: number } }).__intentlyHero?.fill ?? -1);

const scrolled = (page: Page) => page.evaluate(() => scrollY);
const turned = (page: Page, to: string) => page.waitForFunction((to) => getComputedStyle(document.querySelector('.view')!).getPropertyValue('--turn').trim() === to, to, { timeout: 20_000 });

/** The hour of Time, with the flight slowed down enough to be watched, and an app site that is only a page. */
async function prepare(page: Page, slowmo: number) {
	await noAnalytics(page);
	await keepLive(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.addInitScript((k) => {
		(window as unknown as { __intentlyDiveSlowmo: number }).__intentlyDiveSlowmo = k;
		// A prerender would go past the stand-in below and load the real site.
		const supports = HTMLScriptElement.supports.bind(HTMLScriptElement);
		HTMLScriptElement.supports = (type: string) => type !== 'speculationrules' && supports(type);
	}, slowmo);
	await page.route('https://loop.liveintently.app/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>App</title><h1>App</h1>' }));
}

/** On that page, turned to the app. */
async function atLoop(page: Page, slowmo: number) {
	await prepare(page, slowmo);
	await page.goto('/time/');
	expect(await hourLive(page)).toBe(true);
	await toApp(page);
}

/** One frame: the app's colour in CSS, how much of the screen it takes in the scene, and how far into the app the camera is. */
type Frame = { css: boolean; fill: number; push: number };

/** From the next page load on: what covers the hour, frame by frame. */
async function watchArrival(page: Page, hold = 60_000) {
	await page.addInitScript((hold) => {
		// The page holds the app's colour for a second (Chapter.astro) while the scene comes up: too short for one drawn in software.
		const set = window.setTimeout.bind(window);
		window.setTimeout = ((f: () => void, ms?: number) => set(f, ms === 1000 || ms === 1600 ? hold : ms)) as typeof window.setTimeout;
		const w = window as unknown as { __seen: Frame[]; __intentlyHero?: { fill: number; push: number; frames: number } };
		w.__seen = [];
		const look = () => {
			if (w.__intentlyHero?.frames) w.__seen.push({ css: document.documentElement.classList.contains('returning'), fill: w.__intentlyHero.fill, push: w.__intentlyHero.push });
			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	}, hold);
}

/** From the next page load on: the app's colour is whole for five seconds, then for two more with nothing holding it, however busy the machine is. */
async function longColour(page: Page) {
	await page.addInitScript(() => {
		const set = window.setTimeout.bind(window);
		window.setTimeout = ((f: () => void, ms?: number) => set(f, ms === 1000 ? 5000 : ms === 1600 ? 9000 : ms)) as typeof window.setTimeout;
		addEventListener('DOMContentLoaded', () => {
			const style = document.createElement('style');
			style.textContent = 'html.returning::after { animation-delay: 2s !important; }';
			document.head.append(style);
		});
	});
}

/** The CSS colour lets go only once the scene is that colour; from there it opens up, and never closes again. */
async function expectFlownHome(page: Page) {
	expect(await hourLive(page)).toBe(true);
	await expect(html(page)).not.toHaveClass(/leaving|returning/, { timeout: 40_000 });
	const open = (await page.evaluate(() => (window as unknown as { __seen: Frame[] }).__seen)).filter((s) => !s.css);
	const falls = (list: number[]) => expect(list).toEqual([...list].sort((a, b) => b - a));
	expect(open[0].fill).toBeGreaterThan(0.95);
	expect(open.some((s) => s.push > 0.02 && s.push < 0.8), 'the flight is seen on its way').toBe(true);
	falls(open.map((s) => s.fill));
	falls(open.map((s) => s.push));
	await expect(door(page)).toBeFocused();
	expect(await fill(page)).toBe(0);
	expect(await page.evaluate(() => history.state?.dive ?? null)).toBeNull();
}

test('the flight is announced, and hands over to the app', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 20);
	await door(page).click({ noWaitAfter: true });
	await expect(live(page)).toHaveText('Opening Loop…');
	await page.waitForURL('https://loop.liveintently.app/**');
	expect(new URL(page.url()).hash).toBe('#intently=v1.loop.time.full');
});

test('Esc before the hand-over flies back, to the link it began with', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 16);
	await door(page).click({ noWaitAfter: true });
	await expect(html(page)).toHaveClass(/leaving/);
	await page.keyboard.press('Escape');
	await expect(html(page)).not.toHaveClass(/leaving/, { timeout: 40_000 });
	await expect.poll(() => fill(page)).toBe(0);
	await expect(live(page)).toHaveText('');
	await expect(door(page)).toBeFocused();
	expect(await page.evaluate(() => history.state?.dive ?? null)).toBeNull();
	// It stays cancelled, and the door still works.
	await page.waitForTimeout(1000);
	expect(new URL(page.url()).pathname).toBe('/time/');
});

test('any other key goes straight to the app', async ({ page }) => {
	test.setTimeout(180_000);
	// At this speed the flight alone would take most of a minute.
	await atLoop(page, 100);
	await door(page).click({ noWaitAfter: true });
	await expect(html(page)).toHaveClass(/leaving/);
	const from = Date.now();
	await page.keyboard.press('a');
	await page.waitForURL('https://loop.liveintently.app/**', { timeout: 20_000 });
	expect(Date.now() - from).toBeLessThan(20_000);
});

test('Back flies out of the app\'s colour, to the link it left by', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 16);
	const y = await scrolled(page);
	await door(page).focus();
	await page.keyboard.press('Enter');
	await expect(html(page)).toHaveClass(/leaving/);
	// Skipping with a key that usually moves the page doesn't move it.
	await page.keyboard.press('Tab');
	await page.waitForURL('https://loop.liveintently.app/**');
	await watchArrival(page);
	await page.goBack();
	await expectFlownHome(page);
	expect(Math.abs((await scrolled(page)) - y)).toBeLessThan(40);
	await page.reload();
	await expect(html(page)).not.toHaveClass(/returning|leaving/);
});

test('the app\'s own link back flies out of its colour too, to the app\'s door', async ({ page }) => {
	test.setTimeout(180_000);
	await prepare(page, 16);
	await watchArrival(page);
	await page.goto('/time/#from=loop.time');
	await expectFlownHome(page);
	await turned(page, '1.000');
	expect(new URL(page.url()).hash).toBe('');
});

test('someone who scrolls before the scene is back stays where they are', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 10);
	await door(page).click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	// The scene's shapes take their time, as on a slow line.
	let come = () => {};
	const held = new Promise<void>((done) => (come = done));
	await page.route(/\.bin$/, async (r) => {
		await held;
		await r.continue();
	});
	await watchArrival(page, 8000);
	await page.goBack();
	await expect(html(page)).toHaveClass(/flying-home/);
	await page.mouse.move(400, 300);
	await page.mouse.wheel(0, -20_000);
	await expect.poll(() => scrolled(page)).toBe(0);
	await expect(html(page)).not.toHaveClass(/returning/, { timeout: 20_000 });
	come();
	expect(await hourLive(page)).toBe(true);
	await page.waitForTimeout(1500);
	expect(await scrolled(page)).toBe(0);
	await expect(door(page)).not.toBeFocused();
	await expect(html(page)).not.toHaveClass(/leaving|returning/);
});

test('an app that never comes gives the hour back, also in a tab nobody was looking at', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 5);
	await page.route('https://loop.liveintently.app/**', (r) => r.fulfill({ status: 204 }));
	const look = (seen: boolean) => page.evaluate((seen) => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (seen ? 'visible' : 'hidden') });
		document.dispatchEvent(new Event('visibilitychange'));
	}, seen);
	await door(page).click({ noWaitAfter: true });
	await expect.poll(() => fill(page), { timeout: 20_000 }).toBe(1);
	await look(false);
	await page.waitForTimeout(8000);
	await expect(html(page)).toHaveClass(/leaving/);
	await look(true);
	await expect(html(page)).not.toHaveClass(/leaving/, { timeout: 40_000 });
	await expect(door(page)).toBeFocused();
});

test('the click is counted once, flight or no flight', async ({ page }) => {
	test.setTimeout(180_000);
	await noAnalytics(page);
	await keepLive(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.addInitScript(() => { (window as unknown as { __intentlyDiveSlowmo: number }).__intentlyDiveSlowmo = 20; });
	await page.route('https://respite.liveintently.app/**', (r) => r.fulfill({ status: 204 }));
	await page.goto('/attention/');
	expect(await hourLive(page)).toBe(true);
	await toApp(page);
	const counted = () => page.evaluate(() => (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer
		.map((a) => Array.from(a)).filter((a) => a[0] === 'event' && a[1] === 'cta_click').map((a) => (a[2] as { cta: string; placement: string }))
		.map((p) => `${p.cta} ${p.placement}`));
	expect(await counted()).toEqual([]);
	await page.locator('.doors a[href="https://respite.liveintently.app"]').click({ noWaitAfter: true });
	await expect(html(page)).toHaveClass(/leaving/);
	expect(await counted()).toEqual(['respite_card app_card']);
	// Taking it back counts nothing more.
	await page.keyboard.press('Escape');
	await expect(html(page)).not.toHaveClass(/leaving/, { timeout: 40_000 });
	expect(await counted()).toEqual(['respite_card app_card']);
});

test('from the footer the colour blooms from the link, and Esc takes it back', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 30);
	const link = page.locator('footer a[href^="https://loop"]');
	const veil = page.locator('body > div[aria-hidden="true"][style*="clip-path"]');
	await page.mouse.move(400, 300);
	await page.mouse.wheel(0, 20_000);
	await expect(link).toBeInViewport();
	const y = await scrolled(page);
	await link.focus();
	await page.keyboard.press('Enter');
	await expect(live(page)).toHaveText('Opening Loop…');
	await expect(veil).toHaveCount(1);
	// The scene is further up the page: nothing happens in it.
	await expect(html(page)).not.toHaveClass(/leaving/);
	const box = (await link.boundingBox())!;
	const [, x0, y0] = /at ([\d.]+)px ([\d.]+)px/.exec(await veil.evaluate((el: HTMLElement) => el.style.clipPath))!.map(Number);
	expect(Math.abs(x0 - (box.x + box.width / 2)) + Math.abs(y0 - (box.y + box.height / 2))).toBeLessThan(3);
	await page.keyboard.press('Escape');
	await expect(veil).toHaveCount(0, { timeout: 40_000 });
	await expect(link).toBeFocused();
	expect(Math.abs((await scrolled(page)) - y)).toBeLessThan(5);
	expect(new URL(page.url()).pathname).toBe('/time/');

	// All the way, and back: there is no scene to wait for, so the colour doesn't.
	await page.keyboard.press('Enter');
	await page.keyboard.press('a');
	await page.waitForURL('https://loop.liveintently.app/**');
	await watchArrival(page);
	await page.goBack();
	await expect(html(page)).not.toHaveClass(/flying-home/, { timeout: 15_000 });
	await expect(link).toBeFocused();
	await expect(link).toBeInViewport();
});

test('a scene that stops on the way doesn\'t keep the hour', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 5);
	let asked = 0;
	await page.route('https://loop.liveintently.app/**', (r) => (asked++, r.fulfill({ status: 204 })));
	await door(page).click({ noWaitAfter: true });
	await expect.poll(() => fill(page), { timeout: 20_000 }).toBe(1);
	await expect.poll(() => asked).toBe(1);
	// The graphics are taken away while the app is on its way; no frame is drawn after this.
	await page.evaluate(() => document.querySelector<HTMLCanvasElement>('canvas.hero-world')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
	await expect(html(page)).toHaveClass(/stage-off/);
	// Its colour went with it, so the hour is there at once, not when the app has had its time (6 s).
	await expect(html(page)).not.toHaveClass(/leaving/, { timeout: 3000 });
	await expect(door(page)).toBeFocused();
	await expect(door(page)).toBeInViewport({ ratio: 1 });
	// And the door still opens.
	await door(page).click({ noWaitAfter: true });
	await expect.poll(() => asked, { timeout: 20_000 }).toBe(2);
});

test('a scene that stops leaves the page where it was', async ({ page }) => {
	await atLoop(page, 1);
	const top = async () => (await door(page).boundingBox())!.y;
	const was = await top();
	await page.evaluate(() => document.querySelector<HTMLCanvasElement>('canvas.hero-world')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
	await expect(html(page)).toHaveClass(/stage-off/);
	await expect(html(page)).not.toHaveClass(/staged/);
	await page.waitForTimeout(300);
	expect(Math.abs((await top()) - was)).toBeLessThan(40);
});

for (const moves of [false, true]) {
	test(`the app's link back on a slow line leaves ${moves ? 'someone who has scrolled' : 'a page that can already be read'} alone`, async ({ page }) => {
		test.setTimeout(180_000);
		await prepare(page, 1);
		let come = () => {};
		const held = new Promise<void>((done) => (come = done));
		await page.route(/\/_astro\/.*\.js/, async (r) => {
			await held;
			await r.continue();
		});
		await page.goto('/time/#from=loop.time', { waitUntil: 'commit' });
		await expect(html(page)).toHaveClass(/flying-home/);
		if (moves) {
			await page.mouse.move(400, 300);
			await page.mouse.wheel(0, 200);
			// The scripts come while the colour still covers the page.
			await expect.poll(() => scrolled(page)).toBe(200);
		} else await expect(html(page)).not.toHaveClass(/returning/, { timeout: 20_000 });
		come();
		expect(await hourLive(page)).toBe(true);
		await page.waitForTimeout(1500);
		expect(await scrolled(page)).toBe(moves ? 200 : 0);
		await expect(door(page)).not.toBeFocused();
	});
}

test('a press while the colour covers the page goes to nothing under it', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	const link = page.locator('footer a[href^="https://loop"]');
	await page.mouse.move(400, 300);
	await page.mouse.wheel(0, 20_000);
	await expect(link).toBeInViewport();
	const contact = page.locator('footer a[href="/contact/"]').first();
	await expect(contact).toBeInViewport();
	const box = (await contact.boundingBox())!;
	const asked: string[] = [];
	page.on('request', (r) => r.isNavigationRequest() && asked.push(new URL(r.url()).host + new URL(r.url()).pathname));
	let come = () => {};
	const held = new Promise<void>((done) => (come = done));
	await page.route('https://loop.liveintently.app/**', async (r) => {
		await held;
		await r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>App</title><h1>App</h1>' });
	});
	await link.click({ noWaitAfter: true });
	await expect.poll(() => asked.length, { timeout: 20_000 }).toBe(1);
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await page.waitForTimeout(500);
	come();
	await expect(page).toHaveURL(/^https:\/\/loop\.liveintently\.app\//, { timeout: 20_000 });
	expect(asked).toEqual(['loop.liveintently.app/']);
});

test('a press on the colour before the scripts are here goes to nothing under it either', async ({ page }) => {
	await prepare(page, 1);
	await longColour(page);
	await page.route(/\/_astro\/.*\.js/, () => {});
	await page.goto('/time/#from=loop.time', { waitUntil: 'commit' });
	const about = page.locator('.site-header a[href="/about/"]').first();
	const box = (await about.boundingBox())!;
	const press = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await expect(html(page)).toHaveClass(/flying-home/);
	await press();
	// Once nothing holds it, the colour is still whole for a moment before it fades.
	await page.waitForFunction(() => !document.documentElement.classList.contains('flying-home'));
	await press();
	await expect(html(page)).not.toHaveClass(/returning/, { timeout: 20_000 });
	expect(new URL(page.url()).pathname).toBe('/time/');
	// The colour has gone: the link is a link again.
	await press();
	await expect(page).toHaveURL(/\/about\/$/);
});

test('a press that began on the colour, and ends after it has gone, goes to nothing', async ({ page }) => {
	await prepare(page, 1);
	await longColour(page);
	await page.route(/\/_astro\/.*\.js/, () => {});
	await page.goto('/time/#from=loop.time', { waitUntil: 'commit' });
	const about = page.locator('.site-header a[href="/about/"]').first();
	const box = (await about.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await expect(html(page)).toHaveClass(/flying-home/);
	await page.mouse.down();
	await expect(html(page)).not.toHaveClass(/returning/, { timeout: 20_000 });
	await page.mouse.up();
	await page.waitForTimeout(500);
	expect(new URL(page.url()).pathname).toBe('/time/');
	// The keyboard has nothing to do with that press.
	await about.focus();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/about\/$/);
});

test('a press that ends the flight home doesn\'t open what was under it', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	let asked = 0;
	await page.route('https://loop.liveintently.app/**', (r) => (asked++, r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>App</title><h1>App</h1>' })));
	const box = (await door(page).boundingBox())!;
	await door(page).click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	expect(asked).toBe(1);
	await page.addInitScript(() => { (window as unknown as { __intentlyDiveSlowmo: number }).__intentlyDiveSlowmo = 40; });
	await watchArrival(page);
	await page.goBack();
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await expect(html(page)).toHaveClass(/leaving/, { timeout: 40_000 });
	await expect(html(page)).not.toHaveClass(/returning/, { timeout: 40_000 });
	await page.mouse.down();
	await expect(html(page)).not.toHaveClass(/leaving/, { timeout: 20_000 });
	await page.mouse.up();
	await page.waitForTimeout(1000);
	expect(asked).toBe(1);
	await expect(html(page)).not.toHaveClass(/leaving/);
	// The next press is the door's.
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	await expect(html(page)).toHaveClass(/leaving/);
});

test('Back to the footer shows the link it left by, also when the page is still settling', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	const link = page.locator('footer a[href^="https://loop"]');
	await page.mouse.move(400, 300);
	await page.mouse.wheel(0, 20_000);
	await expect(link).toBeInViewport();
	await link.click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	// The letters come late, and the page gets shorter with them after it has been scrolled back.
	await page.route(/\.woff2/, async (r) => {
		await new Promise((done) => setTimeout(done, 600));
		await r.continue();
	});
	await page.goBack();
	await expect(link).toBeFocused();
	await page.waitForTimeout(500);
	await expect(link).toBeInViewport({ ratio: 1 });
});

test('Back on a small phone shows the link it left by', async ({ page }) => {
	test.setTimeout(180_000);
	await page.setViewportSize({ width: 320, height: 658 });
	await prepare(page, 1);
	await page.goto('/time/');
	expect(await hourLive(page)).toBe(true);
	await door(page).scrollIntoViewIfNeeded();
	await door(page).click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	await page.goBack();
	expect(await hourLive(page)).toBe(true);
	await page.waitForTimeout(1500);
	await expect(door(page)).toBeFocused();
	await expect(door(page)).toBeInViewport({ ratio: 1 });
});

// A mouse window and a touch screen are laid out a little differently, and each goes wrong in its own way without the fix.
for (const [hour, app, width, height, touch] of [['time', 'loop', 320, 658, false], ['time', 'loop', 360, 560, false], ['time', 'loop', 740, 360, false], ['attention', 'respite', 320, 658, true], ['attention', 'respite', 360, 560, true]] as const) {
	test(`Back to ${hour} on a small screen (${width}x${height}) shows the link at once, also when the letters come late`, async ({ browser }) => {
		test.setTimeout(180_000);
		const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
		await prepare(page, 1);
		await page.route(`https://${app}.liveintently.app/**`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>App</title><h1>App</h1>' }));
		const door = page.locator(`.doors a[href="https://${app}.liveintently.app"]`);
		await page.goto(`/${hour}/`);
		expect(await hourLive(page)).toBe(true);
		await door.scrollIntoViewIfNeeded();
		await door.click({ noWaitAfter: true });
		await page.waitForURL(`https://${app}.liveintently.app/**`);
		// Every frame in which the page can be read, and the link isn't on the screen, or isn't where it was a frame ago.
		await page.addInitScript((app) => {
			const w = window as unknown as { __read: number; __lost: string[] };
			w.__read = 0;
			w.__lost = [];
			let was = NaN;
			const look = () => {
				const a = document.querySelector(`.doors a[href="https://${app}.liveintently.app"]`);
				if (a && document.readyState !== 'loading' && !document.documentElement.classList.contains('returning')) {
					const { top, bottom } = a.getBoundingClientRect();
					w.__read++;
					// Pinned, the stage shows one half of the hour at a time.
					if (+getComputedStyle(a.closest('.app-words')!).opacity < 0.5) w.__lost.push(`${document.readyState} unseen`);
					if (top < 0 || bottom > innerHeight || Math.abs(top - was) > 40) w.__lost.push(`${document.readyState} ${Math.round(was)} > ${Math.round(top)}`);
					was = top;
				}
				requestAnimationFrame(look);
			};
			requestAnimationFrame(look);
		}, app);
		let come = () => {};
		const held = new Promise<void>((done) => (come = done));
		await page.route(/\.woff2/, async (r) => {
			await held;
			await r.continue();
		});
		await page.goBack({ waitUntil: 'commit' });
		await expect(html(page)).not.toHaveClass(/returning/, { timeout: 20_000 });
		await page.waitForTimeout(500);
		expect(await page.evaluate(() => document.readyState)).toBe('interactive');
		come();
		await page.waitForLoadState('load');
		await expect(door).toBeFocused();
		await page.waitForTimeout(500);
		const seen = await page.evaluate(() => {
			const w = window as unknown as { __read: number; __lost: string[] };
			return { read: w.__read, lost: w.__lost };
		});
		expect(seen.read).toBeGreaterThan(10);
		expect(seen.lost).toEqual([]);
		await page.close();
	});
}

test('a picture that never comes doesn\'t keep the keyboard from the link', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	await door(page).click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	await page.route(/\.(avif|webp)/, () => {});
	await page.goBack({ waitUntil: 'commit' });
	await expect(door(page)).toBeFocused({ timeout: 15_000 });
	expect(await page.evaluate(() => document.readyState)).toBe('interactive');
	await expect(door(page)).toBeInViewport({ ratio: 1 });
});

test('a page that finishes loading after the keyboard is back stays where it is', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	const link = page.locator('footer a[href^="https://loop"]');
	await page.mouse.move(400, 300);
	await page.mouse.wheel(0, 20_000);
	await expect(link).toBeInViewport();
	await link.click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	let come = () => {};
	const held = new Promise<void>((done) => (come = done));
	await page.route(/\.(avif|webp)/, async (r) => {
		await held;
		await r.continue();
	});
	await page.goBack({ waitUntil: 'commit' });
	await expect(link).toBeFocused({ timeout: 15_000 });
	expect(await page.evaluate(() => document.readyState)).toBe('interactive');
	await page.evaluate(() => {
		const w = window as unknown as { __tops: number[] };
		w.__tops = [];
		const look = () => {
			w.__tops.push(Math.round(document.querySelector('footer a[href^="https://loop"]')!.getBoundingClientRect().top));
			requestAnimationFrame(look);
		};
		requestAnimationFrame(look);
	});
	await page.waitForTimeout(200);
	come();
	await page.waitForLoadState('load');
	await page.waitForTimeout(700);
	const tops = await page.evaluate(() => (window as unknown as { __tops: number[] }).__tops);
	expect(tops.length).toBeGreaterThan(10);
	expect([...new Set(tops.map((t) => Math.abs(t - tops[0]) > 40))], tops.join(' ')).toEqual([false]);
	expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
});

test('a link to another place on the page, before it has loaded, leaves the scroll to the browser', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	await door(page).click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	await page.route(/\.(avif|webp)/, () => {});
	await page.goBack({ waitUntil: 'commit' });
	await expect(door(page)).toBeFocused({ timeout: 15_000 });
	expect(await page.evaluate(() => history.scrollRestoration)).toBe('manual');
	await page.evaluate(() => {
		const a = document.createElement('a');
		a.href = '#feel-title';
		document.body.append(a);
		a.click();
	});
	await expect(page).toHaveURL(/#feel-title$/);
	// Not page.goBack(): it would wait for a `load` that never comes.
	await page.evaluate(() => history.back());
	await expect(page).not.toHaveURL(/#/);
	expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
});

test('Back flies home also when the scene had stopped before the app came', async ({ page }) => {
	test.setTimeout(180_000);
	await atLoop(page, 1);
	await page.route('https://loop.liveintently.app/**', async (r) => {
		await new Promise((done) => setTimeout(done, 2500));
		await r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>App</title><h1>App</h1>' });
	});
	// The page does this by itself: nothing can be asked of it while it is being left.
	await page.evaluate(() => {
		const w = window as unknown as { __intentlyHero: { fill: number } };
		const look = () => {
			if (w.__intentlyHero.fill < 1) return requestAnimationFrame(look);
			setTimeout(() => document.querySelector<HTMLCanvasElement>('canvas.hero-world')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(), 500);
		};
		look();
		addEventListener('pagehide', () => sessionStorage.setItem('left-as', document.documentElement.className));
	});
	await door(page).click({ noWaitAfter: true });
	await page.waitForURL('https://loop.liveintently.app/**');
	await watchArrival(page);
	await page.goBack({ waitUntil: 'commit' });
	await expect(html(page)).toHaveClass(/returning/);
	await expect(door(page)).toBeFocused({ timeout: 30_000 });
	const left = await page.evaluate(() => sessionStorage.getItem('left-as'));
	expect(left).toContain('stage-off');
	expect(left).not.toContain('leaving');
	await expect(door(page)).toBeInViewport({ ratio: 1 });
});
