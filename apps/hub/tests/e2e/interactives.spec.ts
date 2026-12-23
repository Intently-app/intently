/**
 * The seven acts and the seven app pieces: their numbers are right, they answer touch, mouse and
 * keyboard, what the visitor did goes with them into the app, and without the live world the still
 * example further down follows the controls.
 */
import { test, expect, type Page } from '@playwright/test';
import { lifeWeeks, setAside, visitsLeft, weeksLived } from '@intently/day/lib/math';
import { pondFill, pondStage } from '@intently/day/world/pond';
import { POND_NOTES, YEARS } from '../../src/scripts/feel/wealth.ts';
import { RUN_CUES } from '../../src/scripts/feel/health.ts';
import { CHAPTERS } from '../../src/data/chapters.ts';
import { collectErrors, hourLive, isChromium, keepLive, skipSplash } from './helpers.ts';

const fmt = (n: number) => Math.floor(n).toLocaleString('en');
const desktops = ['desktop-chrome', 'desktop-safari'];

async function setRange(page: Page, selector: string, value: number) {
	await page.locator(selector).evaluate((el: HTMLInputElement, v) => {
		el.value = String(v);
		el.dispatchEvent(new Event('input', { bubbles: true }));
	}, value);
}

/** Presses a button and keeps it down until `until` says so. */
async function hold(page: Page, selector: string, until: () => Promise<unknown>) {
	const button = page.locator(selector);
	await button.scrollIntoViewIfNeeded();
	const box = (await button.boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await until();
	await page.mouse.up();
}

const level = (page: Page, id: string, key: string) => async () => +((await page.locator(`[data-feel="${id}"]`).getAttribute(`data-${key}`)) ?? 0);
const cue = (page: Page, id: string) => page.locator(`[data-feel="${id}"] [data-cue]`);

test.beforeEach(async ({ page }) => {
	await skipSplash(page);
	await keepLive(page);
	// The acts work the same with or without the scene behind them; without it they are quick to check.
	await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('time', () => {
	test('your weeks follow your age, and this week goes with you into Loop', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/time/');
		for (const age of [30, 42, 65, 95]) {
			await setRange(page, '[data-age]', age);
			await expect(page.locator('[data-out="lived"]')).toHaveText(fmt(weeksLived(age)));
			if (age < 80) {
				await expect(page.locator('[data-out="ahead"]')).toHaveText(fmt(lifeWeeks(80) - weeksLived(age)));
				await expect(page.locator('[data-past]')).toBeHidden();
			} else {
				// Past eighty nobody is told a number of weeks "ahead".
				await expect(page.locator('[data-past]')).toBeVisible();
				await expect(page.locator('[data-ahead-line]')).toBeHidden();
			}
		}
		await setRange(page, '[data-age]', 42);
		await expect(page.locator('[data-piece="loop"] [data-week]')).toContainText(fmt(weeksLived(42) + 1));
		await expect(page.locator('.feel svg.weeks [data-lived]')).toHaveAttribute('height', String(42 * 10));
		expect(errors).toEqual([]);
	});

	test('the slider works from the keyboard', async ({ page }, info) => {
		test.skip(!desktops.includes(info.project.name), 'keyboard on desktops');
		await page.goto('/time/');
		await page.locator('[data-age]').focus();
		await page.keyboard.press('ArrowRight');
		await page.keyboard.press('ArrowRight');
		await expect(page.locator('[data-out="age"]')).toHaveText('32');
	});

	test('Loop finds each task a gap, and gives it back', async ({ page }) => {
		await page.goto('/time/');
		const tasks = page.locator('[data-piece="loop"] [data-task]');
		await expect(tasks).toHaveCount(3);
		const states = async () => tasks.evaluateAll((els) => els.map((e) => e.getAttribute('aria-pressed')));
		for (const t of await tasks.all()) if ((await t.getAttribute('aria-pressed')) === 'false') await t.click();
		expect(await states()).toEqual(['true', 'true', 'true']);
		await expect(page.locator('[data-piece="loop"] [data-say]')).toContainText('Room for all three');
		await tasks.first().click();
		expect(await states()).toEqual(['false', 'true', 'true']);
	});
});

test.describe('attention', () => {
	test('holding one slow breath quiets the morning', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/attention/');
		await hold(page, '[data-breathe]', async () => {
			await expect(page.locator('[data-breathe]')).toHaveAttribute('aria-pressed', 'true');
			await expect(cue(page, 'attention')).toHaveText('Breathe in…');
			await expect.poll(level(page, 'attention', 'calm'), { timeout: 12_000 }).toBeGreaterThanOrEqual(100);
		});
		await expect(cue(page, 'attention')).toContainText('That gap');
		expect(errors).toEqual([]);
	});

	test('a single tap guides the breath for you', async ({ page }) => {
		await page.goto('/attention/');
		await page.locator('[data-breathe]').click();
		await expect.poll(level(page, 'attention', 'calm'), { timeout: 12_000 }).toBeGreaterThanOrEqual(100);
	});

	test('letting go early: the noise creeps back', async ({ page }) => {
		await page.goto('/attention/');
		await hold(page, '[data-breathe]', () => page.waitForTimeout(1500));
		const calm = await level(page, 'attention', 'calm')();
		expect(calm).toBeGreaterThan(10);
		expect(calm).toBeLessThan(100);
		await expect.poll(level(page, 'attention', 'calm')).toBeLessThan(calm);
	});

	test('the space bar holds a breath too', async ({ page }, info) => {
		test.skip(!desktops.includes(info.project.name), 'keyboard on desktops');
		await page.goto('/attention/');
		await page.locator('[data-breathe]').focus();
		await page.keyboard.down(' ');
		await expect.poll(level(page, 'attention', 'calm'), { timeout: 12_000 }).toBeGreaterThanOrEqual(100);
		await page.keyboard.up(' ');
	});

	test('Respite\'s pause takes either answer, without a word of blame', async ({ page }) => {
		await page.goto('/attention/');
		const say = page.locator('[data-piece="respite"] [data-say]');
		await page.locator('[data-answer="on"]').click();
		const on = await say.textContent();
		await page.locator('[data-answer="away"]').click();
		await expect(say).not.toHaveText(on!);
		for (const text of [on!, (await say.textContent())!]) expect(text).not.toMatch(/fail|again\?|weak|wast|should/i);
	});
});

test.describe('health', () => {
	test('holding runs a short way together; a tap runs it for you', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/health/');
		await hold(page, 'button[data-run]', () => expect.poll(level(page, 'health', 'run'), { timeout: 15_000 }).toBeGreaterThanOrEqual(100));
		await expect(cue(page, 'health')).toHaveText(RUN_CUES[3]);
		await page.reload();
		await page.locator('button[data-run]').click();
		await expect.poll(level(page, 'health', 'run'), { timeout: 15_000 }).toBeGreaterThanOrEqual(100);
		expect(errors).toEqual([]);
	});

	test('PaceShift moves the week when the run felt hard, and leaves it when it went to plan', async ({ page }) => {
		await page.goto('/health/');
		const km = () => page.locator('[data-piece="paceshift"] [data-km]').allTextContents();
		const planned = await km();
		await page.locator('[data-felt="hard"]').click();
		await expect.poll(km).not.toEqual(planned);
		const sum = (v: string[]) => v.reduce((n, k) => n + (parseFloat(k) || 0), 0);
		expect(sum(await km()), 'a hard run never adds distance').toBeLessThan(sum(planned));
		await page.locator('[data-felt="planned"]').click();
		await expect.poll(km).toEqual(planned);
	});
});

