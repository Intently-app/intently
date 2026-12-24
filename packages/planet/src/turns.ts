/** The browser does one thing at a time: a long one holds up scrolling, so what the planet needs is made in short turns. */

/** What comes next gets a turn of its own, and the page has one in between. */
export const wait = () => new Promise<void>((done) => setTimeout(done));

/** Shaping the land and planting it take a while on a phone, so they are done in turns of a few milliseconds: the page stays quick. */
export const turns = () => {
	let t = performance.now();
	return async () => {
		if (performance.now() - t < 7) return;
		await wait();
		t = performance.now();
	};
};
