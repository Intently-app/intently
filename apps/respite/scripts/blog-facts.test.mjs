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

/** Every line that is about the app: its own sections in any post, all of its comparison page, and lines that name it. */
function about(app) {
	const own = section(app);
	const page = lines.filter((l) => l.at.includes(`respite-vs-${app.toLowerCase()}.md`));
	return [...new Set([...own, ...page, ...lines.filter((l) => l.text.includes(app))])];
}
const HONEST = /corrected|used to describe|that was wrong|could not find|found (no|none|nothing)|unrelated|made by different/i;
const wrong = (app, re) => about(app).filter((l) => re.test(l.text) && !HONEST.test(l.text) && !/^\s*- question:/.test(l.text)).map((l) => l.at);

test('FlowBuddy is an iPhone app: not on Android, not open source', () => {
	assert.ok(about('FlowBuddy').length > 40, 'there are lines to check');
	assert.deepEqual(wrong('FlowBuddy', /\| FlowBuddy \|[^\n]*Android|FlowBuddy[^.|]{0,60}(\b(on|for|only on) Android|open[- ]source|community)|Platforms?:?\**:? *Android\b|open code/i), []);
});

test('Refocus is a strict iPhone blocker: not on Android, not a reminder app', () => {
	assert.ok(about('Refocus').length > 40, 'there are lines to check');
	assert.deepEqual(wrong('Refocus', /Refocus[^.|]{0,80}(remind|nudge|\bon (your )?Android)|(iOS|iPhone),? (and|or|,)? ?Android \||Platforms?:?\**:? *(iOS|iPhone), Android(?!, Chrome)|time budgets?\b|mindful reminder/i), []);
});

const FOREST_ONLY_SESSIONS = /\bonly (works?|helps?|blocks?|runs?|active) (in|during|inside|while|when)\b|\bworks? (only )?(in|during|inside) (the )?(timed |focus )?sessions?\b|(does nothing|not watching|no help|can(no|')?'?t (help|step in|touch))[^.|]{0,60}(between|outside|rest of your day|autopilot|until)|between sessions[^.|]{0,30}(not watching|is not|does nothing)|doesn't intercept|is not part of your day|\| \**Forest\** \|[^\n]*\| (in|during|timed|only in) (timed |focus )*sessions( only)? \|/i;
const FOREST_NOT_SOCIAL = /\| Forest \|[^\n]*\| No \|/;

test('Forest: Time Guard blocks at set hours, friends can plant together, and it is on Firefox', () => {
	// Sentences the blog had before Intently-app/intently#64. The patterns have to know them.
	for (const old of [
		'Forest only helps during timed sessions, so the alternatives cover the rest of your day.',
		'The limitation is that it only works during sessions you start.',
		'Forest works during sessions you start.',
		"It can't step in when you reach for an app on autopilot.",
		"What it can't touch is the rest of your day.",
		"But it doesn't intercept the impulsive app-checking between sessions.",
		'Between sessions, Forest is not watching.',
		'| **Forest** | Grows trees | In sessions | iPhone |',
		'| **Forest** | Gamified timer | Timed focus sessions |',
	]) assert.match(old.replaceAll("''", "'"), FOREST_ONLY_SESSIONS);
	assert.ok(about('Forest').length > 40, 'there are lines to check');
	const said = about('Forest').map((l) => ({ ...l, text: l.text.replaceAll("''", "'") }));
	assert.deepEqual(said.filter((l) => FOREST_ONLY_SESSIONS.test(l.text)).map((l) => l.at), []);
	assert.deepEqual(wrong('Forest', FOREST_NOT_SOCIAL), []);
	assert.deepEqual(wrong('Forest', /Forest[^\n]*\| (iPhone|iOS), Android(, Chrome)? \|/), []);
});
