import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setAside } from './math.ts';
import { pondFill, pondStage } from './pond.ts';

test('the pond is a puddle for a few hundred and full for half a million', () => {
	assert.equal(pondFill(0), 0);
	assert.equal(pondFill(100), 0);
	assert.ok(pondFill(setAside(5, 10)) > 0.5);
	assert.equal(pondFill(1e7), 1);
	for (let t = 100; t < 1e6; t *= 1.7) assert.ok(pondFill(t * 1.7) >= pondFill(t), 'more set aside never shrinks it');
});

test('life arrives in order as the pond fills', () => {
	assert.deepEqual([0.05, 0.2, 0.35, 0.5, 0.6, 0.9].map(pondStage), [0, 1, 2, 3, 4, 5]);
});
