import { tell } from './carry.ts';

/** One example week. Today is Thursday; only the days ahead can move. */
export const PLAN = {
	planned: { km: [0, 6, 0, 8, 0, 5, 16], say: 'Right on plan. The week stays as it is.' },
	easy: { km: [0, 6, 0, 8, 0, 6, 18], say: "Good legs. Sunday's long run grows to 18 km." },
	hard: { km: [0, 6, 0, 8, 0, 0, 13], say: 'Then Saturday is rest, and Sunday eases to 13 km.' },
} as const;

const MAX = 20;

export function mountPace(el: HTMLElement): void {
	const say = el.querySelector<HTMLElement>('[data-say]')!;
	const buttons = [...el.querySelectorAll<HTMLButtonElement>('[data-felt]')];
	const days = [...el.querySelectorAll<HTMLElement>('[data-day]')];
	for (const b of buttons) {
		b.addEventListener('click', () => {
			const plan = PLAN[b.dataset.felt as keyof typeof PLAN];
			for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
			days.forEach((d, i) => {
				const km = plan.km[i];
				d.style.setProperty('--h', String(km / MAX));
				d.classList.toggle('rest', km === 0);
				d.classList.toggle('moved', km !== PLAN.planned.km[i]);
				d.querySelector('[data-km]')!.textContent = km ? String(km) : 'rest';
			});
			say.textContent = plan.say;
			el.dataset.felt = b.dataset.felt;
			tell('paceshift', el, { felt: b.dataset.felt as keyof typeof PLAN });
		});
	}
}
