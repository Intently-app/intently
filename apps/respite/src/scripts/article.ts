// Blog posts (src/layouts/BlogPost.astro): reading progress, contents, text size, sharing, and where the call to action sits.
import { page, shareParams, track } from '../lib/analytics';

const body = document.querySelector<HTMLElement>('.article-body');
const post = document.querySelector<HTMLElement>('.post');
const minutes = Number(post?.dataset.minutes) || 1;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The call to action renders after the post; move it before the third section, where readers
// getting value from the post still are (before the last one in short posts).
{
	const cta = document.getElementById('inline-cta');
	const h2s = [...document.querySelectorAll('.article-body > h2')];
	const anchor = h2s.length >= 4 ? h2s[2] : h2s.length >= 2 ? h2s.at(-1) : null;
	if (cta && anchor) anchor.insertAdjacentElement('beforebegin', cta);
}

// Wide tables scroll sideways inside their own box, which is focusable for keyboard scrolling.
body?.querySelectorAll('table').forEach((table) => {
	const wrap = document.createElement('div');
	wrap.className = 'table-scroll';
	wrap.tabIndex = 0;
	wrap.setAttribute('role', 'region');
	wrap.setAttribute('aria-label', 'Table');
	table.insertAdjacentElement('beforebegin', wrap);
	wrap.appendChild(table);
	const mark = () => wrap.classList.toggle('is-scrollable', wrap.scrollWidth > wrap.clientWidth + 2);
	mark();
	// The box and the table resize separately (web fonts load late, the viewport turns).
	const ro = new ResizeObserver(mark);
	ro.observe(wrap);
	ro.observe(table);
});

// A link on every section heading, so a reader can share the exact part they mean.
const status = document.getElementById('share-status');
async function copy(url: string) {
	try {
		await navigator.clipboard.writeText(url);
		return true;
	} catch {
		return false;
	}
}
body?.querySelectorAll<HTMLElement>('h2[id], h3[id]').forEach((h) => {
	const a = document.createElement('a');
	a.className = 'heading-link';
	a.href = `#${h.id}`;
	a.setAttribute('aria-label', `Copy link to “${h.textContent?.trim()}”`);
	a.textContent = '#';
	a.addEventListener('click', async (e) => {
		e.preventDefault();
		const url = `${location.origin}${location.pathname}#${h.id}`;
		history.replaceState(null, '', `#${h.id}`);
		if (await copy(url) && status) status.textContent = 'Link to this section copied';
		a.classList.add('copied');
		setTimeout(() => a.classList.remove('copied'), 1600);
	});
	h.appendChild(a);
});

// Share: the system share sheet where there is one (phones), otherwise copy the link.
document.querySelectorAll<HTMLButtonElement>('[data-share]').forEach((button) => {
	const label = button.querySelector('[data-share-label]');
	const canShare = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
	if (canShare && label) label.textContent = 'Share';
	button.addEventListener('click', async () => {
		const url = location.href.split('#')[0];
		if (canShare) {
			try {
				await navigator.share({ title: document.title, url });
				track('share', shareParams('native_share', 'article', page()));
			} catch { /* dismissed */ }
			return;
		}
		if (await copy(url) && label) {
			track('share', shareParams('copy_link', 'article', page()));
			label.textContent = 'Link copied';
			if (status) status.textContent = 'Link copied';
			setTimeout(() => (label.textContent = 'Copy link'), 1800);
		}
	});
});

// Text size, remembered on this device.
const sizeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-size]')];
function applySize(size: string) {
	if (size === 'm') delete document.documentElement.dataset.readSize;
	else document.documentElement.dataset.readSize = size;
	sizeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.size === size)));
}
applySize(document.documentElement.dataset.readSize ?? 'm');
sizeButtons.forEach((b) =>
	b.addEventListener('click', () => {
		const size = b.dataset.size ?? 'm';
		// Keep the line being read in place while the text reflows.
		const anchor = activeHeading();
		const before = anchor?.getBoundingClientRect().top ?? 0;
		applySize(size);
		try {
			if (size === 'm') localStorage.removeItem('respite-read-size');
			else localStorage.setItem('respite-read-size', size);
		} catch { /* private mode */ }
		if (anchor) window.scrollBy(0, anchor.getBoundingClientRect().top - before);
	}),
);

// Back to top.
document.querySelectorAll('[data-to-top]').forEach((a) =>
	a.addEventListener('click', (e) => {
		e.preventDefault();
		window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
		history.replaceState(null, '', location.pathname);
	}),
);

// Sections: progress per section, minutes left, the current one in the rail and the pill.
const sectionIds = [...document.querySelectorAll<HTMLElement>('.contents-list > li')].map((li) => li.dataset.section ?? '');
const sectionHeads = sectionIds.map((id) => document.getElementById(id)).filter((h): h is HTMLElement => !!h);
const railItems = new Map([...document.querySelectorAll<HTMLElement>('.contents-list > li')].map((li) => [li.dataset.section, li]));
const sheetItems = new Map([...document.querySelectorAll<HTMLElement>('.sheet-list > li')].map((li) => [li.dataset.section, li]));
const timeLeft = [...document.querySelectorAll<HTMLElement>('[data-time-left]')];
const pill = document.getElementById('section-pill');
const pillSection = document.querySelector<HTMLElement>('[data-pill-section]');
const progressBar = document.getElementById('reading-progress-bar');
const end = document.querySelector<HTMLElement>('.byline');
const LINE = () => window.innerHeight * 0.3;

