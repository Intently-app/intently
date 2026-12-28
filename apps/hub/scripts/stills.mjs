/**
 * The still pictures the pages open on (src/stills/<scene>[-act]-<wide|tablet|tall|short>.<avif|webp>), taken from
 * the live planet on the real pages, so that it can take over from them without anything moving.
 *
 *   pnpm --filter @intently/hub-site run dev          (in another terminal)
 *   node apps/hub/scripts/stills.mjs [http://localhost:4321] [scene | shape …]
 *
 * An app's own site (Loop, PaceShift, TwoHearts, Mirror) has its first screen (`-site`, and `-side` where
 * the card is not beside it) and its goodbye (`-bye`), in apps/<app>/src/stills:
 *
 *   pnpm --filter @intently/loop-site run dev
 *   node apps/hub/scripts/stills.mjs --app loop [http://localhost:4321] [shape …]
 *
 * Run it after changing how a place looks (packages/planet) and commit the pictures: they need a real
 * graphics card, so the build doesn't make them.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { hourOf } from '@intently/day/hours';

const args = process.argv.slice(2);
const app = args[0] === '--app' ? args.splice(0, 2)[1] : undefined;
const base = args[0]?.startsWith('http') ? args.shift() : 'http://localhost:4321';
const out = path.join(import.meta.dirname, app ? `../../${app}/src/stills` : '../src/stills');
const HOURS = ['time', 'attention', 'health', 'wealth', 'relationships', 'self', 'faith'];
/** The same shapes as STILL in packages/planet/src/shots.ts. */
const SHAPES = { wide: { width: 2200, height: 1000, k: 1 }, tablet: { width: 768, height: 1024, k: 1.5 }, tall: { width: 390, height: 844, k: 2 }, short: { width: 390, height: 664, k: 2 } };
// The words are read over it, so nobody looks for detail in the picture: it may be small.
const TYPES = { avif: { quality: 50, effort: 5 }, webp: { quality: 68, effort: 5 } };

// Written at the very end: the dev server reloads its pages when these files change.
const done = [];
const browser = await chromium.launch({ channel: process.env.CHROME ? undefined : 'chromium', executablePath: process.env.CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function take(name, shape) {
	const { width, height, k } = SHAPES[shape];
	const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: k, reducedMotion: 'no-preference' });
	await page.route(/googletagmanager|google-analytics/, (r) => r.fulfill({ body: '' }));
	// Drawn at twice the size the picture will have, and never given up on.
	await page.addInitScript((scale) => Object.assign(window, { __intentlyPatience: true, __intentlyScale: scale }), k * (k === 1 ? 2 : 1.5));
	const act = name.endsWith('-act') || !!app;
	await page.goto(act && !app ? `${base}/${name.replace('-act', '')}/` : `${base}/`);
	if (!act && name !== 'prologue') await page.evaluate((id) => {
		const r = document.querySelector(`[data-scene="${id}"]`).getBoundingClientRect();
		scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight / 2, behavior: 'instant' });
	}, name);
	await page.waitForFunction(() => /world-live|hero-live/.test(document.documentElement.className), null, { timeout: 60_000 });
	await page.addStyleTag({ content: 'body, body * { visibility: hidden !important } canvas.world, canvas.hero-world { visibility: visible !important; }' });
	if (app && !name.endsWith('-site')) {
		await page.evaluate(() => scrollTo({ top: document.querySelector('[data-hour-end]').getBoundingClientRect().top + scrollY, behavior: 'instant' }));
		await page.waitForFunction(() => window.__intentlyHero.doing === 'wave');
		// In the middle of its wave, or done with it.
		if (name.endsWith('-bye')) await page.waitForTimeout(1250);
		else await page.waitForFunction(() => window.__intentlyHero.doing === '');
	}
	// Settled and awake, between one jump and the next.
	if (!name.endsWith('-bye')) await page.waitForTimeout(act ? 1700 : 3000);
	const shot = await page.screenshot({ type: 'png' });
	const sizes = [];
	for (const [type, options] of Object.entries(TYPES)) {
		const data = await sharp(shot).resize(width * k, height * k)[type](options).toBuffer();
		done.push([`${name}-${shape}.${type}`, data]);
		sizes.push(`${type} ${(data.length / 1024).toFixed(0)} KB`);
	}
	console.log(`${name}-${shape}: ${sizes.join(', ')}`);
	await page.close();
}

const only = (all) => { const some = args.filter((a) => all.includes(a)); return some.length ? some : all; };
const hour = app && hourOf(app).id;
const names = app ? [`${hour}-site`, `${hour}-side`, `${hour}-bye`] : only(['prologue', ...HOURS, ...HOURS.map((h) => `${h}-act`)]);
const shapes = only(Object.keys(SHAPES));
const jobs = names.flatMap((n) => shapes.filter((s) => s === 'wide' || !n.endsWith('-side')).map((s) => [n, s]));
await Promise.all(Array.from({ length: 3 }, async () => {
	for (let job = jobs.shift(); job; job = jobs.shift()) await take(...job);
}));
await browser.close();
await mkdir(out, { recursive: true });
for (const [name, data] of done) await writeFile(path.join(out, name), data);
