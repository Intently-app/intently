/**
 * The site's only server code: counting page views and store clicks (src/lib/count.ts says what and why).
 * Everything else is static assets, and this Worker runs only for /hit (run_worker_first in wrangler.json).
 * Each hit is one row in Workers Analytics Engine, kept for three months: kind, page, where from.
 */
import { isBot, readHit } from './src/lib/count';

interface Env {
	ASSETS: { fetch(request: Request): Promise<Response> };
	HITS: { writeDataPoint(point: { indexes: string[]; blobs: string[] }): void };
}

const MAX_BODY = 512;

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname !== '/hit' || request.method !== 'POST') return env.ASSETS.fetch(request);
		const done = new Response(null, { status: 204 });
		if (request.headers.get('Origin') !== url.origin || isBot(request.headers.get('User-Agent'))) return done;
		if (Number(request.headers.get('Content-Length') ?? MAX_BODY + 1) > MAX_BODY) return done;
		const hit = readHit(await request.text(), url.host);
		if (hit) env.HITS.writeDataPoint({ indexes: [hit.kind], blobs: [hit.kind, hit.page, hit.from] });
		return done;
	},
};
