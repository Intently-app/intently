// The stage's timing: the act is alone at the start, the app is alone at the end, and in between
// something is always on screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beats, turnAt } from './stage-timing.ts';

test('the act has the screen to itself first, and the app at the end', () => {
	assert.equal(turnAt(0), 0);
	assert.equal(turnAt(0.1), 0, 'a nudge of scroll changes nothing yet');
	assert.equal(turnAt(0.9), 1, 'the app is settled before the stage lets go');
	assert.deepEqual(beats(0), { act: 1, thing: 0, words: 0 });
	assert.deepEqual(beats(1), { act: 0, thing: 1, words: 1 });
});

test('the act is gone before the app\'s words arrive, and the screen is never empty', () => {
	for (let q = 0; q <= 1.0001; q += 0.02) {
		const b = beats(q);
		assert.ok(!(b.act > 0.01 && b.words > 0.01), `words over words at ${q.toFixed(2)}`);
		assert.ok(b.act + b.thing > 0.05, `nothing on screen at ${q.toFixed(2)}`);
	}
});
