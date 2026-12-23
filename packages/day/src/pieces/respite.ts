/** Either answer is a good one: that is the point of the pause. */
const SAY = {
	away: 'You just closed Facebook on purpose.',
	on: "That's fine. This time you chose it.",
} as const;

export function mountRespite(el: HTMLElement): void {
	const say = el.querySelector<HTMLElement>('[data-say]')!;
	for (const b of el.querySelectorAll<HTMLButtonElement>('[data-answer]')) {
		b.addEventListener('click', () => {
			say.textContent = SAY[b.dataset.answer as keyof typeof SAY];
			el.dataset.answered = b.dataset.answer;
		});
	}
}