function activeHeading() {
	let current: HTMLElement | undefined;
	for (const h of sectionHeads) if (h.getBoundingClientRect().top - LINE() <= 0) current = h;
	return current;
}

// Long contents lists scroll on their own; keep the current section in view without moving the page.
const railList = document.querySelector<HTMLElement>('.contents-list');
function keepInView(li: HTMLElement) {
	if (!railList || railList.scrollHeight <= railList.clientHeight) return;
	requestAnimationFrame(() => {
		const top = li.offsetTop - railList.offsetTop;
		const target = top - railList.clientHeight / 3;
		railList.scrollTo({ top: Math.max(0, target), behavior: reduceMotion ? 'auto' : 'smooth' });
	});
}

// How far this reader got, kept on this device only, so /blog/ can offer "Continue reading"
// and mark finished posts. Furthest point wins; at most 200 posts are kept.
const READ_KEY = 'respite-reading';
const slug = location.pathname.replace(/^\/blog\/|\/$/g, '');
let lastSaved = -1;
let saveTimer: number | undefined;
function remember(done: number) {
	if (done < 0.03 || Math.abs(done - lastSaved) < 0.02) return;
	clearTimeout(saveTimer);
	saveTimer = window.setTimeout(() => {
		try {
			const all = JSON.parse(localStorage.getItem(READ_KEY) || '{}');
			const prev = all[slug]?.p ?? 0;
			all[slug] = { p: Math.max(prev, Math.round(done * 100) / 100), at: Date.now() };
			const keep = Object.entries(all).sort((a: any, b: any) => b[1].at - a[1].at).slice(0, 200);
			localStorage.setItem(READ_KEY, JSON.stringify(Object.fromEntries(keep)));
			lastSaved = done;
		} catch { /* storage blocked */ }
	}, 800);
}

function update() {
	const line = LINE();
	const startY = (body?.getBoundingClientRect().top ?? 0) + scrollY;
	const endY = (end?.getBoundingClientRect().top ?? document.body.scrollHeight) + scrollY;
	const done = Math.min(1, Math.max(0, (scrollY + line - startY) / Math.max(1, endY - startY)));
	if (progressBar) progressBar.style.transform = `scaleX(${done})`;
	remember(done);

	const left = Math.ceil(minutes * (1 - done));
	const text = done <= 0.02 ? `${minutes} min read` : left <= 0 ? 'Finished' : left === 1 ? 'About 1 min left' : `${left} min left`;
	timeLeft.forEach((el) => (el.textContent = el.classList.contains('pill-time') ? text.replace(' read', '').replace('About ', '') : text));

	const current = activeHeading();
	sectionHeads.forEach((h, i) => {
		const top = h.getBoundingClientRect().top + scrollY;
		const next = sectionHeads[i + 1];
		const bottom = next ? next.getBoundingClientRect().top + scrollY : endY;
		const p = Math.min(1, Math.max(0, (scrollY + line - top) / Math.max(1, bottom - top)));
		const li = railItems.get(h.id);
		li?.style.setProperty('--p', p.toFixed(3));
		const isCurrent = h === current;
		if (isCurrent && li && !li.classList.contains('is-current')) keepInView(li);
		li?.classList.toggle('is-current', isCurrent);
		li?.querySelector(':scope > a')?.toggleAttribute('aria-current', isCurrent);
		const si = sheetItems.get(h.id);
		si?.classList.toggle('is-current', isCurrent);
		si?.classList.toggle('is-read', p >= 1);
	});

	if (pill && pillSection) {
		pillSection.textContent = current?.textContent?.replace(/#$/, '').trim() || 'Contents';
		const endTop = end?.getBoundingClientRect().top ?? Infinity;
		const show = !!current && endTop > window.innerHeight * 0.6;
		pill.hidden = false;
		pill.classList.toggle('is-shown', show);
		pill.inert = !show;
	}
}

let ticking = false;
const onScroll = () => {
	if (ticking) return;
	ticking = true;
	requestAnimationFrame(() => {
		update();
		ticking = false;
	});
};
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);

// /blog/<slug>/#continue (from "Continue reading" on /blog/) returns to the furthest point read.
if (location.hash === '#continue') {
	try {
		const p = JSON.parse(localStorage.getItem(READ_KEY) || '{}')[slug]?.p ?? 0;
		const startY = (body?.getBoundingClientRect().top ?? 0) + scrollY;
		const endY = (end?.getBoundingClientRect().top ?? 0) + scrollY;
		if (p > 0 && endY > startY) window.scrollTo(0, startY + p * (endY - startY) - LINE());
	} catch { /* storage blocked */ }
	history.replaceState(null, '', location.pathname);
}
update();

// The contents sheet (phones and tablets).
const sheet = document.getElementById('contents-sheet') as HTMLDialogElement | null;
pill?.addEventListener('click', () => {
	sheet?.showModal();
	sheet?.querySelector<HTMLElement>('.is-current a, .sheet-list a')?.focus();
});
sheet?.querySelector('[data-close-sheet]')?.addEventListener('click', () => sheet.close());
sheet?.addEventListener('click', (e) => {
	if (e.target === sheet) sheet.close(); // the backdrop
});
sheet?.querySelectorAll<HTMLAnchorElement>('.sheet-list a').forEach((a) =>
	a.addEventListener('click', (e) => {
		e.preventDefault();
		sheet.close();
		const id = a.hash.slice(1);
		document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
		history.replaceState(null, '', `#${id}`);
	}),
);
