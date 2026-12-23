/**
 * Attention: the morning is noisy. Holding the button for one slow breath (or tapping for a guided
 * one) quiets the notifications until they lift away as birds; let go early and the noise creeps
 * back. That gap is Respite's whole idea, and its pause comes out of the phone in the figure's hand.
 */
import type { Feel } from '@intently/day/live/hero';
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
		patch(frame, { time, sprites, progress }) {
			// Scrolling on is an answer too: the noise leaves as the app arrives.
			const loud = noise * (1 - Math.min(1, progress * 1.6));
			const wild = loud * loud;
			for (const d of frame.sprites) {
				if (d.kind !== 'pill') continue;
				// Restless while it's noisy, still and gone when it's quiet.
				d.x += Math.sin(time * 9 + d.y) * 4 * wild;
				d.y += Math.cos(time * 7 + d.x) * 3 * wild - (1 - loud) * 160;
				d.alpha *= Math.min(1, loud * 1.6);
			}
			for (const l of frame.lights) if (l.kind === 'phone') l.strength *= 0.25 + 0.75 * loud;
			// As the last notifications go, birds lift from where they were.
			const walker = frame.sprites.find((d) => d.kind === 'walker');
			const bird = sprites.get('bird');
			if (!walker || !bird || loud >= 0.35) return;
			const k = (0.35 - loud) / 0.35;
			for (let i = 0; i < 4; i++) {
				frame.sprites.push({
					sprite: bird,
					kind: 'bird',
					front: true,
					x: walker.x - 60 + i * 40 + Math.sin(time + i) * 10,
					y: walker.y - 120 - k * 260 - i * 18,
					scale: 0.9,
					scaleY: 0.6 + 0.4 * Math.sin(time * 9 + i),
					alpha: Math.min(1, k * 2) * (1 - Math.max(0, k - 0.8) * 5),
				});
			}
		},
		source(frame, { toScreen }) {
			const phone = frame.sprites.find((d) => d.kind === 'phone');
			return phone ? toScreen(phone.x, phone.y - 6) : null;
		},
	};
}
