/**
 * Does Chrome really use the page it loaded ahead? Checks the live sites:
 *   node apps/hub/scripts/check-prerender.mjs [hour app]…      e.g. time loop attention respite
 *
 * For each hour it goes to the app twice in a Chrome of its own with an empty profile: once after resting
 * on the link (the app's page must have been prerendered: activationStart > 0), once without (it must be 0).
 * On a slow line the page may not be ready in time, so what fails is tried once more with longer waits.
 *
 * This isn't a Playwright test because Chrome never prerenders while a debugger is attached
 * ("PrerenderingDisabledByDevTools"). So the page is told to hover and click by itself, the debugger lets
 * go, and comes back only to read the result.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HUB = 'https://liveintently.app';
const CHROME = process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const HOVER = 3000; // ms after the debugger lets go
const CLICK = 8000;
const ARRIVE = 7000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Every Chrome still running, with its profile: nothing of them stays behind, also when this is stopped halfway. */
const open = new Map();
/** A Chrome that never started has no pid, and kill() would then reach everything in this process group. */
const stop = (chrome, signal) => chrome.pid && chrome.kill(signal);
process.on('exit', () => {
	for (const [chrome, profile] of open) {
		stop(chrome, 'SIGKILL');
		rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
	}
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(1));

async function until(what, ms, f) {
	for (const end = Date.now() + ms; Date.now() < end; await wait(250)) {
		const v = await Promise.resolve().then(f).catch(() => null);
		if (v) return v;
	}
	throw new Error(`gave up waiting for ${what}`);
}

/** A bare debugger connection to one page; `close()` really detaches it. */
async function attach(url) {
	const ws = new WebSocket(url);
	await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('no connection to Chrome')); });
	const waiting = new Map();
	let id = 0;
	ws.onmessage = (m) => {
		const d = JSON.parse(m.data);
		waiting.get(d.id)?.ok(d.result ?? {});
		waiting.delete(d.id);
	};
	const closed = new Promise((done) => {
		ws.onclose = () => {
			for (const { no } of waiting.values()) no(new Error('Chrome has gone'));
			done();
		};
	});
	const send = (method, params = {}) => new Promise((ok, no) => {
		if (ws.readyState !== WebSocket.OPEN) return no(new Error('Chrome has gone'));
		waiting.set(++id, { ok, no });
		ws.send(JSON.stringify({ id, method, params }));
	});
	return {
		send,
		run: async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value,
		close: () => (ws.close(), closed),
	};
}

/** The app page's activationStart after going there from the hour, with or without resting on the link first; every wait `slow` times as long. */
async function visit(hour, app, hover, slow) {
	const profile = mkdtempSync(join(tmpdir(), 'prerender-'));
	const chrome = spawn(CHROME, [
		`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--headless=new', '--no-first-run', '--no-default-browser-check', '--window-size=1280,800',
		// These visits aren't visitors: neither Google nor Cloudflare's own counter hears of them.
		'--host-resolver-rules=MAP *.google-analytics.com ~NOTFOUND, MAP *.googletagmanager.com ~NOTFOUND, MAP *.cloudflareinsights.com ~NOTFOUND', 'about:blank',
	], { stdio: 'ignore' });
	open.set(chrome, profile);
	const gone = new Promise((r) => chrome.once('exit', r));
	chrome.once('error', (e) => { console.error(`Can't start Chrome (${e.message}). Set CHROME to its path.`); process.exit(2); });
	try {
		const port = await until('Chrome', 15_000 * slow, () => readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
		const pages = async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter((t) => t.type === 'page');
		const page = await attach((await until('a page', 10_000 * slow, async () => (await pages())[0])).webSocketDebuggerUrl);
		await page.send('Page.navigate', { url: `${HUB}/${hour}/` });
		const stage = `document.querySelector('.view')?.dataset.at`;
		await until(`${hour} to load`, 20_000 * slow, () => page.run(`!!${stage} && document.readyState === 'complete'`));
		await until(`${app} to come on stage`, 30_000 * slow, async () => {
			if (await page.run(stage) === 'app') return true;
			await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 640, y: 300, deltaX: 0, deltaY: 200 });
			return false;
		});
		const found = await page.run(`(() => {
			const a = document.querySelector('main a[href*="//${app}.liveintently.app"]');
			if (!a) return false;
			if (${hover}) setTimeout(() => a.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })), ${HOVER * slow});
			setTimeout(() => a.click(), ${CLICK * slow});
			return true;
		})()`);
		await page.close();
		if (!found) throw new Error(`/${hour}/ has no link to ${app}`);
		await wait((CLICK + ARRIVE) * slow);
		const there = await until(`${app} to open`, 10_000 * slow, async () => (await pages()).find((t) => new URL(t.url).host === `${app}.liveintently.app`));
		const arrived = await attach(there.webSocketDebuggerUrl);
		const at = await arrived.run(`performance.getEntriesByType('navigation')[0].activationStart`);
		await arrived.close();
		return at;
	} finally {
		stop(chrome);
		await gone;
		rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
		open.delete(chrome);
	}
}

const args = process.argv.slice(2);
if (args.length % 2) {
	console.error('Give each hour with its app: time loop attention respite');
	process.exit(2);
}
const pairs = args.length ? args.flatMap((a, i) => (i % 2 ? [] : [[a, args[i + 1]]])) : [['time', 'loop'], ['attention', 'respite']];
const said = (v) => (typeof v === 'number' ? `activationStart ${Math.round(v)} ms` : v);
let bad = 0;
for (const [hour, app] of pairs) {
	let ok = false;
	const { status } = await fetch(`${HUB}/${hour}/`);
	if (status !== 200) console.log(`FAIL  /${hour}/ answers ${status}`);
	else for (const slow of [1, 3]) {
		const [rested, straight] = await Promise.all([true, false].map((hover) => visit(hour, app, hover, slow).catch((e) => e.message)));
		ok = rested > 0 && straight === 0;
		console.log(`${ok ? 'ok   ' : slow === 1 ? 'again' : 'FAIL '} /${hour}/ → ${app}: after resting on the link, ${said(rested)}; without, ${said(straight)}`);
		if (ok) break;
	}
	if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
