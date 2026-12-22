// A result card (an SVG from src/lib/) shown in both themes, and turned into a PNG in the browser for the
// share sheet and "Save image". Nothing leaves the device unless it is shared.
// Used by the calculator's report card and the time-back card; markup: components/calculator/ShareButtons.astro.
import { toolShareParams, track, type Tool } from '../lib/analytics';
import { SIZES, type Theme } from '../lib/report-card';

export type SharedCard = {
	/** One sentence that says what the card shows: its label and the share text. */
	sentence: string;
	/** The link to share. */
	url: string;
	svg: (theme: Theme, idPrefix: string, fontCss?: string) => string;
};

type Options = { tool: Tool; title: string; fileName: string; prefix: string };

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const aborted = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

// The page's fonts can't reach an SVG drawn as an image, so the card's two are embedded.
let fontCss: Promise<string> | null = null;
function loadFontCss(): Promise<string> {
	fontCss ??= Promise.all([700, 800].map(async (weight) => {
		const res = await fetch(`/fonts/card/nunito-${weight}.ttf`);
		if (!res.ok) throw new Error(`font ${res.status}`);
		const bytes = new Uint8Array(await res.arrayBuffer());
		let bin = '';
		for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
		return `@font-face{font-family:Nunito;font-weight:${weight};src:url(data:font/ttf;base64,${btoa(bin)}) format("truetype")}`;
	})).then((rules) => rules.join(''), (e) => { fontCss = null; throw e; });
	return fontCss;
}

async function makePng(card: SharedCard, theme: Theme): Promise<Blob> {
	const { w, h } = SIZES.post;
	const svg = card.svg(theme, 'png-', await loadFontCss());
	const img = new Image(w, h);
	img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
	await img.decode();
	// Give the embedded fonts a frame to apply (Safari can draw the first frame without them).
	await new Promise((r) => requestAnimationFrame(() => r(null)));
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
	return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'));
}

/** Wire the figure and the share buttons inside root. show(null): no card to draw, the page's own link still shares. */
export function cardShare(root: HTMLElement, { tool, title, fileName, prefix }: Options) {
	const figure = root.querySelector<HTMLElement>('[data-card-figure]')!;
	const nativeBtn = root.querySelector<HTMLButtonElement>('[data-share-native]')!;
	const downloadBtn = root.querySelector<HTMLButtonElement>('[data-share-download]')!;
	const copyBtn = root.querySelector<HTMLButtonElement>('[data-share-copy]')!;
	const xBtn = root.querySelector<HTMLButtonElement>('[data-share-x]')!;
	let card: SharedCard | null = null;
	let png: Promise<File> | null = null;
	let ready: File | null = null;

	const url = () => (card ? card.url : location.href);
	const text = () => (card ? `${card.sentence} Work out yours:` : 'My screen time, added up. Work out yours:');

	/** Drawn before the tap: a share sheet must open straight from the tap, with no wait in between. */
	function prepare() {
		png = null;
		ready = null;
		if (!card) return;
		const next = makePng(card, darkQuery.matches ? 'dark' : 'light').then((blob) => new File([blob], fileName, { type: 'image/png' }));
		png = next;
		next.then((file) => { if (png === next) ready = file; }).catch(() => {});
	}
	darkQuery.addEventListener('change', prepare);

	async function copy() {
		try {
			await navigator.clipboard.writeText(url());
		} catch {
			return;
		}
		track('share', toolShareParams('copy_link', tool));
		const label = copyBtn.querySelector('span')!;
		label.textContent = 'Copied';
		setTimeout(() => { label.textContent = 'Copy link'; }, 2000);
	}

	nativeBtn.addEventListener('click', async () => {
		const file = ready;
		try {
			if (file && navigator.canShare?.({ files: [file] })) {
				// The picture, with the link in the text (some apps drop a separate url next to a file).
				await navigator.share({ files: [file], title, text: `${text()} ${url()}` });
				track('share', toolShareParams('native_image', tool));
			} else {
				await navigator.share({ title, text: text(), url: url() });
				track('share', toolShareParams('native_link', tool));
			}
		} catch (e) {
			if (!aborted(e)) await copy();
		}
	});

	downloadBtn.addEventListener('click', async () => {
		if (!card) return;
		if (!png) prepare();
		let file: File;
		try {
			file = ready ?? (await png!);
		} catch {
			png = null; // a failed drawing (fonts offline) is tried again on the next tap
			return;
		}
		const href = URL.createObjectURL(file);
		const a = Object.assign(document.createElement('a'), { href, download: fileName });
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(href), 10_000);
		track('share', toolShareParams('download', tool));
	});

	copyBtn.addEventListener('click', () => { void copy(); });

	xBtn.addEventListener('click', () => {
		track('share', toolShareParams('x', tool));
		const q = `text=${encodeURIComponent(`${text()}\n`)}&url=${encodeURIComponent(url())}`;
		window.open(`https://twitter.com/intent/tweet?${q}`, '_blank', 'noopener');
	});

	return {
		show(next: SharedCard | null, { png: withPng = true } = {}) {
			card = next;
			figure.hidden = !next;
			downloadBtn.hidden = !next;
			nativeBtn.hidden = typeof navigator.share !== 'function';
			png = null;
			ready = null;
			if (!next) return;
			figure.setAttribute('aria-label', next.sentence);
			figure.innerHTML = `<div class="is-light">${next.svg('light', `${prefix}l-`)}</div><div class="is-dark">${next.svg('dark', `${prefix}d-`)}</div>`;
			if (withPng) prepare();
		},
		/** Draw the picture now, for a card shown with { png: false }. */
		prepare,
	};
}
