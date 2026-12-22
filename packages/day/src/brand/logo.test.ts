// The figure is drawn from the same mark the site ships: the copy here must stay equal to the hub's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the mark in this package is the hub\'s mark', () => {
	const here = readFileSync(new URL('./intently-logo.svg', import.meta.url), 'utf8');
	const hub = readFileSync(new URL('../../../../apps/hub/public/brand/intently-logo.svg', import.meta.url), 'utf8');
	assert.equal(here, hub);
});
