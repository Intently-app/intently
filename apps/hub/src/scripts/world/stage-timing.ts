/** The stage's timing (stage.ts), pure so it can be tested. */
const TURN_FROM = 0.16;
const TURN_TO = 0.74;

export const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
export const smooth = (a: number, b: number, x: number) => {
	const t = clamp01((x - a) / (b - a));
	return t * t * (3 - 2 * t);
};

/** How far the scene has turned from the act into the app at scroll progress p. */
export const turnAt = (p: number) => clamp01((p - TURN_FROM) / (TURN_TO - TURN_FROM));

/** What shows at turn q: the act leaves first, the app's thing arrives, then its words. */
export const beats = (q: number) => ({
	act: 1 - smooth(0, 0.34, q),
	thing: smooth(0.12, 0.9, q),
	words: smooth(0.52, 0.96, q),
});
