/**
 * What each app's place does with what is pressed in the app's card. The card says it (tell() in
 * @intently/day/pieces/carry); this turns it into the place's own terms, a little more every frame.
 */
import type { Told } from '@intently/day/pieces/carry';
import type { Feel } from '../hero.ts';
import { clamp } from '../math.ts';

type App = keyof Told;
export interface Answer<K extends App> extends Feel {
	told(what: Told[K]): void;
}
/** `play`: something for the creature to do, once. `end`: how far the visitor is towards the goodbye, 0 … 1. */
type Make<K extends App> = (play: (move: string) => void, end: () => number) => Answer<K>;

/** From `now` towards `to`, `step` at most. */
const towards = (now: number, to: number, step: number) => now + clamp(to - now, -step, step);

/** How long a seed is in the air, in seconds. */
const FALL = 2.6;
/** How far up the hill a good run goes, and how much of the hill a second takes. */
const EASY = 0.36;
const SPEED = 0.17;

export const ANSWERS: { [K in App]: Make<K> } = {
	/** A thing you mean to do comes off the clock and down to its day. */
	loop(play) {
		const planned = Array<number>(7).fill(0);
		const week = Array<number>(7).fill(0);
		let cheered = false;
		return {
			told({ day, placed }) {
				planned[day] = placed ? 1 : 0;
				cheered = false;
			},
			act(dt) {
				// Back up it goes quicker than it came.
				week.forEach((k, d) => (week[d] = towards(k, planned[d], dt / (planned[d] ? FALL : FALL / 2))));
				if (!cheered && week.filter((k) => k >= 1).length === 3) {
					cheered = true;
					play('happy');
				}
				return { week };
			},
			busy: () => week.some((k, d) => k !== planned[d]),
		};
	},

	/** Easy: a few more steps up. Hard: sit down. For the goodbye it stands at the foot of the steps again. */
	paceshift(play, end) {
		let felt: Told['paceshift']['felt'] = 'planned';
		let run = 0;
		let cheer = '';
		return {
			told(what) {
				felt = what.felt;
				cheer = felt === 'easy' ? 'happy' : felt === 'planned' ? 'curious' : '';
			},
			act(dt) {
				if (end() >= 1) {
					run = 0;
					cheer = '';
					return { run, legs: 0, rest: false };
				}
				const to = felt === 'easy' ? EASY : 0;
				const was = run;
				run = towards(run, to, dt * SPEED);
				const legs = Math.sign(run - was);
				if (!legs && cheer) {
					play(cheer);
					cheer = '';
				}
				return { run, legs, rest: felt === 'hard' && !legs };
			},
			busy: () => end() < 1 && run !== (felt === 'easy' ? EASY : 0),
		};
	},

	/** Theirs is in already; when yours is too, the other window lights up. */
	twohearts(play) {
		let answered = 0;
		return {
			told() {
				answered = 1;
				play('happy');
			},
			act: () => ({ answered }),
		};
	},

	/** The reflection wears it. */
	mirror(play) {
		let style: Told['mirror']['style'] = 'crop';
		return {
			told(what) {
				if (what.style !== style) play('curious');
				style = what.style;
			},
			act: () => ({ style }),
		};
	},
};
