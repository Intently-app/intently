/**
 * Who lives where, and where their shapes are: small enough to load before the planet itself, so the
 * shapes can already be on their way while the drawing code arrives.
 */
import mark from './shapes/mark.bin?url';
import niya from './shapes/niya.bin?url';
import gulp from './shapes/gulp.bin?url';
import hati from './shapes/hati.bin?url';
import peek from './shapes/peek.bin?url';
import hush from './shapes/hush.bin?url';
import duar from './shapes/duar.bin?url';
import liquid from './shapes/liquid.bin?url';

export type CreatureId = 'mark' | 'niya' | 'joma' | 'gulp' | 'hati' | 'peek' | 'kuri' | 'hush' | 'duar';

/** By hour, 0 (night) … 7 (faith). */
export const WHO: CreatureId[] = ['duar', 'niya', 'joma', 'gulp', 'hati', 'peek', 'kuri', 'hush'];
export const SHAPES: Record<CreatureId, string> = { mark, niya, gulp, hati, peek, hush, duar, joma: liquid, kuri: liquid };

const coming = new Map<string, Promise<Response>>();

/** Start fetching the shapes an hour needs (and the walking logo's, on the home page). */
export function ahead(hour: number, walker = false): void {
	for (const id of [WHO[((Math.round(hour) % 8) + 8) % 8], ...(walker ? ['mark' as const] : [])]) {
		const url = SHAPES[id];
		if (coming.has(url)) continue;
		const p = fetch(url);
		// Whoever needs it will ask again, and hear about it then.
		p.catch(() => coming.delete(url));
		coming.set(url, p);
	}
}

/** A shape's bytes: what was sent for ahead of time, or a new request. */
export async function unpack(url: string): Promise<ArrayBuffer> {
	const p = coming.get(url) ?? fetch(url);
	coming.delete(url);
	const res = await p;
	if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
	return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
