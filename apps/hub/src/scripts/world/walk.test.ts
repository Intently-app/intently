import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLD, nextHour, whereAt } from './walk.ts';

test('the day opens and ends on the logo, with the planet as its dot', () => {
	assert.deepEqual(whereAt(0), { hour: 0, out: 1 });
	assert.deepEqual(whereAt(8), { hour: 8, out: 1 });
});

test('at every hour the visitor is on the ground, in the middle of that place', () => {
	for (let i = 1; i <= 7; i++) assert.deepEqual(whereAt(i), { hour: i, out: 0 });
});

test('the planet holds still while an hour is being read', () => {
	for (let i = 2; i <= 6; i++) for (const d of [-HOLD, -0.1, 0.1, HOLD]) assert.equal(whereAt(i + d).hour, i, `${i}${d}`);
});

test('scrolling on only ever goes on through the day, without jumps', () => {
	let last = whereAt(0);
	for (let u = 0.005; u <= 8; u += 0.005) {
		const now = whereAt(u);
		assert.ok(now.hour >= last.hour, `hour goes back at ${u}`);
		assert.ok(now.hour - last.hour < 0.03, `hour jumps at ${u}`);
		assert.ok(Math.abs(now.out - last.out) < 0.03, `the view jumps at ${u}`);
		last = now;
	}
});

test('one hour ahead is fetched, in the direction of travel', () => {
	assert.equal(nextHour({ hour: 0, out: 1 }, 1), 1);
	assert.equal(nextHour({ hour: 3, out: 0 }, 1), 4);
	assert.equal(nextHour({ hour: 3, out: 0 }, -1), 2);
	assert.equal(nextHour({ hour: 0, out: 0 }, -1), null);
	assert.equal(nextHour({ hour: 8, out: 1 }, 1), null);
});
