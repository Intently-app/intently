// Plays the pause inside a blog post's call to action (components/PauseDemo.astro). Loaded on the first press
// of "Feel the pause". Escape or × closes it and gives the focus back to that button.
import { pauseDemoParams, track, type PauseStep } from '../lib/analytics';

/** One breath; matches the pd-breath animation. */
const BREATH_MS = 4000;

const root = document.getElementById('pause-demo')!;
const main = document.querySelector<HTMLElement>('[data-cta-main]')!;
const start = main.querySelector<HTMLButtonElement>('[data-pause-start]')!;
const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
let timer: number | undefined;

function show(step: 'breathe' | 'ask' | 'end') {
	clearTimeout(timer);
	for (const s of steps) s.hidden = s.dataset.step !== step;
}

const send = (step: PauseStep) => track('pause_demo', pauseDemoParams(step));

export function play() {
	main.hidden = true;
	root.hidden = false;
	start.setAttribute('aria-expanded', 'true');
	show('breathe');
	root.focus({ preventScroll: true });
	root.scrollIntoView({ block: 'nearest' });
	send('start');
	timer = window.setTimeout(() => {
		show('ask');
		root.querySelector<HTMLElement>('[data-step="ask"] .pd-title')!.focus({ preventScroll: true });
	}, BREATH_MS);
}

function close() {
	clearTimeout(timer);
	root.hidden = true;
	main.hidden = false;
	start.setAttribute('aria-expanded', 'false');
	start.focus({ preventScroll: true });
}

root.addEventListener('keydown', (e) => {
	if (e.key === 'Escape') close();
});
root.querySelector('[data-pause-close]')!.addEventListener('click', close);
root.querySelector('[data-pause-again]')!.addEventListener('click', play);
root.querySelectorAll<HTMLButtonElement>('[data-pause-end]').forEach((b) =>
	b.addEventListener('click', () => {
		const choice = b.dataset.pauseEnd as PauseStep;
		show('end');
		for (const t of root.querySelectorAll<HTMLElement>('[data-for]')) t.hidden = t.dataset.for !== choice;
		root.querySelector<HTMLElement>(`[data-for="${choice}"]`)!.focus({ preventScroll: true });
		send(choice);
	}),
);
