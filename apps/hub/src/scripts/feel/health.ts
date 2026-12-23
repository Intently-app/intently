/**
 * Health: hold the button and the figure runs, the meadow going by, for a few seconds; then it's
 * over, and it was a run. (A pretend one, and the page says so by never giving it a distance.)
 * PaceShift takes it from there: it asks how the run felt.
 */
import type { Feel } from '@intently/planet/hero';
import { holdButton } from '@intently/day/feel/hold';
import type { HourTools } from '../world/hour.ts';

const SECONDS = 5;

export const RUN_CUES = ['And off we go.', 'Easy. No one is timing you.', 'Nearly there.', 'There. Catch your breath.'] as const;

export function mountHealth(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="health"]');
	if (!root) return {};
	const button = root.querySelector<HTMLButtonElement>('[data-run]')!;
	const cue = root.querySelector<HTMLElement>('[data-cue]')!;
	let say = '';
	let done = false;

	const run = holdButton(button, SECONDS, {
		onFrame: (h) => {
			root.dataset.run = String(Math.round(h.level * 100));
			button.style.setProperty('--done', h.level.toFixed(3));
			const text = h.level >= 1 ? RUN_CUES[3]
				: h.active ? RUN_CUES[Math.min(2, Math.floor(h.level * 3))]
				: h.level > 0 ? 'A breather is fine. Hold to go on.' : '';
			if (text !== say) cue.textContent = say = text;
			if (h.level >= 1 && !done) {
				done = true;
				tools.done(1700);
			}
		},
	});

	return {
		busy: () => run.active || run.level < 1,
		act: () => ({ run: run.level, legs: run.active ? 1 : 0 }),
	};
}
