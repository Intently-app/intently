/**
 * Health: hold the button and the figure runs, the meadow going by, for a few seconds; then it's
 * over, and it was a run. (A pretend one, and the page says so by never giving it a distance.)
 * PaceShift takes it from there: it asks how the run felt.
 */
import type { Feel } from '@intently/day/live/hero';
import { holdButton } from '@intently/day/feel/hold';
import type { HourTools } from '../world/hour.ts';

const SECONDS = 5;
/** How far the run goes, in scenes: about a fifth of the way to the next hour. */
const GROUND = 0.24;

export const RUN_CUES = ['And off we go.', 'Easy. No one is timing you.', 'Nearly there.', 'There. Catch your breath.'] as const;

export function mountHealth(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="health"]');
	if (!root) return {};
	const button = root.querySelector<HTMLButtonElement>('[data-run]')!;
	const cue = root.querySelector<HTMLElement>('[data-cue]')!;
	let say = '';
	let done = false;
	let legs = 0;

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
		busy: () => run.active || legs > 0.02,
		ahead: () => run.level * GROUND,
		patch(frame, { dt, time }) {
			legs += ((run.active ? 1 : 0) - legs) * Math.min(1, dt * 7);
			if (legs < 0.01) return;
			// Three steps a second: a push off the ground, a lean into it, and the wind it makes.
			const step = Math.abs(Math.sin(time * 9.4));
			for (const d of frame.sprites) {
				if (d.kind !== 'walker' || d.flipY) continue;
				const squash = (1 - step) * 0.07 * legs;
				d.scaleY = (d.scaleY ?? 1) * (1 - squash);
				d.scale *= 1 + squash * 0.5;
				d.y -= step * 7 * legs;
				d.lean = (d.lean ?? 0) + 7 * legs;
			}
			frame.wind = Math.max(frame.wind ?? 0, 0.8 * legs);
		},
	};
}
