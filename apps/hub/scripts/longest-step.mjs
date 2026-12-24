/**
 * The longest the page is held up in one go while the planet arrives, in ms on a processor slowed 4x.
 *
 *   node apps/hub/scripts/longest-step.mjs <base url> [runs] [path…]
 *
 * It reads processor time from a trace and multiplies it, instead of slowing the browser and reading the
 * clock: on a busy computer the clock counts other programs too. What noise is left only adds (a Mac may
 * put the browser on its slow cores), so each page is judged by its middle run. `CHROME` is a browser to
 * use instead of Playwright's own; it needs a real graphics chip.
 */
import { chromium } from '@playwright/test';

const [base, runs = '5', ...paths] = process.argv.slice(2);
if (!base) throw new Error('usage: longest-step.mjs <base url> [runs] [path…]');
const browser = await chromium.launch({
	...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }),
	args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});

/** Every task of the page's own thread after the 3D was asked for, longest first. */
async function steps(path) {
	const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
	const page = await context.newPage();
	await page.route(/googletagmanager\.com|google-analytics\.com/, (r) => r.abort());
	const cdp = await browser.newBrowserCDPSession();
	const events = [];
	cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
	await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline'] } });
	await page.goto(new URL(path, base).href);
	await page.waitForFunction(() => /hero-live|world-live/.test(document.documentElement.className), null, { timeout: 40_000 });
	await page.waitForTimeout(900);
	const complete = new Promise((done) => cdp.once('Tracing.tracingComplete', done));
	await cdp.send('Tracing.end');
	await complete;
	await context.close();
	const thread = (e) => `${e.pid}:${e.tid}`;
	const main = new Set(events.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain').map(thread));
	const asked = Math.min(...events.filter((e) => e.name === 'ResourceSendRequest' && /\/(hero|run)\./.test(e.args.data.url)).map((e) => e.ts));
	return events.filter((e) => e.name === 'RunTask' && e.tdur > 0 && e.ts > asked && main.has(thread(e))).map((e) => (e.tdur / 1000) * 4).sort((a, b) => b - a);
}

let worst = 0;
for (const path of paths.length ? paths : ['/', '/time/', '/attention/', '/health/', '/wealth/', '/relationships/', '/self/', '/faith/']) {
	const longest = [];
	for (let i = 0; i < +runs; i++) longest.push(Math.round((await steps(path))[0]));
	longest.sort((a, b) => a - b);
	const middle = longest[longest.length >> 1];
	worst = Math.max(worst, middle);
	console.log(path.padEnd(16), String(middle).padStart(4), `  of ${longest.join(' ')}`);
}
await browser.close();
console.log(`the longest of the middle runs: ${worst} ms`);
