/**
 * From the scroll to the planet, pure so it can be tested. The page has nine scenes: the opening, the
 * seven hours, and the end of the day. `u` is where the visitor is among them (0 … 8).
 *
 * The opening comes down from the logo to the night camp, then walks on to dawn. At each hour the
 * planet holds still for as long as its words are up; between two hours it turns, and there is only
 * open land. After the last lantern it is night again, and the view pulls back to the logo.
 */
export interface Where {
	/** The hour on top of the planet, 0 … 8. */
	hour: number;
	/** 0 on the path … 1 where the planet is the logo's dot. */
	out: number;
}

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
	return t * t * (3 - 2 * t);
};

export const LAST = 8;
/** How much of the way between two hours is spent standing still, at each end. */
export const HOLD = 0.27;

export function whereAt(u: number): Where {
	if (u <= 0) return { hour: 0, out: 1 };
	if (u >= LAST) return { hour: LAST, out: 1 };
	// The words of the opening have gone before the logo grows past them.
	if (u < 1) return { hour: smooth(0.56, 1 - HOLD * 0.6, u), out: 1 - smooth(0.07, 0.6, u) };
	const i = Math.floor(u);
	const f = u - i;
	if (i === LAST - 1) return { hour: i + smooth(HOLD, 0.55, f), out: smooth(0.42, 0.95, f) };
	return { hour: i + smooth(HOLD, 1 - HOLD, f), out: 0 };
}

/** The hour to fetch next: the one the visitor is heading for. Never more than one ahead. */
export function nextHour(where: Where, heading: number): number | null {
	if (where.out > 0.9 && where.hour < 0.5) return 1;
	const n = Math.round(where.hour) + (heading < 0 ? -1 : 1);
	return n < 0 || n > LAST ? null : n;
}