test.describe('wealth', () => {
	test('a small amount over ten years, in your currency; nothing is converted', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/wealth/');
		const coffee = page.getByRole('button', { name: /A coffee/ });
		await coffee.click();
		await expect(coffee).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('[data-out="perDay"]')).toHaveText('4');
		await expect(page.locator('[data-out="year"]')).toHaveText(setAside(4, 1).toLocaleString('en'));
		await expect(page.locator('[data-out="total"]')).toHaveText(setAside(4, YEARS).toLocaleString('en'));
		// Taka brings its own everyday prices: 80, not 4 at some exchange rate.
		await page.locator('[data-currency]').selectOption('BDT');
		await expect(coffee).toContainText('80');
		await expect(page.locator('[data-out="total"]')).toHaveText(/292,000$/);
		await page.locator('[data-currency]').selectOption('USD');
		await expect(page.locator('[data-out="perDay"]')).toHaveText('$4');
		await page.getByRole('button', { name: /A subscription/ }).click();
		await expect(page.locator('[data-out="perDay"]')).toHaveText('$0.50');
		expect(errors).toEqual([]);
	});

	test('the pond fills with the amount, alike in any currency', async ({ page }) => {
		await page.goto('/wealth/');
		const feel = page.locator('[data-feel="wealth"]');
		for (const leak of await page.locator('[data-leak]').all()) {
			await leak.click();
			const stage = pondStage(pondFill(setAside(+(await leak.getAttribute('data-leak'))!, YEARS)));
			for (const cur of ['', 'BDT']) {
				await page.locator('[data-currency]').selectOption(cur);
				await expect(feel).toHaveAttribute('data-pond', String(stage));
				await expect(page.locator('[data-pond-note]')).toHaveText(POND_NOTES[stage]);
			}
		}
		// It describes a picture that isn't drawn here, so it isn't shown.
		await expect(page.locator('[data-pond-note]')).toBeHidden();
	});

	test('what you picked is the entry Hisab writes, and it always balances', async ({ page }) => {
		await page.goto('/wealth/');
		await page.getByRole('button', { name: /A delivery fee/ }).click();
		await page.locator('[data-currency]').selectOption('USD');
		const hisab = page.locator('[data-piece="hisab"]');
		await expect(hisab.locator('[data-said]')).toContainText('Delivery fee, $3');
		for (const [paid, account] of [['card', /Liabilities/], ['bank', /Assets/], ['cash', /Assets:Cash/]] as const) {
			await hisab.locator(`[data-paid="${paid}"]`).click();
			await expect(hisab.locator('[data-from]')).toHaveText(account);
			const [d, c] = [await hisab.locator('tfoot [data-debit]').textContent(), await hisab.locator('tfoot [data-credit]').textContent()];
			expect(d).toBe('$3');
			expect(c).toBe(d);
		}
	});
});

