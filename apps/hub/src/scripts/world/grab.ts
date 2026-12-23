/**
 * Take hold of the planet: drag it sideways and it turns under your hand. The scroll stays the one
 * thing that says where in the day the visitor is, so a drag simply scrolls; let go with some speed
 * and it rolls on, and comes to rest at an hour. Up and down stay the browser's own scrolling.
 */
export interface GrabHooks {
	/** Page pixels scrolled for each pixel of drag. */
	rate(): number;
	/** Put the page here now, or bring it here smoothly. */
	scrollTo(y: number, smooth: boolean): void;
	/** The resting place nearest to a scroll position. */
	settle(y: number): number;
	/** Whether the planet can be held right now. */
	free(): boolean;
	/** A press that wasn't a drag. */
	tap(e: PointerEvent): void;
}

export function attachGrab(root: HTMLElement, hooks: GrabHooks): () => void {
	let held: { id: number; x: number; y: number; at: number; on: boolean; v: number; last: number; t: number } | null = null;
	const land = (e: Event) => !(e.target as Element).closest('a, button, input, select, textarea, label, h1, h2, p, li, nav, footer, .family-wrap');
	const down = (e: PointerEvent) => {
		if (!e.isPrimary || e.button !== 0 || !hooks.free() || !land(e)) return;
		held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: scrollY, on: false, v: 0, last: e.clientX, t: e.timeStamp };
	};
	const move = (e: PointerEvent) => {
		if (!held || e.pointerId !== held.id) return;
		const dx = e.clientX - held.x;
		if (!held.on) {
			if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - held.y)) return;
			held.on = true;
			root.classList.add('holding');
			root.setPointerCapture(held.id);
		}
		const dt = Math.max(1, e.timeStamp - held.t);
		held.v += ((e.clientX - held.last) / dt - held.v) * 0.4;
		held.last = e.clientX;
		held.t = e.timeStamp;
		hooks.scrollTo(held.at - dx * hooks.rate(), false);
	};
	const up = (e: PointerEvent) => {
		if (!held || e.pointerId !== held.id) return;
		const was = held;
		held = null;
		root.classList.remove('holding');
		if (!was.on) {
			if (e.type === 'pointerup' && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 8) hooks.tap(e);
			return;
		}
		const speed = e.timeStamp - was.t > 80 ? 0 : was.v;
		hooks.scrollTo(hooks.settle(scrollY - speed * 420 * hooks.rate()), true);
	};
	root.addEventListener('pointerdown', down);
	root.addEventListener('pointermove', move, { passive: true });
	root.addEventListener('pointerup', up);
	root.addEventListener('pointercancel', up);
	return () => {
		root.removeEventListener('pointerdown', down);
		root.removeEventListener('pointermove', move);
		root.removeEventListener('pointerup', up);
		root.removeEventListener('pointercancel', up);
	};
}
