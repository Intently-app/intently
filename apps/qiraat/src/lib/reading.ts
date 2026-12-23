import tokens from '../data/tokens.json';

/** The top of the sky: the colour of the browser's own bar. */
const SKY = tokens['sky-top'];

/** The visitor's text size and theme: kept in localStorage, applied to <html>. */
export interface Reading {
	size: string;
	theme: string;
}

const KEYS = { size: 'qiraat-size', theme: 'qiraat-theme' } as const;
const DEFAULTS: Reading = { size: '1', theme: 'auto' };

// What was chosen on this page, for when storage is blocked (private modes).
let chosen: Partial<Reading> = {};

function stored(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

/** The choices the Aa panel offers; anything else in storage counts as not chosen. */
export const SIZES = ['0.88', '1', '1.2', '1.45'];
export const THEMES = ['auto', 'night', 'dawn'];
const known = (list: string[], v: string | null): string | undefined => (v !== null && list.includes(v) ? v : undefined);

export const readReading = (): Reading => ({
	size: known(SIZES, stored(KEYS.size)) ?? chosen.size ?? DEFAULTS.size,
	theme: known(THEMES, stored(KEYS.theme)) ?? chosen.theme ?? DEFAULTS.theme,
});

export function applyReading(change: Partial<Reading>): void {
	chosen = { ...chosen, ...change };
	for (const k of ['size', 'theme'] as const) {
		const v = change[k];
		if (v === undefined) continue;
		try {
			localStorage.setItem(KEYS[k], v);
		} catch {
			/* storage blocked: it lasts for this page */
		}
	}
	const now = readReading();
	const root = document.documentElement;
	const dawn = now.theme === 'dawn' || (now.theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
	root.dataset.theme = dawn ? 'dawn' : 'night';
	root.style.setProperty('--read', now.size);
	document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dawn ? SKY.dawn : SKY.night);
	window.dispatchEvent(new Event('reading-change'));
}

/** Runs in <head> before the first paint, so there is no flash. Also notes the phone's own store,
 * and that scripts run: [data-needs-js] controls stay hidden without them (styles/qiraat.css). */
export const HEAD_SCRIPT = `(function(){var r=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){return null}},t=g('${KEYS.theme}'),s=g('${KEYS.size}'),u=navigator.userAgent,d=t==='dawn'||(t!=='night'&&matchMedia('(prefers-color-scheme: light)').matches);r.dataset.js='';r.dataset.theme=d?'dawn':'night';if(${JSON.stringify(SIZES)}.indexOf(s)>=0)r.style.setProperty('--read',s);var m=document.querySelector('meta[name="theme-color"]');if(m&&d)m.content='${SKY.dawn}';if(/iPhone|iPad|iPod/.test(u)||(/Mac/.test(u)&&navigator.maxTouchPoints>1))r.dataset.os='ios';else if(/Android/.test(u))r.dataset.os='android'})()`;
