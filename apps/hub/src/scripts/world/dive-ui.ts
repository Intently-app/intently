/**
 * The home page's flights. Two of them stay on this site: the step inside an hour, when its door is
 * chosen, and the step back out (into.ts has the hand-over). The other two are the dive into an app's
 * own site, from a link to it, and the way back. boot.ts owns the world and asks this for each frame's
 * camera (if a flight is on).
 *
 * Links stay plain <a href="https://<app>.liveintently.app"> in the HTML; only a plain click on one,
 * with the dive switched on (packages/world flags.ts) and a device that can draw it, is taken over.
 * Everything else is the browser's.
 */
import { app as appOf } from '@intently/registry';
import { browserDiveEnabled } from '@intently/world/flags';
import { diveTarget } from '@intently/world/links';
import { encodeHandoff, type ChapterId, type Tier } from '@intently/world/handoff';
import { browserOrigin } from '@intently/world/hosts';
import { detectTier } from '@intently/world/capability';
import { speculate, cancelSpeculation } from '@intently/world/speculate';
import { diveTiming, RETURN_MS } from '@intently/world/timing';
import { forgetDive, readReturn, rememberDive, type Returning } from '@intently/world/reverse';
import { CHAPTERS } from '../../data/chapters.ts';
import { SCENES } from '@intently/day/world/scenes';
import { hexToRgb } from '@intently/day/lib/color';
import { diveAt, focusOf, returnAt, type DivePlan } from './dive.ts';
import type { DiveDraw } from '@intently/day/live/renderer';
import type { Frame } from '@intently/day/live/timeline';
import { easeInOut, poseInto } from '@intently/day/live/pose';
import { arrivalColor } from '@intently/world/arrival-color';
import { INTO_MS, leaveFrame, OUT_MS, snapshot } from './into.ts';

const sceneIndex = (ch: ChapterId) => SCENES.findIndex((s) => s.id === ch);

/** Tests slow the flights down (window.__intentlyDiveSlowmo = 6) to watch them in a software-rendered browser. */
const slowmo = () => Math.max(1, (window as Window & { __intentlyDiveSlowmo?: number }).__intentlyDiveSlowmo ?? 1);
const clock = () => performance.now() / slowmo();
const chapterOfApp = (id: string): ChapterId | undefined => CHAPTERS.find((c) => c.apps.some((a) => a.id === id))?.id;

/** The step inside (or back out of) an hour: a flight that never leaves the site. */
interface Step {
	dir: 'in' | 'out';
	ch: ChapterId;
	/** 0 until its first frame is drawn: a page still warming up doesn't eat into the flight. */
	t0: number;
	/** The day position the visitor was at: the flight brings the hour to the middle as it goes in. */
	fromU: number;
	url: string;
	link?: HTMLAnchorElement;
	/** The last frame of the way in is on the canvas: it can be handed over. */
	arrived: boolean;
	left: boolean;
}

interface Flight {
	kind: 'dive' | 'return';
	app: string;
	ch: ChapterId;
	tier: Tier;
	t0: number;
	/** The hour the flight happens at, when it isn't where the visitor has scrolled to. */
	u: number | null;
	plan: DivePlan | null;
	url?: string;
	link?: HTMLAnchorElement;
	focus?: string;
	navigated?: boolean;
}

export interface DiveHooks {
	/** The day position the visitor is at. */
	u(): number;
	/** Hand the page over to the flight (stop scrolling, fade the words) or give it back. */
	begin(): void;
	end(): void;
	/** Put the page back where it was (a return). */
	restore(y: number): void;
	/** Scroll position (page y) of a chapter's scene centre. */
	sceneY(ch: ChapterId): number | null;
	/** Whether the hub's frames have been slow (budget.ts lowered or gave up). */
	slow(): boolean;
}

export class DiveDirector {
	private flight: Flight | null = null;
	private step: Step | null = null;
	private live: HTMLElement;
	private dwell = 0;
	/** The world has stopped: every link is the browser's from here on. */
	private off = false;

