// What the pieces promise: the verse is whole, the plans only move what is still ahead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { words } from './qiraat.ts';
import { PLAN } from './paceshift.ts';
import { STYLES } from './mirror.ts';

const VERSE = 'ٱلَّذِينَ ءَامَنُوا۟ وَتَطْمَئِنُّ قُلُوبُهُم بِذِكْرِ ٱللَّهِ ۗ أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ';

test('splitting the verse into words changes nothing in it', () => {
	const w = words(VERSE);
	assert.equal(w.join(' '), VERSE);
	assert.equal(w.length, 11);
	assert.ok(w[5].endsWith('ۗ'), 'the pause mark stays with its word');
});

test('how a run felt only moves the days after it', () => {
	for (const p of Object.values(PLAN)) {
		assert.equal(p.km.length, 7);
		assert.deepEqual(p.km.slice(0, 4), PLAN.planned.km.slice(0, 4));
	}
	const week = (k: keyof typeof PLAN) => PLAN[k].km.reduce((a: number, b: number) => a + b, 0);
	assert.ok(week('hard') < week('planned') && week('planned') < week('easy'));
	assert.ok(PLAN.easy.say.includes(`${PLAN.easy.km[6]} km`) && PLAN.hard.say.includes(`${PLAN.hard.km[6]} km`));
});

test('every hairstyle has both halves and says what it takes to keep', () => {
	for (const s of STYLES) assert.ok(s.back && s.front && s.keep && s.name && s.short, s.id);
});
