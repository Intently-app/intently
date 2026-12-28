/** Who places the page while it loads: the browser, which puts the scroll back where it was, or the page's own scripts. */

/** The page has loaded, and the first frame after that has been drawn: the scroll is where Back wants it. */
export const loaded = new Promise<void>((done) => {
	const drawn = () => requestAnimationFrame(() => requestAnimationFrame(() => done()));
	if (document.readyState === 'complete') drawn();
	else addEventListener('load', drawn, { once: true });
});

/**
 * From here on the scripts have placed the page. A `load` that is still to come would have the browser put
 * its own scroll back once more, and what is being read off the screen with it.
 *
 * The setting belongs to the entry in the history, so it goes back before the visitor leaves this one,
 * also for another place on this page.
 */
export function placed(): void {
	const auto = () => {
		history.scrollRestoration = 'auto';
	};
	const link = (e: Event) => {
		if ((e.target as Element | null)?.closest?.('a[href]')) auto();
	};
	history.scrollRestoration = 'manual';
	addEventListener('pagehide', auto, { once: true });
	addEventListener('click', link, { capture: true });
	void loaded.then(() => {
		removeEventListener('click', link, { capture: true });
		auto();
	});
}
