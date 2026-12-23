/**
 * Where the eye stands inside an hour. The home page sees each hour from the path (the eye at rest);
 * stepping inside moves it forward into the same landscape (depth.ts), until the figure is a person
 * standing near you rather than one far off on a hill. The same pose is the last frame of the home
 * page's flight and the first frame of the hour's own page, so the two can't disagree.
 *
 *   progress 0   the act: the figure, close, on the side the words leave free
 *   progress 1   the app: closer still, the figure standing beside the thing it has brought you
 */
import type { ChapterId } from '@intently/world/handoff';
import { clampEye, EYE_Y, type Eye } from './depth.ts';
import type { Frame } from './timeline.ts';

/** A tall phone screen: words above, land below. */
export const isTall = (visW: number) => visW < 780;

export interface Aim {
	/** How far in: 0 at rest, towards 1. */
	zeta: number;
	/** Where on screen the figure's feet should come to stand: x as a fraction of the visible width from the middle, y in units. */
	x: number;
	y: number;
}

/**
 * The side of the screen the figure stands on (the words take the other): the right, except in the
 * morning, whose notifications crowd the left.
 */
export const figureSide = (id: ChapterId): 1 | -1 => (id === 'attention' ? -1 : 1);

/** Where the figure stands at the act and at the app; some hours have more than the figure to show. */
const AIMS: Partial<Record<ChapterId, { wide?: [Partial<Aim>, Partial<Aim>]; tall?: [Partial<Aim>, Partial<Aim>] }>> = {
	// On a phone the buttons are on the left: the figure crosses over to the right as the app comes up.
	attention: { tall: [{}, { zeta: 0.54, x: 0.32, y: 985 }] },
	// The pond is the picture: it lies to the figure's right, just below its feet.
	wealth: { wide: [{ zeta: 0.34, x: 0.09, y: 806 }, { zeta: 0.5, x: 0.03, y: 850 }], tall: [{ zeta: 0.3, x: 0.04, y: 850 }, {}] },
	// Two figures, and a path of lights from them to the sun on the right.
	relationships: { wide: [{ zeta: 0.47, x: 0.05 }, {}], tall: [{ zeta: 0.38, x: -0.02, y: 925 }, { zeta: 0.57, x: 0.3, y: 985 }] },
	// The reflection needs water under it.
	self: { wide: [{ y: 830 }, { y: 860 }], tall: [{ y: 850 }, {}] },
};

export function aims(id: ChapterId, visW: number): [Aim, Aim] {
	const side = figureSide(id);
	const tall = isTall(visW);
	const own = AIMS[id]?.[tall ? 'tall' : 'wide'];
	const base: [Aim, Aim] = tall
		? [{ zeta: 0.4, x: 0.2 * side, y: 905 }, { zeta: 0.52, x: 0.3 * side, y: 965 }]
		: [{ zeta: 0.42, x: 0.22 * side, y: 880 }, { zeta: 0.58, x: 0.045 * side, y: 940 }];
	return [{ ...base[0], ...own?.[0] }, { ...base[1], ...own?.[1] }];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The eye that brings the foreground point (fx, fy) to screen (x, y), units, at travel zeta. */
export function eyeTo(fx: number, fy: number, zeta: number, x: number, y: number, visW: number): Eye {
	const k = 1 - zeta;
	return clampEye({ zeta, cx: fx - x * k, cy: fy - EYE_Y - (y - EYE_Y) * k }, visW);
}

/** The figure's feet in this frame. */
export function feet(frame: Frame): [number, number] {
	const w = frame.sprites.find((s) => s.kind === 'walker' && !s.flipY);
	return w ? [w.x, w.y] : [0, 870];
}

/** The eye inside hour `id`, `progress` of the way from the act to the app. */
export function poseInside(frame: Frame, id: ChapterId, progress: number): Eye {
	const [a, b] = aims(id, frame.visW);
	const [fx, fy] = feet(frame);
	const p = Math.min(Math.max(progress, 0), 1);
	return eyeTo(fx, fy, lerp(a.zeta, b.zeta, p), lerp(a.x, b.x, p) * frame.visW, lerp(a.y, b.y, p), frame.visW);
}

/** The home page's flight: `t` 0 the hour as seen from the path, 1 inside it. */
export function poseInto(frame: Frame, id: ChapterId, t: number): Eye {
	const e = poseInside(frame, id, 0);
	const k = easeInOut(Math.min(Math.max(t, 0), 1));
	// The zoom grows evenly to the eye (in ln of the scale), and the turn keeps up with it.
	const zeta = 1 - Math.exp(Math.log(1 - e.zeta) * k);
	const share = e.zeta > 0 ? zeta / e.zeta : 0;
	return clampEye({ zeta, cx: e.cx * share, cy: e.cy * share }, frame.visW);
}
