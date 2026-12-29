import { test } from 'node:test';
import assert from 'node:assert/strict';
import { thrice } from './thrice.ts';

const failing = (times: number) => {
	let asked = 0;
	return { ask: async () => (++asked <= times ? Promise.reject(new Error(`no ${asked}`)) : 'yes'), asked: () => asked };
};

test('asks once when it is answered, and again when it is not', async () => {
	for (const failures of [0, 1, 2]) {
		const site = failing(failures);
		assert.equal(await thrice(site.ask, 0), 'yes');
		assert.equal(site.asked(), failures + 1);
	}
});

test('gives up after three times, with the last error', async () => {
	const site = failing(9);
	await assert.rejects(thrice(site.ask, 0), /no 3/);
	assert.equal(site.asked(), 3);
});
