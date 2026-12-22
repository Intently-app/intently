// The switcher on /compare/ (src/data/switcher.ts): every answer is complete, short, hedged and sourced.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { SWITCH_APPS, SWITCH_ROWS } from "../src/data/switcher.ts";
import { switcherPickParams } from "../src/lib/analytics-core.ts";

const facts = readFileSync(new URL("../docs/competitor-facts.md", import.meta.url), "utf8");

test("seven apps, each with all four rows in a sentence or two", () => {
	assert.equal(SWITCH_APPS.length, 7);
	for (const a of SWITCH_APPS)
		for (const { key } of SWITCH_ROWS) {
			assert.ok(a[key]?.trim(), `${a.name}: ${key}`);
			assert.ok(a[key].length <= 130, `${a.name}: ${key} is ${a[key].length} characters`);
		}
});

test("ids are unique hashes, and the event sends only the app", () => {
	const ids = SWITCH_APPS.map((a) => a.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const id of ids) {
		assert.match(id, /^[a-z]+(-[a-z]+)*$/);
		assert.deepEqual(Object.keys(switcherPickParams(id)), ["app"]);
	}
});

test("every price is hedged", () => {
	for (const a of SWITCH_APPS) for (const { key } of SWITCH_ROWS) assert.doesNotMatch(a[key], /(?<!around )\$/, `${a.name}: ${key}`);
});

test("every answer links to a post that exists, and its facts have a source", () => {
	for (const a of SWITCH_APPS) {
		assert.ok(existsSync(new URL(`../src/content/blog/${a.guide.href.split("/")[2]}.md`, import.meta.url)), a.guide.href);
		assert.ok(facts.includes(`| switcher:${a.id} |`), `docs/competitor-facts.md has no row switcher:${a.id}`);
	}
});
