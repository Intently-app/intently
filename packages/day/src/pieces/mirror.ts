import { calm, onCarry, onSeen, tell } from './carry.ts';

/** Hair in a 200-unit portrait: what falls behind the head, then what frames the face. */
export const STYLES = [
	{
		id: 'crop', short: 'Short', name: 'Textured crop', keep: 'A trim every four weeks',
		back: 'M52 92C46 52 70 28 102 28s54 24 47 64z',
		front: 'M52 98C44 54 70 27 102 27c36 0 55 28 47 71-3-14-7-22-14-28-17 7-50 7-68-2-8 7-12 17-15 30z',
	},
	{
		id: 'bob', short: 'To the jaw', name: 'Side part, to the jaw', keep: 'A trim every eight weeks',
		back: 'M46 92C38 40 74 22 102 22c40 0 64 28 55 76-1 20-4 34-11 48H57c-7-14-11-32-11-54z',
		front: 'M54 108c-6-34 4-54 24-62 16 16 46 22 68 60 5-38-12-72-46-72-36 0-54 32-46 74z',
	},
	{
		id: 'long', short: 'Long', name: 'Long and loose', keep: 'Twice a year is plenty',
		back: 'M44 92C34 36 72 18 102 18c42 0 66 32 56 84 2 38 8 66 14 88H28c8-24 14-58 16-98z',
		front: 'M100 40c-18 12-38 24-46 66-8-40 10-74 46-76 36 2 54 36 46 76-8-42-28-54-46-66z',
	},
	{
		id: 'knot', short: 'Up', name: 'Top knot', keep: 'Two minutes, no scissors',
		back: 'M100 4a19 17 0 1 1 0 34 19 17 0 0 1 0-34z',
		front: 'M54 98C46 56 70 31 100 31s54 25 46 67c-6-24-22-38-46-38S60 74 54 98z',
	},
] as const;

export function mountMirror(el: HTMLElement): void {
	const q = (s: string) => el.querySelector<HTMLElement>(s)!;
	const say = q('[data-say]');
	const buttons = [...el.querySelectorAll<HTMLButtonElement>('[data-style]')];
	const still = say.textContent!;
	let word = '';

	for (const b of buttons) {
		b.addEventListener('click', () => {
			const s = STYLES.find((x) => x.id === b.dataset.style)!;
			for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
			for (const h of el.querySelectorAll<SVGPathElement>('[data-hair]')) h.setAttribute('opacity', h.dataset.hair === s.id ? '1' : '0');
			tell('mirror', el, { style: s.id });
			q('[data-name]').textContent = s.name;
			q('[data-keep]').textContent = s.keep;
			say.textContent = word ? `Still someone who is ${word}.` : still;
		});
	}
	onCarry('mirror', el, (d) => {
		word = d.word;
		say.textContent = word ? `Someone who is ${word}, trying on hair.` : still;
	});
	// The shape is read off the face once, the way the app does it.
	onSeen(el, () => {
		if (calm()) return;
		q('[data-shape]').animate([{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: 0.3 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 1600, easing: 'ease-out' });
	});
}
