import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

// Claims that were true once and were corrected in December 2026 (respite-tracker#236, #77).
const root = new URL('../', import.meta.url);
const blog = readdirSync(new URL('src/content/blog/', root)).filter((f) => f.endsWith('.md')).map((f) => `src/content/blog/${f}`);
const lines = [...blog, 'public/llms.txt', 'public/llms-full.txt'].flatMap((file) =>
	readFileSync(new URL(file, root), 'utf8').split('\n').map((text, i) => ({ at: `${file}:${i + 1}`, text }))
);
const hits = (re, skip = () => false) => lines.filter((l) => re.test(l.text) && !skip(l.text)).map((l) => l.at);

test('Respite Plus syncs up to 5 devices, never all of them', () => {
	assert.deepEqual(hits(/Plus[^.]{0,60}sync\w*[^.]{0,20}\b(all|every)\b[^.]{0,20}(devices?|of them)|Plus syncs (them )?all|\| Sync across devices \|[^|]*\| All/i), []);
});

test('MCP tools carry the respite_ prefix', () => {
	const bare = /(?<![a-z_])(get_(account|usage|insights|progress|block_status|guidelines)|list_(limits|events|intentions|pause_messages|changes)|(set|remove)_limit|(add|remove)_schedule|(start|stop)_focus_session|request_unblock|undo_change|(add|remove)_pause_message)(?![a-z_])/;
	// LockIn's own server has a get_block_status too, always listed next to its block_domains.
	assert.deepEqual(hits(bare, (t) => t.includes('block_domains')), []);
});

/** Lines under a heading that names the app, up to the next heading of the same or a higher level. */
function section(app) {
	const out = [];
	let level = 0;
	for (const l of lines) {
		const h = /^(#+) /.exec(l.text);
		if (l.at.endsWith(':1')) level = 0;
		if (h && (!level || h[1].length <= level)) level = l.text.includes(app) && !/alternatives|\bvs\b/i.test(l.text) ? h[1].length : 0;
		if (level) out.push(l);
	}
	return out;
}

test('Opal, ScreenZen and Forest are not described as phone-only', () => {
	assert.deepEqual(hits(/ScreenZen (is|:) mobile only|Opal[^.;]{0,80}(iPhone|iOS|Apple)[- ]only(?! users)|\*\*Opal\*\*[^\n]*\| (iOS|iPhone) \||\*\*ScreenZen\*\*[^\n]*\| iOS, Android \|/i), []);
	const phoneOnly = /\b(iOS|iPhone|Apple|mobile)[- ]only(?! users)|No Android|Platforms?(:\*\*|\*\*:|:) (iOS|iPhone)(, Android)?( \||$)|\| iOS, Android(, Chrome)?$/i;
	for (const app of ['Opal', 'ScreenZen', 'Forest']) {
		const found = section(app);
		assert.ok(found.length > 20, `${app} has sections to check`);
		assert.deepEqual(found.filter((l) => phoneOnly.test(l.text)).map((l) => l.at), []);
	}
});

test('the extension has sign-in and the game, not "later"', () => {
	assert.deepEqual(hits(/extension[^.]{0,120}(comes? later|later (extension )?update|not out yet|does not have them yet|will join|upcoming)/i), []);
});

test('FlowBuddy and Refocus are iPhone apps, not free Android ones', () => {
	const old = (t) => /corrected|used to describe|that was wrong|we could not find|we found no|it is not\.|\bnone\b|for Android\?/i.test(t);
	assert.deepEqual(hits(/FlowBuddy[^.|]{0,80}(open[- ]source|Android)|Refocus[^.|]{0,60}(iOS and Android|iOS, Android|on Android\b(?!\?))|(iOS|iPhone), Android \| Price: Freemium/i, old), []);
});
