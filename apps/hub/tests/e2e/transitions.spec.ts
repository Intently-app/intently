/** Page to page within the hub: the chosen hour grows into its chapter (src/scripts/transitions.ts). */
import { test, expect } from '@playwright/test';
import { CHAPTERS } from '../../src/data/chapters.ts';
import { keepLive, noAnalytics } from './helpers.ts';

const PAGES = ['/', ...CHAPTERS.map((c) => c.path), '/about/', '/contact/', '/legal/privacy/', '/legal/terms/', '/no-such-page/'];

test('no page names more than one element for a transition', async ({ page }) => {
	test.setTimeout(120_000);
	// The names are the same with the live world or without it; without, the pages load quickly.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await noAnalytics(page);
	for (const path of PAGES) {
		await page.goto(path);
		const named = await page.evaluate(() => [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).viewTransitionName).filter((n) => n && n !== 'none'));
		expect(new Set(named).size, path).toBe(named.length);
		expect(named.length, path).toBeLessThanOrEqual(1);
	}
});

test('while a transition runs, each page names one element at most, and an hour\'s page its hour', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop-chrome', 'view transitions: Chromium');
	test.setTimeout(150_000);
	await noAnalytics(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.addInitScript(() => {
		// Without WebGL the pages are still, and quick to paint: a slow first paint makes the browser skip the transition.
		HTMLCanvasElement.prototype.getContext = () => null;
		const w = window as unknown as { __names(): string[]; __arrived: string[] | null | undefined };
		w.__names = () => [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).viewTransitionName).filter((n) => n && n !== 'none');
		addEventListener('pagereveal', (e) => {
			const vt = (e as Event & { viewTransition: ViewTransition | null }).viewTransition;
			if (vt) void vt.ready.then(() => { w.__arrived = w.__names(); }, () => { w.__arrived = null; });
			else w.__arrived = null;
		});
	});
	const chapters = new Set(CHAPTERS.map((c) => c.path));
	// Through every page in turn, and from each hour home.
	const route = [...PAGES, ...CHAPTERS.flatMap((c) => ['/', c.path])];
	let ran = 0;
	const hours: string[] = [];
	await page.goto(route[0]);
	for (const [i, to] of route.entries()) {
		if (!i || to === route[i - 1]) continue;
		const from = route[i - 1];
		// Registered after the page's own handlers, so it sees what they named.
		await page.evaluate(() => addEventListener('pageswap', () => {
			sessionStorage.setItem('left', JSON.stringify((window as unknown as { __names(): string[] }).__names()));
		}));
		await page.evaluate((path) => { sessionStorage.removeItem('left'); setTimeout(() => location.assign(path), 0); }, to);
		await page.waitForURL(`**${to}`);
		await page.waitForFunction(() => (window as unknown as { __arrived?: unknown }).__arrived !== undefined);
		const { left, arrived } = await page.evaluate(() => ({
			left: JSON.parse(sessionStorage.getItem('left') ?? 'null') as string[] | null,
			arrived: (window as unknown as { __arrived: string[] | null }).__arrived,
		}));
		const names = (n: string[] | null) => (n ?? []).filter((x) => x !== 'root');
		expect(left, `${from} was left`).not.toBeNull();
		expect(names(left).length, `leaving ${from} for ${to}`).toBeLessThanOrEqual(1);
		expect(names(arrived).length, `arriving at ${to} from ${from}`).toBeLessThanOrEqual(1);
		if (!arrived) continue;
		ran++;
		// (From one hour to another it is the strip that was pressed that opens up: the next test.)
		if (chapters.has(from) && !chapters.has(to)) expect(names(left), `leaving ${from}`).toEqual(['chapter-hour']);
		// A page revealed before its hour is parsed has nothing to name yet, and cross-fades: rare, but the browser's choice.
		if (chapters.has(to)) hours.push(names(arrived)[0] ?? '');
		// Let it end before going on: the name goes with it.
		await page.waitForFunction(() => !(window as unknown as { __names(): string[] }).__names().includes('chapter-hour'));
	}
	expect(ran, 'transitions that really ran').toBeGreaterThan(route.length / 2);
	expect(new Set(hours.filter(Boolean))).toEqual(new Set(['chapter-hour']));
	expect(hours.filter(Boolean).length, 'hours that carried over').toBeGreaterThan(hours.length / 2);
});

test('the hour carries over from one chapter to the next, and the name is let go after', async ({ page }, info) => {
	// The home page works the same way. Here everything is drawn in software, and the browser skips a
	// cross-document transition when the new page is slow to first paint; so: up to three tries, and
	// the naming is checked on the first transition that runs.
	test.skip(info.project.name !== 'desktop-chrome', 'view transitions: Chromium');
	test.setTimeout(150_000);
	await noAnalytics(page);
	await keepLive(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.addInitScript(() => {
		addEventListener('pagereveal', (e) => {
			const vt = (e as Event & { viewTransition: ViewTransition | null }).viewTransition;
			const w = window as unknown as { __revealed: string | null };
			w.__revealed = vt ? 'pending' : null;
			// Read once the page's own handler (in the head, after this one) has named it.
			void vt?.ready.then(() => { w.__revealed = document.querySelector<HTMLElement>('main[data-chapter] .view')?.style.viewTransitionName ?? ''; }, () => { w.__revealed = 'skipped'; });
		});
	});
	let named: string | null = null;
	for (let i = 0; i < 3 && !named; i++) {
		await page.goto('/time/');
		await page.locator('nav.onward a.next').click();
		await page.waitForURL(/\/attention\/$/);
		await page.waitForTimeout(1500);
		const r = await page.evaluate(() => (window as unknown as { __revealed: string | null }).__revealed);
		if (r && r !== 'skipped' && r !== 'pending') named = r;
	}
	expect(named).toBe('chapter-hour');
	await expect.poll(() => page.locator('main .view').evaluate((el) => (el as HTMLElement).style.viewTransitionName)).toBe('');
});

test('with reduced motion there is no page transition', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop-chrome', 'view transitions: Chromium');
	await noAnalytics(page);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.addInitScript(() => addEventListener('pagereveal', (e) => {
		(window as unknown as { __vt: boolean }).__vt = !!(e as Event & { viewTransition: unknown }).viewTransition;
	}));
	await page.goto('/time/');
	await page.locator('nav.onward a.next').click();
	await page.waitForURL(/\/attention\/$/);
	expect(await page.evaluate(() => (window as unknown as { __vt: boolean }).__vt)).toBe(false);
});
