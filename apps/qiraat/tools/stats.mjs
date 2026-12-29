#!/usr/bin/env node
/**
 * Prints the site's last 28 days (or the number of days given): views and store clicks by page and by where
 * visitors came from.
 *
 *   CLOUDFLARE_ANALYTICS_TOKEN=… pnpm --filter @intently/qiraat-site run stats [days]
 *
 * The token needs only "Account Analytics: Read" (Cloudflare > My Profile > API Tokens).
 */
const ACCOUNT = 'fae059b7b66e7a56172c1542b32f43d5'; // not a secret: see .github/workflows/deploy.yml
const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
const days = Math.min(90, Math.max(1, Number(process.argv[2]) || 28));
if (!token) {
	console.error('Set CLOUDFLARE_ANALYTICS_TOKEN to a token with "Account Analytics: Read".');
	process.exit(1);
}

async function query(by, limit) {
	const count = (kind) => `SUM(IF(blob1 = '${kind}', _sample_interval, 0)) AS ${kind === 'view' ? 'views' : kind}`;
	const sql = `SELECT ${by} AS name, ${['view', 'ios', 'android'].map(count).join(', ')} FROM qiraat_site
		WHERE timestamp > NOW() - INTERVAL '${days}' DAY GROUP BY name ORDER BY ${by.startsWith('toDate') ? 'name' : 'views'} DESC LIMIT ${limit} FORMAT JSON`;
	const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/analytics_engine/sql`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${token}` },
		body: sql,
	});
	if (!res.ok) throw new Error(`Cloudflare answered ${res.status}: ${await res.text()}`);
	return (await res.json()).data;
}

for (const [title, by, limit] of [
	['By day', 'toDate(timestamp)', 90],
	['By page', 'blob2', 40],
	['By where they came from', "IF(blob3 = '', '(direct)', blob3)", 25],
]) {
	console.log(`\n${title}, last ${days} days`);
	console.table((await query(by, limit)).map((r) => ({ name: r.name, views: Number(r.views), 'App Store': Number(r.ios), 'Google Play': Number(r.android) })));
}
