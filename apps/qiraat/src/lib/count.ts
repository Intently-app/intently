/**
 * What the site counts: a page opened, or a store button pressed on it, with the site the visitor came from.
 * No cookie, IP address, browser name or anything else about the visitor is part of it, so two visits by one
 * person can't be told from two people. The privacy policy (packages/legal/policies/qiraat) says exactly this.
 */
export interface Hit {
	kind: 'view' | 'ios' | 'android';
	page: string;
	/** The site they came from, such as chatgpt.com, or a link's utm_source; empty when there is none. */
	from: string;
}

const PAGE = /^\/[a-z0-9\-/]{0,80}$/;
const HOST = /^[a-z0-9.-]{3,80}$/;
const SOURCE = /^[a-z0-9._-]{1,40}$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|http-client|facebookexternalhit/i;

export const isBot = (userAgent: string | null): boolean => !userAgent || BOT.test(userAgent);

/** The hit in a message from the page, or null if it is anything else. Only these three short values get through. */
export function readHit(body: string, host: string): Hit | null {
	let sent: Record<string, unknown>;
	try {
		sent = JSON.parse(body);
	} catch {
		return null;
	}
	if (typeof sent !== 'object' || sent === null) return null;
	const { kind, page, from } = sent;
	if (kind !== 'view' && kind !== 'ios' && kind !== 'android') return null;
	if (typeof page !== 'string' || !PAGE.test(page)) return null;
	const source = typeof from === 'string' ? from.toLowerCase().replace(/^www\./, '') : '';
	return { kind, page, from: source !== host && (HOST.test(source) || SOURCE.test(source)) ? source : '' };
}

/** Where a visitor came from: the link's utm_source, else the host of the page before, never its full address. */
export function cameFrom(search: string, referrer: string, host: string): string {
	const source = new URLSearchParams(search).get('utm_source')?.toLowerCase();
	if (source && SOURCE.test(source)) return source;
	try {
		const before = new URL(referrer).host;
		return before === host ? '' : before;
	} catch {
		return '';
	}
}
