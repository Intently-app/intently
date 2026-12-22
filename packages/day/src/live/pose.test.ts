// The camera inside an hour: the figure lands where the page has room for it, on any screen, and the
// home page's flight ends exactly where the hour's own page begins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_IDS } from '@intently/world/handoff';
import { SCENES } from '../world/scenes.ts';
import { project, isRest, MAX_ZETA } from './depth.ts';
import { frameAt } from './timeline.ts';
import { aims, feet, figureSide, poseInside, poseInto } from './pose.ts';
import type { Sprite } from './atlas.ts';

const sprite = (kind: string): Sprite => ({ u0: 0, v0: 0, u1: 1, v1: 1, box: [-20, -84, 20, 0], kind: kind as Sprite['kind'] });
const sprites = new Map([['walker', sprite('figure')], ['bird', sprite('bird')], ['drop', sprite('drop')]]);
const frame = (id: string, visW: number) => frameAt({ u: SCENES.findIndex((s) => s.id === id), visW, time: 0, velocity: 0, sprites, markRect: null });

for (const id of CHAPTER_IDS) {
	for (const visW of [462, 560, 1024, 1600, 2100]) {
		test(`${id} at ${visW}: the figure stands where the words leave room`, () => {
			const f = frame(id, visW);
			for (const p of [0, 1]) {
				const e = poseInside(f, id, p);
				const [x, y] = project(e, 1, ...feet(f));
				assert.ok(e.zeta >= 0.3 && e.zeta < MAX_ZETA);
				assert.ok(Math.abs(x) < visW / 2 - 30, `on screen: ${x.toFixed(0)}`);
				assert.ok(y > 780 && y < 1010, `feet near the bottom: ${y.toFixed(0)}`);
				// On a phone the words are above, so either side will do.
				if (p === 0 && visW > 780) assert.equal(Math.sign(x), figureSide(id), 'on the side the words leave');
			}
			assert.ok(aims(id, visW)[1].zeta > aims(id, visW)[0].zeta, 'the app is a step further in');
		});

		test(`${id} at ${visW}: the flight starts at rest and ends inside`, () => {
			const f = frame(id, visW);
			assert.ok(isRest(poseInto(f, id, 0)));
			const end = poseInto(f, id, 1);
			const inside = poseInside(f, id, 0);
			for (const k of ['zeta', 'cx', 'cy'] as const) assert.ok(Math.abs(end[k] - inside[k]) < 1e-6, k);
			let z = 0;
			for (let t = 0; t <= 1; t += 0.05) {
				const e = poseInto(f, id, t);
				assert.ok(e.zeta >= z - 1e-9, 'always forward');
				z = e.zeta;
			}
		});
	}
}
