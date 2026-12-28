import { calm, onCarry, tell } from './carry.ts';

/** Tap a task and it flies to the gap Loop found for it; tap again to take it back out. */
export function mountLoop(el: HTMLElement): void {
	const say = el.querySelector<HTMLElement>('[data-say]')!;
	const tasks = [...el.querySelectorAll<HTMLButtonElement>('[data-task]')];
	const slotOf = (b: HTMLElement) => el.querySelector<HTMLElement>(`[data-slot="${b.dataset.task}"]`)!;

	const set = (b: HTMLButtonElement, on: boolean) => {
		b.setAttribute('aria-pressed', String(on));
		b.querySelector<HTMLElement>('[data-when-out]')!.hidden = !on;
		b.querySelector<HTMLElement>('[data-long]')!.hidden = on;
		slotOf(b).toggleAttribute('data-free', !on);
	};
	for (const b of tasks) set(b, false);
	say.textContent = 'Tap one. It finds a gap that fits.';

	for (const b of tasks) {
		b.addEventListener('click', () => {
			const on = b.getAttribute('aria-pressed') !== 'true';
			set(b, on);
			tell('loop', el, { day: Number(b.dataset.day), placed: on });
			const placed = tasks.filter((t) => t.getAttribute('aria-pressed') === 'true').length;
			const name = b.querySelector('span')!.textContent;
			say.textContent = placed === tasks.length ? 'Room for all three, around what was already there.'
				: on ? `${name}: ${b.dataset.when}.` : `${name} is out again. No hard feelings.`;
			if (!on || calm()) return;
			const slot = slotOf(b);
			const from = b.getBoundingClientRect();
			const to = slot.getBoundingClientRect();
			slot.animate([
				{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top - to.top}px) scale(2.2)`, opacity: 0.4 },
				{ transform: 'none', opacity: 1 },
			], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
		});
	}

	onCarry('loop', el, ({ week }) => {
		el.querySelector('[data-week]')!.textContent = `week ${week.toLocaleString('en')} of your life`;
	});
}
