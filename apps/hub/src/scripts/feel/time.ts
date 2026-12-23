/**
 * Time: every seed of the dandelion is a week, and the ones already lived have flown. Opening "this
 * week" lets the rest go quiet, and Loop's week grows out of the one seed that is now.
 */
import { lifeWeeks, weeksLived } from '@intently/day/lib/math';
import type { Feel } from '@intently/planet/hero';
import { carry } from '@intently/day/pieces/carry';
import type { HourTools } from '../world/hour.ts';

/** The life length the weeks are counted for: an assumption, said next to it. */
const LIFE = 80;
const fmt = (n: number) => Math.round(n).toLocaleString('en');

export function mountTime(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="time"]');
	if (!root) return {};
	const age = root.querySelector<HTMLInputElement>('[data-age]')!;
	const out = (k: string) => root.querySelector<HTMLElement>(`[data-out="${k}"]`)!;

	const total = lifeWeeks(LIFE);
	let target = weeksLived(+age.value);
	let changed = 0;

	const update = () => {
		const a = +age.value;
		target = weeksLived(a);
		out('age').textContent = String(a);
		out('lived').textContent = fmt(target);
		out('ahead').textContent = fmt(Math.max(0, total - target));
		root.querySelector<HTMLElement>('[data-past]')!.hidden = a < LIFE;
		root.querySelector<HTMLElement>('[data-ahead-line]')!.hidden = a >= LIFE;
		// The week the visitor is in goes with them into Loop.
		carry('loop', { week: target + 1 });
		redrawStill(doc, target, total);
		changed = performance.now();
	};
	age.addEventListener('input', update);
	root.querySelector('[data-open]')!.addEventListener('click', () => tools.done(0));
	update();

	return {
		// The seeds take a moment to leave.
		busy: () => performance.now() - changed < 2500,
		act: () => ({ lived: Math.min(target, total), total }),
	};
}

/** Without the live world, the still frame of weeks below shows the same numbers. */
function redrawStill(doc: Document, lived: number, total: number) {
	const svg = doc.querySelector<SVGSVGElement>('.feel svg.weeks');
	if (!svg) return;
	const P = 10;
	const left = 34;
	const rows = Math.ceil(total / 52);
	const full = Math.floor(Math.min(lived, total) / 52);
	const rest = Math.min(lived, total) % 52;
	svg.setAttribute('viewBox', `0 0 ${left + 52 * P} ${rows * P + 4}`);
	svg.querySelector('[data-ahead]')?.setAttribute('height', String(rows * P));
	svg.querySelector('[data-lived]')?.setAttribute('height', String(full * P));
	const r = svg.querySelector('[data-lived-rest]');
	r?.setAttribute('y', String(full * P));
	r?.setAttribute('width', String(rest * P));
	const now = svg.querySelector('[data-now]');
	now?.setAttribute('cx', String(left + rest * P + P / 2));
	now?.setAttribute('cy', String(full * P + P / 2));
	now?.toggleAttribute('hidden', lived >= total);
	svg.setAttribute('aria-label', `${total.toLocaleString('en')} weeks in a ${total / 52}-year life, ${Math.min(lived, total).toLocaleString('en')} of them lived.`);
}
