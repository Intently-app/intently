// The switcher on /compare/ (components/compare/Switcher.astro): shows the picked app's answer only.
import { switcherPickParams, track } from '../lib/analytics';

const root = document.querySelector<HTMLElement>('[data-switcher]')!;
const picks = [...root.querySelectorAll<HTMLAnchorElement>('[data-pick]')];
const answers = [...root.querySelectorAll<HTMLElement>('.sw-answer')];
const fromHash = () => {
	const id = location.hash.slice(1);
	return answers.some((a) => a.id === id) ? id : null;
};

function show(id: string) {
	for (const a of answers) a.hidden = a.id !== id;
	for (const p of picks) {
		if (p.dataset.pick === id) p.setAttribute('aria-current', 'true');
		else p.removeAttribute('aria-current');
	}
}

show(fromHash() ?? answers[0].id);
root.classList.add('is-live');

root.addEventListener('click', (e) => {
	const pick = (e.target as Element).closest<HTMLAnchorElement>('[data-pick]');
	if (!pick || e.metaKey || e.ctrlKey || e.shiftKey) return;
	e.preventDefault(); // the answer opens in place, so the page doesn't jump
	const id = pick.dataset.pick!;
	show(id);
	history.replaceState(null, '', `#${id}`);
	track('switcher_pick', switcherPickParams(id));
});

// A link to another answer elsewhere on the page, or a changed address.
addEventListener('hashchange', () => {
	const id = fromHash();
	if (id) show(id);
});
