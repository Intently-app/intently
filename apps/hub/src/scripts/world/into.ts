/**
 * Stepping from the home page into an hour. Both pages are ours (one origin), so the last frame of the
 * home page's flight can travel with the visitor: it is kept for a moment in sessionStorage, and the
 * hour's page paints it before anything else (layouts/Base.astro, inline). The live scene there starts
 * from the same camera and the same clock (`act` in @intently/planet/shots), then takes over from the picture.
 *
 * Going back works the same way round: the home page's history entry remembers the hour (history.state
 * .step), its first paint is that same frame, and the camera steps back out of it.
 */
import type { ChapterId } from '@intently/world/handoff';

export const INTO_KEY = 'intently:into';
/** The step inside (ms), and the step back out. */
export const INTO_MS = 760;
export const OUT_MS = 620;

export interface Into {
	ch: ChapterId;
	/** The scene's clock when the frame was taken, so clouds don't jump. */
	time: number;
	/** The frame itself (a small JPEG data URL). */
	frame: string;
	/** When it was taken: an old one is ignored. */
	at: number;
	/** The way in has shown it; it is kept for the way back. */
	used?: boolean;
}

/** The canvas as a small JPEG. Call it straight after drawing, in the same task: the buffer isn't kept. */
export function snapshot(canvas: HTMLCanvasElement, max = 1280): string {
	const k = Math.min(1, max / Math.max(canvas.width, canvas.height));
	const small = document.createElement('canvas');
	small.width = Math.max(1, Math.round(canvas.width * k));
	small.height = Math.max(1, Math.round(canvas.height * k));
	small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
	return small.toDataURL('image/jpeg', 0.8);
}

export function leaveFrame(into: Into): void {
	try {
		sessionStorage.setItem(INTO_KEY, JSON.stringify(into));
	} catch {
		/* full or blocked: the page simply opens on its still landscape */
	}
}

/** Whether a step inside is on its way out of this page: the page's own view transition stays out of it. */
export const steppingInside = () => document.documentElement.classList.contains('stepping');

declare global {
	interface Window {
		/** The hour this page was stepped into, set by the inline script in Base.astro. */
		__intentlyInto?: { ch: string; time: number };
	}
}
