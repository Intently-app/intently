import { calm, onSeen } from './carry.ts';

/** The verse's words. A pause mark standing on its own belongs to the word before it. */
export function words(arabic: string): string[] {
	const out: string[] = [];
	for (const w of arabic.split(' ')) {
		if (out.length && /^[\u06D6-\u06ED]+$/.test(w)) out[out.length - 1] += ` ${w}`;
		else out.push(w);
	}
	return out;
}

const PACE = 640;

export function mountQiraat(el: HTMLElement): void {
	const list = [...el.querySelectorAll<HTMLElement>('[data-word]')];
	const watch = el.querySelector<HTMLElement>('[data-watch]')!;
	let timer = 0;

	const read = () => {
		clearInterval(timer);
		if (calm()) return;
		let i = -1;
		el.classList.add('reading');
		for (const w of list) w.classList.remove('read', 'now');
		const next = () => {
			i++;
			list.forEach((w, k) => {
				w.classList.toggle('read', k < i);
				w.classList.toggle('now', k === i);
			});
			if (i >= list.length) {
				clearInterval(timer);
				el.classList.remove('reading');
				return;
			}
			// The watch keeps to the same word.
			watch.textContent = list[i].textContent;
		};
		next();
		timer = window.setInterval(next, PACE);
	};
	el.querySelector('[data-again]')!.addEventListener('click', read);
	onSeen(el, read);
}