test.describe('relationships', () => {
	test('the visits ahead follow their age and how often you see them', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/relationships/');
		for (const [age, per] of [[60, 4], [72, 12], [30, 1], [90, 6]]) {
			await setRange(page, '[data-their-age]', age);
			await setRange(page, '[data-per-year]', per);
			const n = visitsLeft(age, per);
			await expect(page.locator('[data-feel="relationships"]')).toHaveAttribute('data-visits', String(n));
			await expect(page.locator('.feel svg.visits circle')).toHaveCount(n);
			if (n > 0) await expect(page.locator('[data-out="visits"]')).toHaveText(n.toLocaleString('en'));
			else await expect(page.locator('[data-none]')).toBeVisible();
		}
		// Not everyone has this person any more. The page knows that.
		await expect(page.getByText('You\'re welcome to skip this one.')).toBeVisible();
		expect(errors).toEqual([]);
	});

	test('TwoHearts keeps their answer closed until yours is in', async ({ page }) => {
		await page.goto('/relationships/');
		const hearts = page.locator('[data-piece="twohearts"]');
		await expect(hearts.locator('[data-their-answer]')).toBeHidden();
		await expect(hearts.locator('[data-sealed]')).toBeVisible();
		const pick = hearts.locator('[data-mine-pick]').nth(1);
		const mine = (await pick.textContent())!;
		await pick.click();
		await expect(hearts.locator('[data-mine]')).toHaveText(mine);
		await expect(hearts.locator('[data-mine]')).toBeFocused();
		await expect(hearts.locator('[data-their-answer]')).toBeVisible();
		await expect(hearts.locator('[data-sealed]')).toBeHidden();
	});
});

