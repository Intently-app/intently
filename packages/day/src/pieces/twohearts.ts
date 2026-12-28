import { tell } from './carry.ts';

/** Three answers someone might give; the visitor picks one rather than typing something private here. */
export const ANSWERS = ['You save me the last bite.', 'You text when you get home.', 'You listen without fixing it.'] as const;

export function mountTwoHearts(el: HTMLElement): void {
	const mine = el.querySelector<HTMLElement>('[data-mine]')!;
	const theirs = el.querySelector<HTMLElement>('[data-their-answer]')!;
	const sealed = el.querySelector<HTMLElement>('[data-sealed]')!;
	const say = el.querySelector<HTMLElement>('[data-say]')!;
	const picks = [...el.querySelectorAll<HTMLButtonElement>('[data-mine-pick]')];

	mine.textContent = 'Pick one below.';
	theirs.hidden = true;
	sealed.hidden = false;
	for (const b of picks) {
		b.addEventListener('click', () => {
			mine.textContent = b.dataset.minePick!;
			theirs.hidden = false;
			sealed.hidden = true;
			el.dataset.open = '';
			tell('twohearts', el, { answered: true });
			el.querySelector('.two')!.classList.add('opened');
			say.textContent = 'Both in, so both open. Now you have something to talk about.';
			// The button that was pressed is gone with its list: keep the keyboard where the answer is.
			mine.tabIndex = -1;
			mine.focus({ preventScroll: true });
		});
	}
}
