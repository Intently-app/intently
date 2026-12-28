import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { ARC, from, ground, R, STEP } from './ground.ts';
import { STILL, between, logoAt, shot, stillAt, stillFor } from './shots.ts';
import { decodeMesh, decodeVolume } from './shapes.ts';

test('one place at a time: the hours on either side are outside the picture', () => {
	/** How far a place reaches along the path from where its creature stands. */
	const reach = 5;
	for (const aspect of [2, 16 / 9, 1.6, 1.33, 0.75, 0.462]) {
		for (let hour = 0; hour < 8; hour++) {
			for (const beat of ['home', 'act', 'app', 'site', 'card', 'bye'] as const) {
				const s = shot(hour, beat, aspect);
				const at = (x: number) => s.sx + (x - s.x) / (s.h * aspect);
				const next = Math.sin(STEP) * R - reach;
				assert.ok(at(next) > 1, `${beat} ${hour} at ${aspect.toFixed(2)}: the next hour starts at ${at(next).toFixed(2)}`);
				assert.ok(at(-next) < 0, `${beat} ${hour} at ${aspect.toFixed(2)}: the last hour ends at ${at(-next).toFixed(2)}`);
			}
		}
	}
});

test('where a creature stands, the ground is level and dry', () => {
	for (let hour = 0; hour < 8; hour++) {
		const heights: number[] = [];
		for (const x of [-0.5, 0, 0.5]) for (const z of [-0.3, 0, 0.3]) heights.push(ground((hour + x / ARC + 8) % 8, z));
		assert.ok(Math.min(...heights) > 0, `hour ${hour} stands in water`);
		assert.ok(Math.max(...heights) - Math.min(...heights) < 0.35, `hour ${hour} is uneven by ${(Math.max(...heights) - Math.min(...heights)).toFixed(2)}`);
	}
});

test('there is a walk of open land between two hours', () => {
	assert.ok(ARC > 20, 'more than twenty steps');
	assert.equal(from(7.5, 0), -0.5);
});

test('the camera moves between two views without leaving them', () => {
	const [a, b] = [shot(1, 'act', 1.6), shot(1, 'app', 1.6)];
	assert.deepEqual(between(a, b, 0), a);
	for (const k of ['h', 'x', 'y', 'sx', 'sy', 'tilt'] as const) assert.ok(Math.abs(between(a, b, 1)[k] - b[k]) < 1e-9);
});

test('a still picture is cropped round its place', () => {
	assert.match(stillAt(3, 'home').wide, /^\d+(\.\d)?% \d+(\.\d)?%$/);
});

