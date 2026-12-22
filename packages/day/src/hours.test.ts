// The hours, the scenes, the hand-over and the registry agree about which app lives when.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APPS } from '@intently/registry';
import { APP_CHAPTER, CHAPTER_IDS } from '@intently/world/handoff';
import { HOURS, hourOf } from './hours.ts';
import { scene } from './world/scenes.ts';

test('seven hours in order, each with its scene\'s sky and one real app', () => {
	assert.deepEqual(HOURS.map((h) => h.id), [...CHAPTER_IDS]);
	for (const h of HOURS) {
		assert.equal(h.sky, scene(h.id).sky, h.id);
		assert.equal(APP_CHAPTER[h.app], h.id, h.app);
		assert.equal(h.path, `/${h.id}/`);
	}
	for (const a of APPS) assert.ok(hourOf(a.id), a.id);
});
