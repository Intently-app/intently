// The quality ratchet for the Respite website (respite-docs record 0034): today's violations are
// the baseline, and counts only go down.
//
//   node quality/check.mjs          fail when a rule's count rises or a file not in the baseline breaks it
//   node quality/check.mjs --write  lock in drops (refused while any count is above its baseline)
//
// quality/baseline.json uses the schema shared by all five Respite repos:
//   {"version":1,"rules":{"<rule-id>":{"count":N,"files":["path",...],"message":"what to do instead"}}}
//
// Rules: file-size-500 (source files, not content Markdown), astro-check (type errors from `astro
// check`), unused-code (knip: unused files, exports, types and dependencies).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const baselinePath = join(root, 'quality', 'baseline.json');
const posix = (p) => p.split(sep).join('/');

const MESSAGES = {
	'file-size-500':
		'No source file over 500 lines, and no file already over it may be added to the list. Split it: move markup into src/components/, logic into src/lib/, data into src/data/.',
	'astro-check':
		'Fix the type error, do not add one: run `pnpm --filter @intently/respite-site exec astro check` and type the value properly (no `any`, no @ts-ignore or @ts-expect-error).',
	'unused-code':
		'Delete the unused file, export, type or dependency (run `pnpm --filter @intently/respite-site exec knip`). A script run by hand or by launchd goes in the knip.jsonc entry list.',
};

// --- file-size-500 ---------------------------------------------------------------------------
const SOURCE = /\.(astro|ts|tsx|js|mjs|cjs|css)$/;
const SOURCE_DIRS = ['src', 'scripts', 'content-pipeline', 'quality'];
const SKIP = [/^src\/content\//, /\.d\.ts$/]; // blog Markdown and generated declarations

function walk(dir) {
	if (!existsSync(dir)) return [];
	return readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		return statSync(full).isDirectory() ? walk(full) : [full];
	});
}

function fileSize() {
	const files = [...SOURCE_DIRS.flatMap((d) => walk(join(root, d))), ...readdirSync(root).map((f) => join(root, f))]
		.filter((f) => statSync(f).isFile() && SOURCE.test(f))
		.map((f) => posix(relative(root, f)))
		.filter((f) => !SKIP.some((re) => re.test(f)));
	const over = files.filter((f) => readFileSync(join(root, f), 'utf8').split('\n').length > 500);
	return { count: over.length, files: over };
}

// --- astro-check -----------------------------------------------------------------------------
function run(cmd, args) {
	const res = spawnSync(cmd, args, {
		cwd: root,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024,
		env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
	});
	if (res.error) throw res.error;
	return res;
}

function astroCheck() {
	const res = run('pnpm', ['exec', 'astro', 'check']);
	// astro check colours its diagnostics even with NO_COLOR set.
	const out = (res.stdout + res.stderr).replace(/\x1b\[[0-9;]*m/g, '');
	const summary = out.match(/-\s+(\d+)\s+errors?/);
	if (!summary) throw new Error(`astro check printed no summary (exit ${res.status}):\n${out.slice(-2000)}`);
	const files = new Set();
	for (const [, file] of out.matchAll(/^(\S.*?):\d+:\d+ - error /gm)) files.add(posix(file));
	return { count: Number(summary[1]), files: [...files].sort() };
}

// --- unused-code -----------------------------------------------------------------------------
function unusedCode() {
	const res = run('pnpm', ['exec', 'knip', '--no-progress', '--reporter', 'json']);
	let report;
	try {
		report = JSON.parse(res.stdout);
	} catch {
		throw new Error(`knip did not print JSON (exit ${res.status}):\n${(res.stdout + res.stderr).slice(-2000)}`);
	}
	let count = 0;
	const files = new Set();
	for (const issue of report.issues ?? []) {
		let n = 0;
		for (const [key, value] of Object.entries(issue)) {
			if (key === 'file' || !Array.isArray(value)) continue;
			n += value.length;
		}
		if (n) files.add(posix(issue.file));
		count += n;
	}
	return { count, files: [...files].sort() };
}

// --- ratchet ---------------------------------------------------------------------------------
const RULES = { 'file-size-500': fileSize, 'astro-check': astroCheck, 'unused-code': unusedCode };

const write = process.argv.includes('--write');
const baseline = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, 'utf8')) : { version: 1, rules: {} };
if (baseline.version !== 1) throw new Error(`quality/baseline.json: unknown version ${baseline.version}`);

const failures = [];
const next = { version: 1, rules: {} };
for (const [id, measure] of Object.entries(RULES)) {
	const now = measure();
	const base = baseline.rules[id];
	const message = MESSAGES[id];
	next.rules[id] = { count: now.count, files: now.files, message };
	if (!base) {
		console.log(`${id}: ${now.count} (no baseline yet)`);
		if (!write) failures.push(`${id}: not in quality/baseline.json. Run \`node quality/check.mjs --write\` to add it.`);
		continue;
	}
	const added = now.files.filter((f) => !base.files.includes(f));
	if (now.count > base.count || added.length) {
		const why = [
			now.count > base.count ? `count ${base.count} → ${now.count}` : null,
			added.length ? `new file(s): ${added.join(', ')}` : null,
		].filter(Boolean);
		failures.push(`${id}: ${why.join('; ')}\n  ${message}`);
		console.log(`${id}: ${now.count} (baseline ${base.count}) ✗`);
	} else {
		console.log(`${id}: ${now.count} (baseline ${base.count})${now.count < base.count ? ' ↓ run --write to lock in the drop' : ''}`);
	}
}

if (failures.length) {
	console.error(`\nQuality ratchet failed (record 0034: counts only go down):\n\n${failures.join('\n\n')}`);
	if (write) console.error('\nNothing written: --write only locks in drops.');
	process.exit(1);
}
if (write) {
	writeFileSync(baselinePath, `${JSON.stringify(next, null, '\t')}\n`);
	console.log('quality/baseline.json written.');
}
