/**
 * Attention: the morning is noisy. Holding the button for one slow breath (or tapping for a guided
 * one) quiets the giant phone until its screen is a window and the notifications lift away as birds;
 * let go early and the noise creeps back. That gap is Respite's whole idea, and its pause comes out
 * of the phone.
 */
import type { Feel } from '@intently/planet/hero';
import { holdButton } from '@intently/day/feel/hold';
import type { HourTools } from '../world/hour.ts';

const BREATH = 4;

export function mountAttention(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="attention"]');
	if (!root) return {};
	const button = root.querySelector<HTMLButtonElement>('[data-breathe]')!;
	const cue = root.querySelector<HTMLElement>('[data-cue]')!;

	// noise: 1 a crowded morning, 0 quiet; the breath fills over four seconds and fades if let go early.
	let noise = 1;
	let say = '';
	let done = false;
	const setCue = (text: string) => {
		if (text !== say) cue.textContent = say = text;
	};
	const breath = holdButton(button, BREATH, {
		decay: 6,
		onFrame: (h) => {
			noise = 1 - h.level;
			setCue(
				h.level >= 1 ? 'There. That gap, between the urge and the tap.'
				: h.active ? (h.level < 0.5 ? 'Breathe in…' : '…and out.')
				: h.level > 0 ? 'Hold for one slow breath, or tap to be guided.'
				: '',
			);
			root.dataset.calm = String(Math.round(h.level * 100));
			button.style.setProperty('--done', h.level.toFixed(3));
			if (h.level >= 1 && !done) {
				done = true;
				tools.done(1700);
			}
		},
	});

	return {
		busy: () => breath.active || (breath.level > 0 && breath.level < 1),
		act: () => ({ noise }),
	};
}
