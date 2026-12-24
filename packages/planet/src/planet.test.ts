import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { ARC, from, ground, R, STEP } from './ground.ts';
import { STILL, between, shot, stillAt, stillFor } from './shots.ts';
import { decodeMesh, decodeVolume } from './shapes.ts';

test('one place at a time: the hours on either side are outside the picture', () => {
	/** How far a place reaches along the path from where its creature stands. */
	const reach = 5;
	for (const aspect of [16 / 9, 1.6, 1.33, 0.75, 0.462]) {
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

test('the live view takes over from the picture without a jump, on the phones people have', () => {
	// Safari with and without its bars, Chrome on Android, an app's own web view, a small phone; a laptop and a big screen.
	for (const [w, h] of [[390, 664], [390, 745], [412, 732], [412, 788], [390, 844], [360, 640], [1440, 900], [1920, 1080]]) {
		const aspect = w / h;
		const shape = stillFor(aspect);
		for (let hour = 0; hour < 8; hour++) {
			for (const beat of ['home', 'act', 'site', 'bye'] as const) {
				const live = shot(hour, beat, aspect);
				const still = shot(hour, beat, STILL[shape]);
				// The picture covers the window: how large one step of the world is in it, against the live view.
				const size = Math.max(aspect / STILL[shape], 1) / still.h / (1 / live.h);
				const where = `${beat} ${hour} at ${w}x${h} (${shape})`;
				assert.ok(Math.abs(size - 1) < 0.08, `${where}: the picture is ${size.toFixed(2)} times the live size`);
				assert.ok(Math.abs(live.sx - still.sx) < 0.03 && Math.abs(live.sy - still.sy) < 0.03, `${where}: the place moves`);
			}
		}
	}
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
