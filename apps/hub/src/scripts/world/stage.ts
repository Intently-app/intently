/**
 * The pinned stage of an hour page: one screen that holds still while the visitor passes from the act
 * to the app. Scrolling is the only clock. The act, when it is done, simply scrolls the visitor on, so
 * the page is never in a state scrolling can't reach, and going back is scrolling back.
 *
 *   progress 0 ─ act ─ .16 ─ the scene turns ─ .74 ─ app ─ 1
 *
 * Without the live world the stage isn't pinned (no html.staged): the same two parts simply follow
 * each other down the page, and `go` jumps between them.
 */
import { clamp01, turnAt } from './stage-timing.ts';

export class Stage {
	private section: HTMLElement;
	private view: HTMLElement;
	private raf = 0;
	/** The turn as drawn: it eases towards the scroll, so a mouse wheel's steps don't show. */
	private shown = -1;

	constructor(section: HTMLElement, view: HTMLElement) {
		this.section = section;
		this.view = view;
		// A control reached with the keyboard is always on screen.
		section.addEventListener('focusin', (e) => this.face(e.target as Element));
		for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(ev, () => cancelAnimationFrame(this.raf), { passive: true });
	}

	get pinned(): boolean {
		return document.documentElement.classList.contains('staged');
	}

	private get travel(): number {
		return Math.max(1, this.section.offsetHeight - this.view.offsetHeight);
	}

	/** Where the scroll says the turn is. */
	get target(): number {
		if (!this.pinned) return 0;
		return turnAt(-this.section.getBoundingClientRect().top / this.travel);
	}

	/** Moves the drawn turn towards the scroll; call once per frame. */
	step(dt: number): number {
		const to = this.target;
		if (this.shown < 0) this.shown = to;
		else this.shown += (to - this.shown) * (1 - Math.exp(-dt * 12));
		if (Math.abs(to - this.shown) < 0.0008) this.shown = to;
		return this.shown;
	}

	get turn(): number {
		return Math.max(0, this.shown);
	}

	get moving(): boolean {
		return this.shown !== this.target;
	}

	/** Shows a control on the stage: its half comes to it. False if there was nothing to do. */
	face(el: Element): boolean {
		const beat = this.pinned && this.section.contains(el) && el.closest<HTMLElement>('[data-beat]')?.dataset.beat;
		if (beat === 'app' && this.target < 0.9) this.go('app', 0);
		else if (beat === 'act' && this.target > 0.1) this.go('act', 0);
		else return false;
		return true;
	}

	/** Brings the visitor to the act or the app. */
	go(beat: 'act' | 'app', ms = 1500): void {
		cancelAnimationFrame(this.raf);
		const top = this.section.getBoundingClientRect().top + scrollY;
		const el = this.section.querySelector<HTMLElement>(`[data-beat="${beat}"]`);
		if (!this.pinned) {
			el?.scrollIntoView({ behavior: 'auto', block: 'start' });
			return;
		}
		const to = beat === 'act' ? top : top + this.travel * 0.9;
		if (ms <= 0) {
			scrollTo({ top: to, behavior: 'instant' });
			return;
		}
		const from = scrollY;
		const t0 = performance.now();
		const tick = (now: number) => {
			const t = clamp01((now - t0) / ms);
			const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
			scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
			if (t < 1) this.raf = requestAnimationFrame(tick);
		};
		this.raf = requestAnimationFrame(tick);
	}
}