	constructor(private hooks: DiveHooks) {
		this.live = document.createElement('p');
		this.live.className = 'visually-hidden';
		this.live.setAttribute('aria-live', 'polite');
		document.body.append(this.live);
	}

	get active(): boolean {
		return !!this.flight || !!this.step;
	}

	/** The hour to draw, when the flight isn't at the scroll position. */
	get u(): number | null {
		const s = this.step;
		if (s) return s.fromU + (sceneIndex(s.ch) - s.fromU) * easeInOut(this.inside(s));
		return this.flight?.u ?? null;
	}

	/** How far inside the hour a step has got: 0 outside, 1 in. */
	private inside(s: Step): number {
		if (!s.t0) return s.dir === 'in' ? 0 : 1;
		const t = Math.min(1, Math.max(0, (clock() - s.t0) / (s.dir === 'in' ? INTO_MS : OUT_MS)));
		return s.dir === 'in' ? t : 1 - t;
	}

	attach(): void {
		document.addEventListener('click', (e) => this.onStep(e));
		for (const ev of ['pointerover', 'focusin'] as const) document.addEventListener(ev, (e) => this.warm(e), { passive: true });
		addEventListener('keydown', (e) => this.onKey(e), { capture: true });
		addEventListener('pointerdown', () => this.skip(), { capture: true, passive: true });
		addEventListener('wheel', () => this.skip(), { capture: true, passive: true });
		// Back from the hour through the bfcache: this page still shows the inside of it. Step back out.
		addEventListener('pageshow', (e) => {
			if (e.persisted && this.step) this.step = { ...this.step, dir: 'out', t0: clock(), arrived: false, left: false };
		});
		if (!browserDiveEnabled()) return;
		document.addEventListener('click', (e) => this.onClick(e));
		// Start loading the app's page while the visitor is about to choose it.
		const intent = (e: Event) => {
			const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
			if (!a) return;
			clearTimeout(this.dwell);
			this.dwell = window.setTimeout(() => this.prepare(a), e.type === 'pointerover' ? 80 : 0);
		};
		document.addEventListener('pointerover', intent, { passive: true });
		document.addEventListener('focusin', intent);
		document.addEventListener('touchstart', intent, { passive: true });
		// Coming back through the bfcache: this page still holds the app's colour.
		addEventListener('pageshow', (e) => {
			if (!e.persisted) return;
			const r = readReturn(history.state, 'back_forward', true, '');
			if (r) this.back(r);
		});
	}