test.describe('self', () => {
	test('the words you choose build the sentence, and go with you to Mirror', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/self/');
		await page.locator('[data-act="rested"]').click();
		await page.locator('[data-act="kind"]').click();
		const said = page.locator('[data-feel="self"] [data-becoming]');
		await expect(said).toHaveText(/^(kind and rested|rested and kind)$/);
		await expect(page.locator('[data-piece="mirror"] [data-say]')).toContainText((await said.textContent())!);
		await page.locator('[data-act="kind"]').click();
		await expect(said).toHaveText('rested');
		const name = page.locator('[data-piece="mirror"] [data-name]');
		const first = await name.textContent();
		await page.locator('[data-piece="mirror"] [data-style]').nth(2).click();
		await expect(name).not.toHaveText(first!);
		expect(errors).toEqual([]);
	});

	test('holding still sharpens the reflection', async ({ page }, info) => {
		test.skip(!isChromium(info), 'the reflection is in the live scene');
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await page.goto('/self/');
		expect(await hourLive(page)).toBe(true);
		await expect.poll(level(page, 'self', 'stillness'), { timeout: 15_000 }).toBe(100);
		await expect(cue(page, 'self')).toHaveText('There you are.');
	});
});

test.describe('faith', () => {
	test('holding the lantern lights the night, and it stays lit', async ({ page }) => {
		const errors = collectErrors(page);
		await page.goto('/faith/');
		await hold(page, '[data-lantern]', async () => {
			await expect(cue(page, 'faith')).toHaveText('Slowly…');
			await expect.poll(level(page, 'faith', 'light'), { timeout: 15_000 }).toBeGreaterThanOrEqual(100);
		});
		await expect(cue(page, 'faith')).toHaveText('Stay as long as you like.');
		await page.waitForTimeout(1200);
		expect(await level(page, 'faith', 'light')()).toBe(100);
		expect(errors).toEqual([]);
	});

	test('a tap lets the lantern brighten on its own', async ({ page }) => {
		await page.goto('/faith/');
		await page.locator('[data-lantern]').click();
		await expect.poll(level(page, 'faith', 'light'), { timeout: 15_000 }).toBeGreaterThanOrEqual(100);
	});
});

// In the live scene, finishing the act brings the app in by itself.
test.describe('the act, done, turns into the app', () => {
	const finish: Record<string, (page: Page) => Promise<unknown>> = {
		time: (p) => p.locator('[data-open]').click(),
		attention: (p) => p.locator('[data-breathe]').click(),
		health: (p) => p.locator('button[data-run]').click(),
		wealth: (p) => p.locator('[data-open]').click(),
		relationships: (p) => p.locator('[data-open]').click(),
		self: (p) => p.locator('[data-open]').click(),
		faith: (p) => p.locator('[data-lantern]').click(),
	};
	for (const c of CHAPTERS) {
		test(c.id, async ({ page }, info) => {
			test.skip(info.project.name !== 'desktop-chrome', 'one browser: the acts themselves are checked in all of them');
			test.setTimeout(90_000);
			await page.emulateMedia({ reducedMotion: 'no-preference' });
			const errors = collectErrors(page);
			await page.goto(c.path);
			expect(await hourLive(page)).toBe(true);
			await finish[c.id](page);
			await expect(page.locator('.view')).toHaveAttribute('data-at', 'app', { timeout: 45_000 });
			await expect(page.getByRole('heading', { level: 2, name: c.inside.title })).toBeInViewport();
			await expect.poll(() => page.locator('.thing').evaluate((el) => +getComputedStyle(el).opacity), { timeout: 20_000 }).toBeGreaterThan(0.95);
			expect(errors).toEqual([]);
		});
	}
});

test('nothing you choose can leave the page: requests to other sites are blocked', async ({ page }, info) => {
	test.skip(info.project.name !== 'desktop-chrome', 'one browser proves the policy');
	await page.goto('/wealth/');
	const result = await page.evaluate(async () => {
		try {
			await fetch('https://example.com/collect', { method: 'POST', body: 'amount=5' });
			return 'sent';
		} catch {
			return 'blocked';
		}
	});
	expect(result).toBe('blocked');
	// Its own contact form still works.
	const own = await page.evaluate(async () => (await fetch('/api/contact', { method: 'POST', body: new FormData() })).status);
	expect(own).not.toBe(0);
});