const shape = async (name: string) => {
	const b = gunzipSync(await readFile(new URL(`./shapes/${name}.bin`, import.meta.url)));
	return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** Windows people have: phones with and without their browser's bars, foldables, tablets both ways, laptops, big and very wide screens. */
const WINDOWS = [[390, 664], [390, 745], [412, 732], [412, 788], [390, 844], [360, 640], [360, 800], [800, 1280], [884, 1000], [768, 954], [768, 1024], [810, 1010], [820, 1106], [820, 1180], [912, 1368],
	[1000, 950], [1024, 690], [1024, 768], [1180, 740], [1366, 625], [1366, 950], [1440, 790], [1440, 900], [1536, 703], [1920, 945], [1920, 1080], [2560, 1300], [3440, 1300],
	// Exactly on a line between two layouts.
	[485, 1000], [650, 1000], [900, 1000], [1080, 1200], [1116, 1240], [1350, 1000], [1620, 1200]];

test('the live view takes over from the picture without a jump, in the windows people have', () => {
	for (const [w, h] of WINDOWS) {
		const aspect = w / h;
		const shape = stillFor(aspect);
		// The picture covers the window (object-fit): how much larger it is than one that is as high as the window.
		const cover = Math.max(aspect / STILL[shape], 1);
		const same = (live: number, still: number, what: string) => assert.ok(Math.abs(live / still - 1) < 1e-6, `${what} at ${w}x${h} (${shape}): ${live.toFixed(3)} live, ${still.toFixed(3)} in the picture`);
		for (let hour = 0; hour < 8; hour++) {
			for (const beat of ['home', 'act', 'site', 'bye'] as const) {
				const live = shot(hour, beat, aspect);
				const still = shot(hour, beat, STILL[shape]);
				same(1 / live.h, cover / still.h, `${beat} ${hour}, size`);
				for (const k of ['x', 'y', 'sx', 'sy', 'tilt'] as const) same(live[k] + 1, still[k] + 1, `${beat} ${hour}, ${k}`);
			}
		}
		const [live, still] = [logoAt(aspect), logoAt(STILL[shape])];
		same(live.h, still.h * cover, 'the logo, size');
		same(live.x, still.x, 'the logo, x');
		same(live.y, still.y, 'the logo, y');
	}
});

test('every window has its own picture, and the page asks for the same one', async () => {
	const still = await readFile(new URL('./Still.astro', import.meta.url), 'utf8');
	const lines = Object.fromEntries([...still.matchAll(/^const (SHORT|TABLET|TALL) = '(.+)';$/gm)].map(([, name, media]) => [name.toLowerCase(), media]));
	const fits = (media: string, aspect: number) => [...media.matchAll(/\((min|max)-aspect-ratio: (\d+)\/(\d+)\)/g)].every(([, side, a, b]) => (side === 'min' ? aspect >= +a / +b : aspect <= +a / +b));
	for (const [w, h] of WINDOWS) assert.equal(['short', 'tablet', 'tall'].find((name) => fits(lines[name], w / h)) ?? 'wide', stillFor(w / h), `${w}x${h}`);
});

test('beside the card there is room for whoever lives there: it hops next to the words, not behind them', async () => {
	const read = (file: string) => readFile(new URL(file, import.meta.url), 'utf8');
	const [still, page, open] = await Promise.all(['./Still.astro', './site/HourLanding.astro', './site/open.ts'].map(read));
	// One line, drawn in three files.
	const [, wide, square] = still.match(/^const NARROW = '\(max-width: ([\d.]+)px\), \(max-aspect-ratio: (\d+\/\d+)\)';$/m)!;
	const narrow = `@media (max-width: ${wide}px), (max-aspect-ratio: ${square}) {`;
	assert.ok(still.includes(narrow) && page.includes(narrow), narrow);
	// Word for word: said the other way round, both would have the window that is exactly on the line.
	assert.ok(open.includes(`matchMedia('(max-width: ${wide}px), (max-aspect-ratio: ${square})')`), 'open.ts');
	const [a, b] = square.split('/').map(Number);
	let beside = 0;
	for (const [w, h] of [...WINDOWS, [1180, 820], [1180, 1000], [1194, 834], [1280, 720], [1280, 800], [1280, 940], [1280, 1024], [1280, 1300], [1366, 768], [1366, 1010], [1440, 1060], [3840, 1600]]) {
		if (w < +wide || w / h <= a / b) continue;
		beside++;
		// HourLanding.astro: the column (--max), its padding, and 27rem of words.
		const words = (w - Math.min(w, Math.max(1480, 0.77 * w))) / 2 + Math.min(64, Math.max(20, 0.04 * w)) + 432;
		for (let hour = 0; hour < 8; hour++) {
			const s = shot(hour, 'site', w / h);
			// Its body is about 1.9 wide. (An arm may reach further.)
			const body = s.sx * w - ((s.x + 0.95) * h) / s.h;
			assert.ok(body > words, `${w}x${h}: it stands at ${body.toFixed(0)}, the words go to ${words.toFixed(0)}`);
		}
	}
	assert.ok(beside > 8);
});

test('on a phone the place goes up with the page, exactly as far whatever the phone', () => {
	// HourLanding.astro lets the still picture stick that far up, from one number.
	for (let hour = 0; hour < 8; hour++) {
		for (const aspect of [STILL.tall, STILL.short, 412 / 732, 360 / 640, 0.75]) {
			const [from, to] = [shot(hour, 'site', aspect), shot(hour, 'card', aspect)];
			assert.ok(Math.abs(from.sy - to.sy - (shot(hour, 'site', STILL.tall).sy - shot(hour, 'card', STILL.tall).sy)) < 1e-9);
			for (const k of ['h', 'x', 'y', 'sx', 'tilt'] as const) assert.equal(from[k], to[k], `${k}: it only moves up`);
		}
	}
});

test('every creature unpacks to a whole body, the size of the logo', async () => {
	for (const name of ['mark', 'niya', 'gulp', 'hati', 'peek', 'hush', 'duar']) {
		const m = decodeMesh(await shape(name));
		const n = m.position.length / 3;
		assert.ok(n > 1000, name);
		assert.equal(Math.max(...m.index), n - 1, `${name}: every vertex is used`);
		for (let i = 0; i < m.normal.length; i += 3) assert.ok(Math.abs(Math.hypot(m.normal[i], m.normal[i + 1], m.normal[i + 2]) - 1) < 1e-3, `${name}: normals`);
		const y = m.position.filter((_, i) => i % 3 === 1);
		assert.ok(Math.min(...y) > -0.3 && Math.max(...y) < 3.6, `${name} stands ${Math.min(...y).toFixed(2)} … ${Math.max(...y).toFixed(2)}`);
	}
});

test('the liquid shape is inside where the logo is, and outside round it', async () => {
	const { dim, distance } = decodeVolume(await shape('liquid'));
	assert.equal(distance.length, dim[0] * dim[1] * dim[2]);
	assert.ok(distance.some((d) => d < 0), 'some of it is inside');
	assert.ok(distance[0] > 0, 'its corner is outside');
});
