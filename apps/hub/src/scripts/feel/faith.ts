/**
 * Faith: hold the lantern (or tap and let it brighten on its own). As its light grows the night
 * warms, the stars come out more and the fireflies drift towards it; when it is full, the verse comes
 * out of it, on the phone and the watch Qira'at keeps in step. It doesn't fade when you let go.
 */
import type { Feel } from '@intently/planet/hero';
import { holdButton } from '@intently/day/feel/hold';
import type { HourTools } from '../world/hour.ts';

const SECONDS = 6;

export function mountFaith(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="faith"]');
	if (!root) return {};
	const button = root.querySelector<HTMLButtonElement>('[data-lantern]')!;
	const cue = root.querySelector<HTMLElement>('[data-cue]')!;
	let say = '';
	let done = false;
	const lamp = holdButton(button, SECONDS, {
		onFrame: (h) => {
			root.dataset.light = String(Math.round(h.level * 100));
			button.style.setProperty('--done', h.level.toFixed(3));
			const text = h.level >= 1 ? 'Stay as long as you like.' : h.active ? 'Slowly…' : h.level > 0 ? 'Hold on a little longer, or tap to let it brighten.' : '';
			if (text !== say) cue.textContent = say = text;
			if (h.level >= 1 && !done) {
				done = true;
				tools.done(1900);
			}
		},
	});

	return {
		busy: () => lamp.active,
		// Scrolling on lights it too: nobody reads the verse in the dark.
		act: () => ({ light: lamp.level }),
	};
}
