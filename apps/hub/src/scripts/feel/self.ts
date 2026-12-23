/**
 * Self: the garden mirror is blurred while you move (the pointer, the page) and clears when you hold
 * still. Choose a word for who you see; each one becomes a light beside Kuri, and it grows a little. Then look closer, at the outside: Mirror.
 */
import type { Feel } from '@intently/planet/hero';
import { carry } from '@intently/day/pieces/carry';
import type { HourTools } from '../world/hour.ts';

const STILL_AFTER = 2;

export function becoming(acts: string[]): string {
	if (acts.length === 0) return '…';
	if (acts.length === 1) return acts[0];
	return `${acts.slice(0, -1).join(', ')} and ${acts[acts.length - 1]}`;
}

export function mountSelf(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="self"]');
	if (!root) return {};
	const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-act]')];
	const sentence = root.querySelector<HTMLElement>('[data-becoming]')!;
	const cue = root.querySelector<HTMLElement>('[data-cue]')!;

	let movedAt = performance.now();
	let stillness = 0;
	let chosen: string[] = [];

	const moved = () => (movedAt = performance.now());
	addEventListener('pointermove', moved, { passive: true });
	addEventListener('scroll', moved, { passive: true });
	addEventListener('keydown', moved);

	const update = () => {
		chosen = chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.act!);
		const text = becoming(chosen);
		sentence.textContent = text;
		root.dataset.acts = String(chosen.length);
		carry('mirror', { word: chosen.length ? text : '' });
	};
	for (const chip of chips) {
		chip.addEventListener('click', () => {
			chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
			moved();
			update();
		});
	}
	root.querySelector('[data-open]')!.addEventListener('click', () => tools.done(0));
	update();

	let say = '';
	const step = (now: number) => {
		const quiet = (now - movedAt) / 1000;
		stillness = Math.min(1, Math.max(0, (quiet - 0.4) / STILL_AFTER));
		root.dataset.stillness = String(Math.round(stillness * 100));
		const text = stillness >= 1 ? 'There you are.' : 'Hold still…';
		if (text !== say) cue.textContent = say = text;
		requestAnimationFrame(step);
	};
	requestAnimationFrame(step);

	return {
		busy: () => true,
		act: () => ({ still: stillness, words: chips.map((c) => (chosen.includes(c.dataset.act!) ? 1 : 0)) }),
	};
}
