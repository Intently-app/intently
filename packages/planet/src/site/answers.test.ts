// What is pressed in an app's card happens in its place, in the place's own terms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANSWERS } from './answers.ts';

const run = (f: () => void, seconds: number, dt = 1 / 60) => {
	for (let t = 0; t < seconds; t += dt) f();
};

test('Loop: a seed comes down to the day the task was put on, and goes back when it is taken out', () => {
	const did: string[] = [];
	const loop = ANSWERS.loop((m) => did.push(m), () => 0);
	assert.deepEqual(loop.act!(0.016, 0).week, [0, 0, 0, 0, 0, 0, 0]);
	loop.told({ day: 3, placed: true });
	assert.ok(loop.busy!());
	run(() => loop.act!(1 / 60, 0), 1);
	const half = loop.act!(0, 0).week![3];
	assert.ok(half > 0.2 && half < 0.8, `on its way after a second (${half})`);
	run(() => loop.act!(1 / 60, 0), 3);
	assert.deepEqual(loop.act!(0, 0).week, [0, 0, 0, 1, 0, 0, 0]);
	assert.ok(!loop.busy!());
	assert.deepEqual(did, []);
	for (const day of [1, 5]) loop.told({ day, placed: true });
	run(() => loop.act!(1 / 60, 0), 4);
	assert.deepEqual(did, ['happy'], 'room for all three, said once');
	loop.told({ day: 3, placed: false });
	run(() => loop.act!(1 / 60, 0), 4);
	assert.deepEqual(loop.act!(0, 0).week, [0, 1, 0, 0, 0, 1, 0]);
});

test('PaceShift: easy goes up the steps, hard comes back down and rests', () => {
	const did: string[] = [];
	let end = 0;
	const pace = ANSWERS.paceshift((m) => did.push(m), () => end);
	assert.deepEqual(pace.act!(0.016, 0), { run: 0, legs: 0, rest: false });
	pace.told({ felt: 'easy' });
	assert.equal(pace.act!(0.1, 0).legs, 1);
	run(() => pace.act!(1 / 60, 0), 4);
	const up = pace.act!(0.016, 0);
	assert.ok(up.run! > 0.2 && up.legs === 0 && !up.rest);
	assert.deepEqual(did, ['happy']);
	pace.told({ felt: 'hard' });
	const down = pace.act!(0.1, 0);
	assert.ok(down.legs === -1 && !down.rest, 'it gets down first');
	run(() => pace.act!(1 / 60, 0), 4);
	assert.deepEqual(pace.act!(0.016, 0), { run: 0, legs: 0, rest: true });
	pace.told({ felt: 'planned' });
	assert.equal(pace.act!(0.016, 0).rest, false);
	assert.deepEqual(did, ['happy', 'curious']);
	pace.told({ felt: 'easy' });
	run(() => pace.act!(1 / 60, 0), 4);
	end = 1;
	assert.deepEqual(pace.act!(0.016, 0), { run: 0, legs: 0, rest: false }, 'back at the foot of the steps to wave');
});

test('TwoHearts: the other window stays dark until both have answered', () => {
	const two = ANSWERS.twohearts(() => {}, () => 0);
	assert.equal(two.act!(0.016, 0).answered, 0);
	two.told({ answered: true });
	assert.equal(two.act!(0.016, 0).answered, 1);
});

test('Mirror: the reflection starts in what the card shows, and wears what is picked', () => {
	const mirror = ANSWERS.mirror(() => {}, () => 0);
	assert.equal(mirror.act!(0.016, 0).style, 'crop');
	for (const style of ['bob', 'long', 'knot', 'crop'] as const) {
		mirror.told({ style });
		assert.equal(mirror.act!(0.016, 0).style, style);
	}
});
