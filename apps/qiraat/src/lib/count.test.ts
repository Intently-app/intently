import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameFrom, isBot, readHit } from './count.ts';

const host = 'qiraat.liveintently.app';
const read = (hit: unknown) => readHit(JSON.stringify(hit), host);

test('a page view and a store click are read, with only the three values', () => {
	assert.deepEqual(read({ kind: 'view', page: '/surah/18-al-kahf/', from: 'www.google.com', ip: '1.2.3.4' }), { kind: 'view', page: '/surah/18-al-kahf/', from: 'google.com' });
	assert.deepEqual(read({ kind: 'android', page: '/get/' }), { kind: 'android', page: '/get/', from: '' });
});

test('anything else is no hit', () => {
	for (const x of [null, 1, [], {}, { kind: 'view' }, { kind: 'buy', page: '/' }, { kind: 'view', page: 'https://x' }, { kind: 'view', page: '/?email=a@b.c' }]) assert.equal(read(x), null);
	assert.equal(readHit('not json', host), null);
});

test('the site itself and odd sources are left out', () => {
	assert.equal(read({ kind: 'view', page: '/', from: host })?.from, '');
	assert.equal(read({ kind: 'view', page: '/', from: 'a person@example.com' })?.from, '');
});

test('a visitor came from utm_source, else from the host of the page before', () => {
	assert.equal(cameFrom('?utm_source=chatgpt.com', 'https://chatgpt.com/c/123', host), 'chatgpt.com');
	assert.equal(cameFrom('', 'https://www.perplexity.ai/search/private-words', host), 'www.perplexity.ai');
	assert.equal(cameFrom('?utm_source=%3Cscript%3E', `https://${host}/surah/`, host), '');
	assert.equal(cameFrom('', '', host), '');
});

test('an address in numbers, a home computer or an app never becomes where they came from', () => {
	for (const page of ['http://192.168.1.20/', 'http://203.0.113.9:8080/x', 'http://[2001:db8::1]/', 'http://fatimas-laptop/', 'http://fatimas-laptop.local/', 'http://nas.home/', 'android-app://com.google.android.gm/', 'about:blank']) {
		assert.equal(cameFrom('', page, host), '', page);
		const from = page.replace(/^[a-z-]+:\/\/|\/.*$/g, '');
		if (from !== 'fatimas-laptop' && !from.startsWith('com.')) assert.equal(read({ kind: 'view', page: '/', from })?.from, '', from);
	}
	assert.equal(cameFrom('?utm_source=192.168.1.20', '', host), '');
	assert.equal(cameFrom('?utm_source=newsletter', '', host), 'newsletter');
});

test('known bots, and browsers without a name, are left out', () => {
	for (const ua of ['Googlebot/2.1', 'GPTBot/1.2', 'HeadlessChrome/140', '', null]) assert.ok(isBot(ua), String(ua));
	assert.ok(!isBot('Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36'));
});
