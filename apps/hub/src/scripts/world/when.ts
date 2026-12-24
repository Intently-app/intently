/** When to start fetching what the page can do without. */

/**
 * Once the page is up: its words and picture are painted and loaded, and the browser has a quiet
 * moment. Someone who already moves gets it at once, and `now` skips the wait (stepping in from the
 * home page, where the scene must carry straight on).
 */
export function afterFirstPaint(now = false): Promise<void> {
	if (now) return Promise.resolve();
	return new Promise((done) => {
		const HURRY = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
		const go = () => {
			for (const e of HURRY) removeEventListener(e, go);
			done();
		};
		for (const e of HURRY) addEventListener(e, go, { passive: true, once: true });
		const quiet = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1200 }) : setTimeout(go, 200));
		if (document.readyState === 'complete') quiet();
		else addEventListener('load', quiet, { once: true });
	});
}

/** Now, or when the visitor looks at the page again. */
export function onceSeen(then: () => void): void {
	if (document.visibilityState === 'visible') then();
	else document.addEventListener('visibilitychange', () => onceSeen(then), { once: true });
}
