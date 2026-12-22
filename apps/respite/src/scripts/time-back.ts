// The time-back card on /screen-time-calculator/ (components/calculator/TimeBack.astro).
import { toolCompleteParams, track } from '../lib/analytics';
import { ART } from '../lib/report-card-art';
import { BACK_YEAR, backCardSvg, backPath, backSentence, isCut, type Cut } from '../lib/time-back';
import { cardShare } from './card-share';

const root = document.getElementById('time-back')!;
const live = root.querySelector<HTMLElement>('[data-tb-live]')!;
const share = cardShare(root, {
	tool: 'time_back',
	title: `My ${BACK_YEAR}, with time back`,
	fileName: `my-${BACK_YEAR}-time-back.png`,
	prefix: 't',
});

const show = (cut: Cut, png: boolean) =>
	share.show(
		{
			sentence: backSentence(cut, BACK_YEAR),
			url: `${location.origin}${backPath(cut, BACK_YEAR)}`,
			svg: (theme, idPrefix, fontCss) => backCardSvg(cut, BACK_YEAR, { format: 'post', theme, art: ART, idPrefix, fontCss }),
		},
		{ png },
	);

const picked = () => Number(root.querySelector<HTMLInputElement>('input[name="tb-cut"]:checked')?.value);

let counted = false;
root.addEventListener('change', () => {
	const cut = picked();
	if (!isCut(cut)) return;
	show(cut, true);
	live.textContent = backSentence(cut, BACK_YEAR);
	// Once per visit; the pick is one of five steps, nothing about the person.
	if (!counted) track('tool_complete', toolCompleteParams('time_back', `${cut}_min`));
	counted = true;
});

// The browser may restore an earlier pick on reload. The picture (and its two fonts) waits until the card is near.
const start = picked();
if (isCut(start)) show(start, false);
new IntersectionObserver((entries, seen) => {
	if (!entries.some((e) => e.isIntersecting)) return;
	seen.disconnect();
	share.prepare();
}, { rootMargin: '200px' }).observe(root);
