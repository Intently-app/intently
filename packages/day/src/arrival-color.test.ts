// The apps that live in an hour are entered through that hour's own sky.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { APPS } from '@intently/registry';
import { arrivalColor, HOUR_SKY } from '@intently/world/arrival-color';
import { SKY } from './sky.ts';

test('the arrival colour is the hour\'s sky, or the app\'s own colour', () => {
	assert.deepEqual(HOUR_SKY, {
		loop: SKY.dawn.upper, paceshift: SKY.noon.upper, twohearts: SKY.dusk.upper, mirror: SKY.bluehour.upper,
	});
	for (const a of APPS) assert.match(arrivalColor(a), /^#[0-9A-Fa-f]{6}$/, a.id);
	assert.equal(arrivalColor(APPS.find((a) => a.id === 'respite')!), APPS.find((a) => a.id === 'respite')!.color);
});
