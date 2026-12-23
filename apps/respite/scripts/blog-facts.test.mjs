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
function section(app, list = lines) {
	const out = [];
	let level = 0;
	for (const l of list) {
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
function about(app, list = lines) {
	const own = section(app, list);
	const page = list.filter((l) => l.at.includes(`respite-vs-${app.toLowerCase()}.md`));
	return [...new Set([...own, ...page, ...list.filter((l) => l.text.includes(app))])];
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

const FOREST_PAGES = /\/(respite-vs-forest|forest-app-alternatives)\.md:/;
const FOREST_STALE = [
	/\b(Forest|trees|it) (only|just) (works?|helps?|covers?|runs?)\b|\bForest works (only )?(in|during)\b/i,
	/does ?n[o']t intervene outside|doesn't intercept[^.]{0,60}between sessions|can't (step in when|touch is the rest)/i,
	/between sessions,? (Forest|it) is not (watching|part of)/i,
	/no focus timer is running|then the timer ends|works in those hours/i,
	/\*\*Free\*\*, with the timer/i,
	/\| \**Forest\** \|[^\n]*\| (timed focus|in|during|timed) sessions? \|/i,
	/\| \**Forest\** \|[^\n]*\| (iPhone|iOS), Android(, Chrome)? \|/,
	/^\| Platforms \|[^\n]*\| (iPhone|iOS), Android(, Chrome)? \|$/,
	/^\| Forest \| A virtual tree[^\n]*\| No \|/,
];
/** Old claims about Forest. A line that names Time Guard, or the schedule, has the correction in it. */
const staleForest = (list) => [...new Set([...about('Forest', list), ...list.filter((l) => FOREST_PAGES.test(l.at))])]
	.map((l) => ({ ...l, text: l.text.replaceAll("''", "'") }))
	.filter((l) => !/Time Guard|blocks on a schedule/.test(l.text) && FOREST_STALE.some((re) => re.test(l.text)))
	.map((l) => l.at);

test('Forest: Time Guard blocks at set hours, friends can plant together, and it is on Firefox', () => {
	// Lines the blog had before December 2026, on their own pages: each has to be read and caught.
	const alt = 'forest-app-alternatives.md:1', vs = 'respite-vs-forest.md:1', other = 'another-post.md:1';
	for (const [file, text] of [
		[alt, "description: 'What it costs now, and what to use for the hours when no focus timer is running.'"],
		[alt, "answer: 'Forest works during sessions you start. For the rest of the day you need something else.'"],
		[alt, "The limitation is that it only works during sessions you start, so it can''t help outside focused work."],
		[alt, 'They noticed that the trees only help while the timer is running.'],
		[alt, '- **Free**, with the timer, group planting and app blocking during a session.'],
		[alt, '| **Forest** | Grows trees while you focus | In sessions | iPhone, Android, Chrome, Firefox | Free |'],
		[alt, 'Then the timer ends, and you pick up the phone thirty times before dinner.'],
		[alt, 'Respite, which we make, works in those hours.'],
		[vs, 'It does not intervene outside those sessions, and you have to remember to begin each one.'],
		[vs, 'Forest only works when you start a session, though.'],
		[vs, 'Between sessions it is not watching.'],
		[vs, 'Between sessions, Forest is not part of your day.'],
		[vs, '| Platforms | iPhone, Android, Chrome, Firefox | iOS, Android, Chrome |'],
		[other, "Forest helps in sessions, but it can''t step in when you reach for an app on autopilot."],
		[other, '| **Forest** | Gamified timer | Free + paid Plus | Timed focus sessions |'],
		[other, '| **Forest** | Focus sessions | Free + paid Plus | Good | iOS, Android | Gamified timer |'],
		[other, '| Forest | A virtual tree grows while you stay off the phone and dies if you leave | No |'],
	]) assert.deepEqual(staleForest([{ at: `/${file}`, text }]), [`/${file}`], text);
	// Under a Forest heading in any post, also when the line itself doesn't name it.
	const under = (text) => staleForest(['## 7. Forest', '', text, '## 8. Opal', text].map((s, i) => ({ at: `/${other.slice(0, -1)}${i + 1}`, text: s })));
	for (const text of ["But it doesn't intercept the impulsive app-checking between sessions.", 'It only works during sessions you start.']) assert.deepEqual(under(text), ['/another-post.md:3'], text);
	// True sentences that look alike.
	for (const text of [
		"Forest's Deep Focus only blocks while a session runs.",
		"Forest's browser extensions only work during a session.",
		'In Forest, Plant Together works during sessions that you and your friends start.',
		'Forest does nothing until you start a timer or set a Time Guard schedule.',
		'| Forest | Free with ads; optional Plus | No |',
		'| Forest | Grows trees | In sessions; blocks on a schedule | iPhone, Android, Chrome, Firefox |',
	]) assert.deepEqual(staleForest([{ at: `/${vs}`, text }]), [], text);
	assert.ok(lines.filter((l) => FOREST_PAGES.test(l.at)).length > 100, 'both Forest pages are read');
	assert.deepEqual(staleForest(lines), []);
});
