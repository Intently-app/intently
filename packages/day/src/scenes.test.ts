import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTER_IDS } from '@intently/world/handoff';
import { SCENES, scene } from './scenes.ts';
import { SKY } from './sky.ts';

test('the day runs prologue, the seven chapters in order, finale, each under a real sky', () => {
	assert.deepEqual(SCENES.map((s) => s.id), ['prologue', ...CHAPTER_IDS, 'finale']);
	for (const s of SCENES) assert.ok(SKY[scene(s.id).sky], `${s.id} sky`);
});
