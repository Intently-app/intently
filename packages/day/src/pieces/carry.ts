/**
 * What the visitor brings from the scene into an app's piece: the week they are in, the coffee they
 * picked, the word they chose. The two never import each other; the piece listens on its own element.
 * Nothing carried leaves the page.
 */
export interface Carried {
	loop: { week: number };
	hisab: { name: string; account: string; amount: number; currency: string };
	mirror: { word: string };
}

export function carry<K extends keyof Carried>(piece: K, detail: Carried[K]): void {
	for (const el of document.querySelectorAll<HTMLElement>(`[data-piece="${piece}"]`)) {
		// Kept on the element too: the piece may start after the scene has spoken.
		(el as HTMLElement & { __carried?: unknown }).__carried = detail;
		el.dispatchEvent(new CustomEvent('piece:carry', { detail }));
	}
}

export function onCarry<K extends keyof Carried>(piece: K, el: HTMLElement, fn: (d: Carried[K]) => void): void {
	el.addEventListener('piece:carry', (e) => fn((e as CustomEvent<Carried[K]>).detail));
	const had = (el as HTMLElement & { __carried?: Carried[K] }).__carried;
	if (had) fn(had);
}

/** What was pressed in a piece, for the place it stands in to answer (the app's own site). It stays on the page too. */
export interface Told {
	/** Loop: a thing found its day (0 Monday … 6 Sunday), or left it again. */
	loop: { day: number; placed: boolean };
	paceshift: { felt: 'easy' | 'planned' | 'hard' };
	twohearts: { answered: true };
	mirror: { style: 'crop' | 'bob' | 'long' | 'knot' };
}

export function tell<K extends keyof Told>(piece: K, el: HTMLElement, detail: Told[K]): void {
	el.dispatchEvent(new CustomEvent(`piece:${piece}`, { detail, bubbles: true }));
}

/**
 * Runs `fn` when the piece is really in front of the visitor: mostly on screen, and not still growing
 * out of the scene (the hour page marks its view data-at="app" once it has). Once.
 */
export function onSeen(el: HTMLElement, fn: () => void): void {
	const view = el.closest<HTMLElement>('.view');
	let ran = false;
	const go = () => {
		if (ran) return;
		ran = true;
		io.disconnect();
		mo?.disconnect();
		fn();
	};
	let near = false;
	const check = () => {
		const waiting = view && document.documentElement.classList.contains('staged') && view.dataset.at !== 'app';
		if (near && !waiting) go();
	};
	const io = new IntersectionObserver(([e]) => {
		near = e.isIntersecting;
		check();
	}, { threshold: 0.5 });
	const mo = view ? new MutationObserver(check) : null;
	if (view) mo!.observe(view, { attributes: true, attributeFilter: ['data-at'] });
	io.observe(el);
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
