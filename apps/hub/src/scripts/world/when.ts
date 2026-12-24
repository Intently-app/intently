/** When to start fetching what the page can do without. */

/**
 * The still pictures have come (or never will): nothing heavier may slow them down. That is the page's
 * first one, which is on its way whether or not the visitor has scrolled past it, and any on screen now.
 */
function pictures(): Promise<unknown> {
	const waiting = [...document.querySelectorAll<HTMLImageElement>('.still img')].filter((img) => {
		const r = img.getBoundingClientRect();
		return !img.complete && (img.loading !== 'lazy' || (r.width > 0 && r.top < innerHeight && r.bottom > 0));
	});
	return Promise.all(waiting.map((img) => new Promise<void>((done) => {
		for (const e of ['load', 'error']) img.addEventListener(e, () => done(), { once: true });
	})));
}

/**
 * Once the page is up: its words and picture are painted and loaded, and the browser has a quiet
 * moment. Someone who already moves (or comes back to the middle of the page: `soon`) gets it as soon
 * as the picture in front of them is there, and `now` waits for nothing (stepping in from the home
 * page, where the scene must carry straight on).
 */
export function afterFirstPaint(when?: 'now' | 'soon' | false): Promise<void> {
	if (when === 'now') return Promise.resolve();
	return new Promise((done) => {
		const HURRY = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
		const go = () => {
			stop();
			done();
		};
		const hurry = () => {
			stop();
			void pictures().then(go);
		};
		const stop = () => {
			for (const e of HURRY) removeEventListener(e, hurry);
		};
		for (const e of HURRY) addEventListener(e, hurry, { passive: true, once: true });
		const quiet = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 200));
		if (when === 'soon') hurry();
		else if (document.readyState === 'complete') quiet();
		else addEventListener('load', quiet, { once: true });
	});
}

/** Now, or when the visitor looks at the page again. */
export function onceSeen(then: () => void): void {
	if (document.visibilityState === 'visible') then();
	else document.addEventListener('visibilitychange', () => onceSeen(then), { once: true });
}