	/** A door into an hour: fly in, then open the hour's page on this flight's last frame. */
	private onStep(e: MouseEvent): void {
		const a = (e.target as Element | null)?.closest?.('a[data-step-inside]') as HTMLAnchorElement | null;
		if (!a || this.active || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const tier = this.tier();
		if (!tier || tier === 'bridge') return;
		e.preventDefault();
		const ch = a.dataset.stepInside as ChapterId;
		this.step = { dir: 'in', ch, t0: clock(), fromU: this.hooks.u(), url: a.href, link: a, arrived: false, left: false };
		document.documentElement.classList.add('stepping');
		this.hooks.begin();
	}

	/** The hour's page is fetched while the visitor is still reaching for its door. */
	private warm(e: Event): void {
		const a = (e.target as Element | null)?.closest?.('a[data-step-inside]') as HTMLAnchorElement | null;
		if (!a || a.dataset.warm !== undefined) return;
		a.dataset.warm = '';
		const l = document.createElement('link');
		l.rel = 'prefetch';
		l.href = a.href;
		document.head.append(l);
	}

	/** After each frame is drawn, while its pixels can still be read: the step's last one goes along. */
	drawn(canvas: HTMLCanvasElement, time: number): void {
		const s = this.step;
		if (!s || s.dir !== 'in' || !s.arrived || s.left) return;
		s.left = true;
		leaveFrame({ ch: s.ch, time, frame: snapshot(canvas), at: Date.now() });
		history.replaceState({ ...(history.state ?? {}), step: { ch: s.ch, y: scrollY } }, '');
		location.assign(s.url);
		// If the page never comes (offline), step back out.
		setTimeout(() => {
			if (this.step === s && document.visibilityState === 'visible') this.step = { ...s, dir: 'out', t0: clock(), arrived: false, left: false };
		}, 6000);
	}

	/** Loaded again by Back from an hour: its frame is still on screen (Base.astro), so step back out of it. */
	stepOut(): boolean {
		const { step, ...rest } = (history.state ?? {}) as { step?: { ch: ChapterId; y: number } };
		if (!step) return false;
		history.replaceState(rest, '');
		if (!document.documentElement.classList.contains('returning') || !this.tier()) return false;
		this.hooks.restore(step.y);
		const link = document.querySelector<HTMLAnchorElement>(`a[data-step-inside="${step.ch}"]`) ?? undefined;
		this.step = { dir: 'out', ch: step.ch, t0: 0, fromU: this.hooks.u(), url: '', link, arrived: false, left: false };
		document.documentElement.classList.add('stepping');
		this.hooks.begin();
		return true;
	}

	private drawStep(s: Step, frame: Frame): DiveDraw | null {
		s.t0 ||= clock();
		const k = this.inside(s);
		if (s.dir === 'in' && k >= 1) s.arrived = true;
		if (s.dir === 'out' && k <= 0) {
			this.step = null;
			if (history.state?.step) {
				const { step: _, ...rest } = history.state;
				history.replaceState(rest, '');
			}
			document.documentElement.classList.remove('stepping');
			this.hooks.end();
			s.link?.focus({ preventScroll: true });
			return null;
		}
		return { eye: poseInto(frame, s.ch, k), fill: 0, color: [0, 0, 0], focus: [0, 0] };
	}

	/** The world has stopped for good (too slow, or the context was lost). A trip under way ends the plain way. */
	abandon(): void {
		this.off = true;
		const s = this.step;
		const f = this.flight;
		const url = s?.dir === 'in' && !s.left ? s.url : f?.kind === 'dive' && !f.navigated ? f.url : undefined;
		this.step = this.flight = null;
		document.documentElement.classList.remove('stepping');
		this.done();
		if (url) location.assign(url);
	}

	/** The tier for a dive now, or null when the browser should simply navigate. */
	private tier(): Tier | null {
		if (this.off) return null;
		const t = detectTier(this.hooks.slow());
		return t === 'instant' ? null : t;
	}

	private urlFor(appId: string, ch: ChapterId, tier: Tier): string {
		return `${browserOrigin(appId)}/${encodeHandoff({ app: appId, ch, tier })}`;
	}

	private prepare(a: HTMLAnchorElement): void {
		const fake = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
		const appId = diveTarget(fake, a);
		const tier = appId && this.tier();
		const ch = appId && chapterOfApp(appId);
		if (!appId || !tier || !ch || tier === 'bridge') return;
		speculate(this.urlFor(appId, ch, tier));
	}

	private onClick(e: MouseEvent): void {
		const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
		if (!a || this.active) return;
		const appId = diveTarget(e, a);
		const tier = appId && this.tier();
		const ch = appId && chapterOfApp(appId);
		if (!appId || !tier || !ch) return;
		e.preventDefault();
		const idx = sceneIndex(ch);
		const here = Math.abs(this.hooks.u() - idx) < 0.45;
		this.flight = {
			kind: 'dive', app: appId, ch, tier, t0: clock(), u: here ? null : idx, plan: null,
			url: this.urlFor(appId, ch, tier), link: a, focus: `footer a[href^="https://${appOf(appId).host}"]`,
		};
		this.live.textContent = `Opening ${appOf(appId).name}…`;
		this.hooks.begin();
	}

	private onKey(e: KeyboardEvent): void {
		const s = this.step;
		if (s && !s.left) {
			if (e.key !== 'Escape') return this.skip();
			// Changed your mind: back out from wherever the step has got to.
			e.preventDefault();
			if (s.dir === 'in') this.step = { ...s, dir: 'out', t0: clock() - OUT_MS * (1 - this.inside(s)) };
			return;
		}
		const f = this.flight;
		if (!f) return;
		if (e.key === 'Escape' && f.kind === 'dive' && !f.navigated) {
			e.preventDefault();
			this.cancel();
		} else this.skip();
	}

	/** Any input during a flight: go straight to its end. */
	private skip(): void {
		if (this.step) this.step.t0 = Math.min(this.step.t0, clock() - (this.step.dir === 'in' ? INTO_MS : OUT_MS));
		const f = this.flight;
		if (!f) return;
		const d = diveTiming(f.tier);
		f.t0 = Math.min(f.t0, clock() - (f.kind === 'dive' ? d.navAt : RETURN_MS));
	}

	/** Esc before the hand-over: fly back out from wherever the dive has got to. */
	private cancel(): void {
		const f = this.flight!;
		const d = diveTiming(f.tier);
		const td = Math.min(clock() - f.t0, d.navAt);
		// returnAt(t) shows the dive at navAt·(1 − ease(t)); start where we are.
		const t = RETURN_MS * (1 - Math.cbrt(td / d.navAt));
		this.flight = { ...f, kind: 'return', t0: clock() - t };
		cancelSpeculation();
		this.live.textContent = '';
	}

	/** A return from an app: put the page back, then fly out of its colour. */
	back(r: Returning): void {
		const tier = this.tier();
		const y = r.at?.y ?? this.hooks.sceneY(r.ch);
		if (y !== null && y !== undefined) this.hooks.restore(y);
		history.replaceState(forgetDive(history.state), '', location.pathname + location.search);
		if (!tier) {
			this.done();
			return;
		}
		this.flight = { kind: 'return', app: r.app, ch: r.ch, tier, t0: clock(), u: null, plan: null, focus: r.at?.focus };
		this.hooks.begin();
	}

	/** On a fresh load: is this a return from an app? */
	returning(): Returning | null {
		const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
		return readReturn(history.state, nav?.type ?? 'navigate', false, location.hash);
	}

	/** The dive to draw in this frame, if a flight is on. */
	draw(frame: Frame, now: number): DiveDraw | null {
		if (this.step) return this.drawStep(this.step, frame);
		const f = this.flight;
		if (!f) return null;
		f.plan ??= { tier: f.tier, focus: focusOf(frame, f.ch), color: hexToRgb(arrivalColor(appOf(f.app))), visW: frame.visW };
		const t = now / slowmo() - f.t0;
		if (f.kind === 'return') {
			if (t >= RETURN_MS) {
				const focus = f.focus;
				this.flight = null;
				this.done(focus);
				return null;
			}
			return returnAt(f.plan, t);
		}
		const d = diveTiming(f.tier);
		if (t >= d.navAt && !f.navigated) this.navigate(f);
		return diveAt(f.plan, Math.min(t, d.hubMs));
	}

	private navigate(f: Flight): void {
		f.navigated = true;
		history.replaceState(rememberDive(history.state, { app: f.app, ch: f.ch, y: scrollY, u: f.u ?? this.hooks.u(), focus: f.focus }), '');
		location.assign(f.url!);
		// If the app's page never comes (offline, blocked), give the hub back.
		setTimeout(() => {
			if (this.flight === f && document.visibilityState === 'visible') this.cancel();
		}, 6000);
	}

	private done(focus?: string): void {
		this.live.textContent = '';
		document.documentElement.classList.remove('returning');
		this.hooks.end();
		if (focus) document.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
	}
}

/** For tests and tuning: the dive into `app` from chapter `ch`, t ms in, without going anywhere. */
export function previewDive(frame: Frame, p: { app: string; ch: ChapterId; t: number; tier?: Tier; back?: boolean }): DiveDraw {
	const plan: DivePlan = { tier: p.tier ?? 'full', focus: focusOf(frame, p.ch), color: hexToRgb(arrivalColor(appOf(p.app))), visW: frame.visW };
	return p.back ? returnAt(plan, p.t) : diveAt(plan, p.t);
}
