// "Feel the pause" in blog posts: its event, and the promises the markup has to keep.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pauseDemoParams } from "../src/lib/analytics-core.ts";

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");
const demo = read("components/PauseDemo.astro");
const script = read("scripts/pause-demo.ts");

test("the event says only how far the demo got", () => {
	for (const step of ["start", "walk_away", "continue"]) {
		assert.deepEqual(pauseDemoParams(step), { step });
		if (step !== "start") assert.ok(demo.includes(`data-pause-end="${step}"`) && demo.includes(`data-for="${step}"`), step);
	}
});

test("the breath lasts as long in the styles as in the script", () => {
	const ms = Number(script.match(/BREATH_MS = (\d+)/)[1]);
	assert.equal(Number(demo.match(/animation: pd-breath (\d+)s/)[1]) * 1000, ms);
	assert.match(demo, /prefers-reduced-motion: no-preference/);
});

test("it starts hidden, and its code loads on the press", () => {
	assert.match(demo, /id="pause-demo"[^>]* hidden/);
	const cta = read("components/ArticleCta.astro");
	assert.match(cta, /data-pause-start[^>]* hidden/);
	assert.match(cta, /addEventListener\('click', async \(\) => \(await import\('\.\.\/scripts\/pause-demo'\)\)/);
});
