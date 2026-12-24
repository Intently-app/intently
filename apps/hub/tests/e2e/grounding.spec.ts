/**
 * The creatures stand on the ground, measured in the drawn picture: each is drawn at rest with nothing
 * around it, the lowest row it reaches is its feet, and that row must be where the ground is.
 */
import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { hourLive, keepLive, noAnalytics } from './helpers.ts';

/**
 * Where the lowest row of each is when it stands right, in steps above the ground under its middle. The
 * camera looks down, so what is nearer than its middle shows a little lower: Joma's drops the most.
 */
const STANDS = { time: -0.07, attention: -0.13, health: -0.1, wealth: -0.1, relationships: -0.08, self: 0.02, faith: 0 };
type Hero = { alone: boolean; frames: number; footing: { ground: number; step: number } };

/** The lowest row of the canvas with anything on it, 0 … 1 down. */
async function lowest(page: Page): Promise<number> {
	const box = (await page.locator('canvas.hero-world').boundingBox())!;
	const { data, info } = await sharp(await page.screenshot({ clip: box, scale: 'css', animations: 'allow' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
	for (let y = info.height - 1; y >= 0; y--) {
		let n = 0;
		for (let i = y * info.width * 3; i < (y + 1) * info.width * 3; i += 3) n += +(Math.max(data[i], data[i + 1], data[i + 2]) > 40);
		if (n >= 3) return (y + 1) / info.height;
	}
	return 0;
}

test.beforeEach(async ({ page }, info) => {
	test.skip(!['desktop-chrome', 'android'].includes(info.project.name), 'the same drawing everywhere: Chromium is enough');
	await noAnalytics(page);
	await keepLive(page);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
});

for (const [id, stands] of Object.entries(STANDS)) {
	test(`${id}: its creature stands on the ground, not over it or in it`, async ({ page }) => {
		test.setTimeout(90_000);
		await page.goto(`/${id}/`);
		test.skip(!(await hourLive(page)), 'no WebGL2 in this browser');
		await page.addStyleTag({ content: 'body, body * { visibility: hidden !important } canvas.hero-world { visibility: visible !important }' });
		await page.evaluate(() => {
			const h = (window as unknown as { __intentlyHero: Hero }).__intentlyHero;
			h.alone = true;
			return new Promise<void>((done) => {
				const until = h.frames + 3;
				const look = () => (h.frames >= until ? done() : requestAnimationFrame(look));
				look();
			});
		});
		const above: number[] = [];
		for (let i = 0; i < 5; i++) {
			const feet = await lowest(page);
			const { ground, step } = await page.evaluate(() => (window as unknown as { __intentlyHero: Hero }).__intentlyHero.footing);
			expect(feet, 'the creature is drawn').toBeGreaterThan(0);
			above.push(+((ground - feet) / step).toFixed(3));
			await page.waitForTimeout(150);
		}
		const middle = [...above].sort((a, b) => a - b)[2];
		expect(Math.abs(middle - stands), `steps above the ground: ${above.join(', ')}; it stands at ${stands}`).toBeLessThan(0.12);
	});
}
