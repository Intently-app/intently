/**
 * After a deploy: tells Bing, Yandex, Seznam and Naver which pages changed, through IndexNow (https://www.indexnow.org).
 * Google doesn't take part; it reads the dates in the sitemap. `--dry-run` only shows what would be sent.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { thrice } from '../src/lib/thrice.ts';

const SITE = 'https://qiraat.liveintently.app';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// The key is public: the search engines read it from the site, to know that the site itself is telling them.
const keyFile = readdirSync(new URL('../public/', import.meta.url)).find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
if (!keyFile) throw new Error('No IndexNow key in public/');
const key = read(`../public/${keyFile}`).trim();

const paths: string[] = JSON.parse(read('../changed-pages.json'));
const message = { host: new URL(SITE).host, key, keyLocation: `${SITE}/${keyFile}`, urlList: paths.map((path) => SITE + path) };

if (paths.length === 0) {
	console.log('No page changed: nothing to tell.');
} else if (process.argv.includes('--dry-run')) {
	console.log(JSON.stringify(message, null, 2));
} else {
	// Asked again only when it can't answer. What it refuses, it refuses for now; a later deploy tells it once more.
	const answer = await thrice(async () => {
		const answer = await fetch('https://api.indexnow.org/indexnow', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json; charset=utf-8' },
			body: JSON.stringify(message),
			signal: AbortSignal.timeout(30_000),
		});
		if (answer.status >= 500) throw new Error(`IndexNow answered ${answer.status}`);
		return answer;
	}, 20_000);
	// 200: taken. 202: taken, the key is still to be checked.
	if (answer.status !== 200 && answer.status !== 202) throw new Error(`IndexNow answered ${answer.status}: ${(await answer.text()).slice(0, 300)}`);
	console.log(`Told IndexNow about ${paths.length} pages (${answer.status}).`);
}
