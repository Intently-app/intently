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
 */
export function placed(): void {
	const auto = () => {
		history.scrollRestoration = 'auto';
	};
	history.scrollRestoration = 'manual';
	addEventListener('pagehide', auto, { once: true });
	void loaded.then(auto);
}
