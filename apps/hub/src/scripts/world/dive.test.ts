import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diveTiming } from '@intently/world/timing';
import { diveAt, MAX_PUSH, returnAt } from './dive.ts';

const color: [number, number, number] = [0.18, 0.38, 0.47];

test('the dive starts at rest and ends in the app colour', () => {
	const a = diveAt('full', color, 0);
	assert.deepEqual([a.push, a.aim, a.fill], [0, 0, 0]);
	assert.equal(diveAt('full', color, diveTiming('full').navAt).fill, 1);
});

test('the camera only moves forward and never passes the thing', () => {
	let prev = -1;
	for (let t = 0; t <= 700; t += 10) {
		const { push } = diveAt('full', color, t);
		assert.ok(push >= prev && push <= MAX_PUSH);
		prev = push;
	}
});

test('the thing it dives into grows and comes to the middle', () => {
	const d = diveTiming('full');
	const end = diveAt('full', color, d.navAt);
	assert.ok(end.aim > 0.5, `aim ${end.aim}`);
	assert.ok(1 / (1 - end.push) > 2.5, 'well magnified by the handover');
	assert.ok(1 / (1 - diveAt('full', color, d.hubMs).push) > 7, 'and 8× at the end of the flight');
});

test('the colour bridge does not move the camera', () => {
	for (const t of [0, 150, 300]) assert.equal(diveAt('bridge', color, t).push, 0);
	assert.equal(diveAt('bridge', color, 300).fill, 1);
});

test('the way back starts in the colour and ends at rest', () => {
	assert.equal(returnAt('full', color, 0).fill, 1);
	const end = returnAt('full', color, 700);
	assert.deepEqual([end.push, end.fill], [0, 0]);
});
