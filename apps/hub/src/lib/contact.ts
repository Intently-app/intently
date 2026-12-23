/**
 * The contact form's handler, kept free of Astro and Workers imports so node:test can run it.
 *
 * Mail goes out through Cloudflare Email Routing (the EMAIL binding in wrangler.json), as on the
 * Respite site: no mail company in between and no key. Cloudflare only delivers to a verified
 * address, so every message goes to the one inbox, and its subject names the app it is about.
 */
import { APPS, STUDIO } from '@intently/registry';

/** The binding pins the same address (`destination_address` in wrangler.json): change both together. */
export const DESTINATION = 'sadakatpc1@gmail.com';
export const FROM = 'noreply@liveintently.app';

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** GET (a crawler, a link) and anything else that is not a form post. */
export const notAllowed = () =>
	json({ success: false, message: 'Use the form at /contact/.' }, 405, { Allow: 'POST' });

export async function handleContact(
	request: Request,
	send: (raw: string) => Promise<unknown>,
): Promise<Response> {
	const form = await request.formData().catch(() => null);
	if (!form) return json({ success: false, message: 'Invalid form submission.' }, 400);

	const field = (key: string) => form.get(key)?.toString().trim() ?? '';
	const name = field('name');
	const email = field('email');
	const appId = field('app');
	const message = field('message');

	// Bots fill every field, including this one, which people never see.
	if (field('website')) return json({ success: true });

	const errors: Record<string, string> = {};
	if (name.length < 2) errors.name = 'Please enter your name.';
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Please enter a valid email address.';
	if (message.length < 10) errors.message = 'Please write at least a sentence.';
	if (message.length > 5000) errors.message = 'Please keep it under 5,000 characters.';
	if (Object.keys(errors).length) return json({ success: false, errors }, 400);

	const app = APPS.find((a) => a.id === appId);
	const to = app?.email ?? STUDIO.email;
	const about = app?.name ?? 'General';

	const text = `${message}\n\n---\nFrom: ${name} <${email}>\nAbout: ${about}\nSent from liveintently.app/contact`;
	try {
		await send(buildMessage({ replyTo: email, subject: `[${about}] Message from ${name}`, text }));
	} catch (error) {
		console.error('Contact form: sending failed', error);
		return json({ success: false, message: `Sending failed. Please email ${to} directly.` }, 502);
	}
	return json({ success: true });
}

/** A plain-text MIME message. Email Routing requires From, To, Subject, Date and Message-ID. */
export function buildMessage({ replyTo, subject, text }: { replyTo: string; subject: string; text: string }): string {
	return [
		`From: Intently contact form <${FROM}>`,
		`To: ${DESTINATION}`,
		// Only a plain address: anything else is still in the text, and could make the header invalid.
		...(/^[\w.!#$%&'*+/=?^`{|}~-]+@[A-Za-z0-9.-]+$/.test(replyTo) ? [`Reply-To: ${replyTo}`] : []),
		`Subject: ${encodeHeader(subject)}`,
		`Date: ${new Date().toUTCString()}`,
		`Message-ID: <${crypto.randomUUID()}@liveintently.app>`,
		'MIME-Version: 1.0',
		'Content-Type: text/plain; charset=utf-8',
		'Content-Transfer-Encoding: base64',
		'',
		toBase64(text).replace(/.{76}/g, '$&\r\n'),
	].join('\r\n');
}

/** A header value from what someone typed: no line breaks (they could add headers), and other scripts in encoded words of at most 75 characters. */
function encodeHeader(value: string): string {
	const line = [...value.replace(/[\x00-\x1f\x7f]+/g, ' ')].slice(0, 200).join('');
	if (/^[\x20-\x7e]*$/.test(line)) return line;
	const words = [''];
	for (const char of line) {
		if (new TextEncoder().encode(words[words.length - 1] + char).length > 45) words.push('');
		words[words.length - 1] += char;
	}
	return words.map((w) => `=?utf-8?B?${toBase64(w)}?=`).join('\r\n ');
}

function toBase64(value: string): string {
	let binary = '';
	for (const byte of new TextEncoder().encode(value)) binary += String.fromCharCode(byte);
	return btoa(binary);
}
