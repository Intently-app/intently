import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DESTINATION, FROM, buildMessage, handleContact, notAllowed } from './contact.ts';

const post = (fields: Record<string, string>) => {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	return new Request('https://liveintently.app/api/contact', { method: 'POST', body });
};
const valid = { name: 'Test Person', email: 't@example.com', app: 'loop', message: 'hello there, a full sentence' };

/** Keeps the messages instead of sending them. */
const outbox = () => {
	const sent: string[] = [];
	return { sent, send: async (raw: string) => void sent.push(raw) };
};

/** Headers (unfolded) and decoded text of a raw message. */
const read = (raw: string) => {
	const cut = raw.indexOf('\r\n\r\n');
	const lines = raw.slice(0, cut).replace(/\r\n /g, ' ').split('\r\n');
	const headers = Object.fromEntries(lines.map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]));
	const subject = headers.Subject.replace(/\?= =\?utf-8\?B\?/g, '?==?utf-8?B?').replace(/=\?utf-8\?B\?([^?]*)\?=/g, (_, b) => Buffer.from(b, 'base64').toString());
	return { lines, headers, subject, text: Buffer.from(raw.slice(cut), 'base64').toString() };
};

test('GET answers 405 with Allow: POST', async () => {
	const res = notAllowed();
	assert.equal(res.status, 405);
	assert.equal(res.headers.get('allow'), 'POST');
	assert.equal((await res.json()).success, false);
});

test('an empty or non-form POST is a 400', async () => {
	const { send, sent } = outbox();
	const res = await handleContact(new Request('https://liveintently.app/api/contact', { method: 'POST' }), send);
	assert.equal(res.status, 400);
	assert.equal(sent.length, 0);
});

test('the honeypot answers success and sends nothing', async () => {
	const { send, sent } = outbox();
	const res = await handleContact(post({ ...valid, website: 'x' }), send);
	assert.equal(res.status, 200);
	assert.deepEqual(await res.json(), { success: true });
	assert.equal(sent.length, 0);
});

test('bad fields come back as 400 with one error per field', async () => {
	const { send, sent } = outbox();
	const res = await handleContact(post({ name: 'T', email: 'nope', message: 'short' }), send);
	assert.equal(res.status, 400);
	assert.deepEqual(Object.keys((await res.json()).errors).sort(), ['email', 'message', 'name']);
	assert.equal(sent.length, 0);
});

test('a valid message is mailed to the inbox and names the app it is about', async () => {
	const { send, sent } = outbox();
	const res = await handleContact(post(valid), send);
	assert.equal(res.status, 200);
	assert.equal(sent.length, 1);
	const { headers, subject, text } = read(sent[0]);
	assert.equal(headers.From, `Intently contact form <${FROM}>`);
	assert.equal(headers.To, DESTINATION);
	assert.equal(headers['Reply-To'], 't@example.com');
	assert.equal(subject, '[Loop] Message from Test Person');
	assert.match(text, /^hello there, a full sentence\n/);
	assert.match(text, /From: Test Person <t@example\.com>\nAbout: Loop/);
	for (const h of ['Date', 'Message-ID']) assert.ok(headers[h], h);
});

test('the binding delivers to the same address as the message', () => {
	const { send_email: [binding] } = JSON.parse(readFileSync(new URL('../../wrangler.json', import.meta.url), 'utf8'));
	assert.deepEqual(binding, { name: 'EMAIL', destination_address: DESTINATION });
});

test('an unknown app is a general message', async () => {
	const { send, sent } = outbox();
	await handleContact(post({ ...valid, app: '' }), send);
	assert.match(read(sent[0]).subject, /^\[General\]/);
});

test('names in other scripts arrive whole, in encoded words of at most 75 characters', async () => {
	const { send, sent } = outbox();
	const name = 'মোহাম্মদ সাদাকাত হোসেন ফাহাদ 🌙 চৌধুরী';
	await handleContact(post({ ...valid, name, message: 'আসসালামু আলাইকুম, একটি প্রশ্ন ছিল।' }), send);
	const { subject, text } = read(sent[0]);
	assert.equal(subject, `[Loop] Message from ${name}`);
	assert.match(text, /^আসসালামু আলাইকুম, একটি প্রশ্ন ছিল।/);
	for (const word of sent[0].match(/=\?utf-8\?B\?[^?]*\?=/g)!) assert.ok(word.length <= 75, word);
});

test('what people type cannot add headers', () => {
	const { lines, headers } = read(buildMessage({ replyTo: 'a@b.co\r\nBcc: x@y.zz', subject: 'Hi\r\nBcc: x@y.zz', text: 'text' }));
	assert.equal(lines.filter((l) => /^bcc/i.test(l)).length, 0);
	assert.equal(headers.Subject, 'Hi Bcc: x@y.zz');
	assert.equal(headers['Reply-To'], undefined);
	assert.equal(read(buildMessage({ replyTo: 'a,evil@b.co', subject: 's', text: 't' })).headers['Reply-To'], undefined);
});

test('when sending fails the answer is a 502 that names the address to write to', async () => {
	const res = await handleContact(post(valid), async () => {
		throw new Error('down');
	});
	assert.equal(res.status, 502);
	assert.match((await res.json()).message, /loop@liveintently\.app/);
});
