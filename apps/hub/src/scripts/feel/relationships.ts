/**
 * Relationships: someone you love, their age and how often you see them. The visits ahead are
 * lanterns along the path to the house, where somebody left the light on. Then something to do
 * about it tonight: TwoHearts' question rises from between the two of them.
 */
import { visitsLeft } from '@intently/day/lib/math';
import type { Feel } from '@intently/planet/hero';
import type { HourTools } from '../world/hour.ts';

const LIFESPAN = 85;
const fmt = (n: number) => Math.round(n).toLocaleString('en');

export function mountRelationships(doc: Document, tools: HourTools): Feel {
	const root = doc.querySelector<HTMLElement>('[data-feel="relationships"]');
	if (!root) return {};
	const age = root.querySelector<HTMLInputElement>('[data-their-age]')!;
	const per = root.querySelector<HTMLInputElement>('[data-per-year]')!;
	const out = (k: string) => root.querySelector<HTMLElement>(`[data-out="${k}"]`)!;

	let target = 0;
	let changed = 0;

	const update = () => {
		const a = +age.value;
		const p = +per.value;
		target = visitsLeft(a, p, LIFESPAN);
		out('age').textContent = String(a);
		out('per').textContent = String(p);
		out('visits').textContent = fmt(target);
		root.dataset.visits = String(target);
		root.querySelector<HTMLElement>('[data-some]')!.hidden = target === 0;
		root.querySelector<HTMLElement>('[data-none]')!.hidden = target !== 0;
		redrawStill(doc, target);
		changed = performance.now();
	};
	age.addEventListener('input', update);
	per.addEventListener('input', update);
	root.querySelector('[data-open]')!.addEventListener('click', () => tools.done(0));
	update();

	return {
		busy: () => performance.now() - changed < 2500,
		act: () => ({ visits: target }),
	};
}

/** The still dots below: one per visit (20 to a row). */
function redrawStill(doc: Document, n: number) {
	const svg = doc.querySelector<SVGSVGElement>('.feel svg.visits');
	if (!svg) return;
	const COLS = 20;
	const P = 22;
	const rows = Math.max(1, Math.ceil(n / COLS));
	svg.setAttribute('viewBox', `0 0 ${COLS * P} ${rows * P}`);
	svg.setAttribute('aria-label', `${n} dots, one for each visit ahead.`);
	const ns = 'http://www.w3.org/2000/svg';
	svg.replaceChildren(...Array.from({ length: n }, (_, i) => {
		const c = doc.createElementNS(ns, 'circle');
		c.setAttribute('cx', String((i % COLS) * P + P / 2));
		c.setAttribute('cy', String(Math.floor(i / COLS) * P + P / 2));
		c.setAttribute('r', String(P * 0.32));
		return c;
	}));
}
