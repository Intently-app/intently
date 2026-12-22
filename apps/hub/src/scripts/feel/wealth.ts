/**
 * Wealth: pick something small you pay for most days, and ten years of it fill the pond. Each drop
 * from the spring is a day and each stone on the shore a year; things come to live in the water as it
 * rises (@intently/day/world/pond). Then it is written down once, properly: Hisab's ledger.
 */
import { setAside } from '@intently/day/lib/math';
import { pondFill, pondStage } from '@intently/day/world/pond';
import { drawPond } from '@intently/day/live/pond';
import type { Feel } from '@intently/day/live/hero';
import { carry } from '@intently/day/pieces/carry';
import { money } from '@intently/day/lib/money';
import type { HourTools } from '../world/hour.ts';

export const YEARS = 10;

/** What the pond says about itself, by what has arrived (PondLife.stage). */
export const POND_NOTES = [
	'A puddle, for now.',
	'Reeds have found it.',
	'The first lily pads.',
	'Someone has built a jetty.',
	'A paper boat, moored at the end.',
	'The lilies are in flower.',
];

/** Which of the pond's notes fits a total set aside (in base units: dollars, or 20 taka). */
export const pondNote = (total: number) => POND_NOTES[pondStage(pondFill(total))];

export function mountWealth(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="wealth"]');
	if (!root) return {};
	const currency = root.querySelector<HTMLSelectElement>('[data-currency]')!;
	const leaks = [...root.querySelectorAll<HTMLButtonElement>('[data-leak]')];
	const note = root.querySelector<HTMLElement>('[data-pond-note]')!;
	const open = root.querySelector<HTMLButtonElement>('[data-open]')!;
	const out = (k: string) => root.querySelector<HTMLElement>(`[data-out="${k}"]`)!;

	/** How many of this currency make one base unit (1 for dollars, 20 for taka). */
	const scaleOf = () => +(currency.selectedOptions[0]?.dataset.scale ?? 1) || 1;
	let picked = leaks.find((b) => b.getAttribute('aria-pressed') === 'true') ?? leaks[0];
	let base = +picked.dataset.leak!;
	let target = 0;
	let shown = 0;

	const update = () => {
		const scale = scaleOf();
		const cur = currency.value;
		base = +picked.dataset.leak!;
		const perDay = base * scale;
		const total = setAside(perDay, YEARS);
		out('perDay').textContent = money(perDay, cur);
		out('year').textContent = money(setAside(perDay, 1), cur);
		out('total').textContent = money(total, cur);
		root.dataset.total = String(Math.round(total));
		for (const b of leaks) {
			b.querySelector('[data-leak-amount]')!.textContent = money(+b.dataset.leak! * scale, cur);
			b.setAttribute('aria-pressed', String(b === picked));
		}
		// The pond is sized in base units, so a taka pond and a dollar pond fill alike.
		target = pondFill(total / scale);
		root.dataset.pond = String(pondStage(target));
		note.textContent = pondNote(total / scale);
		carry('hisab', { name: picked.dataset.name!, account: picked.dataset.account!, amount: perDay, currency: cur });
	};
	for (const b of leaks) {
		b.addEventListener('click', () => {
			picked = b;
			update();
		});
	}
	currency.addEventListener('input', update);
	open.addEventListener('click', () => tools.done(0));
	update();
	// The pond fills from nothing the first time, so the picture says what the numbers do.
	shown = target * 0.25;

	return {
		busy: () => Math.abs(target - shown) > 0.003,
		patch(frame, { dt, time, sprites }) {
			shown += (target - shown) * Math.min(1, dt * 1.6);
			if (!frame.pondSite) return;
			// More drops, faster, for a larger daily amount.
			drawPond(frame, sprites, frame.pondSite, {
				fill: shown,
				years: YEARS,
				drops: 2 + Math.min(6, Math.round(Math.log2(1 + base))),
				rate: 0.3 + Math.min(1.6, Math.log10(1 + base) * 0.9),
				grown: 1,
				wind: Math.sin(time * 0.23) * 0.25,
			}, time);
		},
		source: (frame, { toScreen }) => (frame.pond ? toScreen(frame.pond[0], frame.pond[1]) : null),
	};
}
