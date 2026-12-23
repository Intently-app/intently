/**
 * Decides, early and once, whether this device draws the live world well enough. It watches the
 * frame interval of consecutive drawn frames (median, so one hitch doesn't count), first lowers the
 * render resolution, and only as a last resort, and only within the first seconds, asks for the
 * static landscapes. A device that can hardly draw at all (no graphics acceleration) is let off sooner:
 * the page has things to press, and they must answer. After that window it never changes its mind: switching mid-journey (for
 * example while the visitor scrolls back up) is worse than a few slow frames.
 */
export type Decision = 'measuring' | 'lower' | 'static' | 'settled';

export interface BudgetOptions {
	/** Drawn frames to skip first (shader warm-up, first texture uploads), or this many ms of them. */
	warmup: number;
	warmupMs: number;
	/** Frames per verdict; fewer when they are slow, once `enough` ms of them have been seen. */
	samples: number;
	enough: number;
	/** Frames in a row above a quarter of a second that end it at once: one is a hitch, this many is the device. */
	hopeless: number;
	/** Median interval (ms) above which the resolution steps down. */
	target: number;
	/** Median interval (ms) at the lowest resolution above which the world gives up. */
	giveUp: number;
	/** Only decide within this many ms of starting. */
	window: number;
	/** How many times the resolution may step down. */
	steps: number;
}

export const DEFAULTS: BudgetOptions = { warmup: 10, warmupMs: 800, samples: 40, enough: 1600, hopeless: 5, target: 28, giveUp: 45, window: 12000, steps: 2 };

export class FrameBudget {
	private seen = 0;
	private dts: number[] = [];
	private stuck = 0;
	private warm = 0;
	private lowered = 0;
	private done = false;
	private opts: BudgetOptions;

	constructor(opts: BudgetOptions = DEFAULTS) {
		this.opts = opts;
	}

	get settled(): boolean {
		return this.done;
	}

	/**
	 * One drawn frame. `dt` is the time since the previous drawn frame; `consecutive` is false when
	 * frames were skipped in between (resting, hidden tab), which makes `dt` meaningless.
	 */
	frame(dt: number, consecutive: boolean, elapsed: number): Decision {
		if (this.done) return 'settled';
		if (elapsed > this.opts.window) {
			this.done = true;
			return 'settled';
		}
		this.seen++;
		if (!consecutive) return 'measuring';
		if (dt > 250) {
			if (++this.stuck < this.opts.hopeless) return 'measuring';
			this.done = true;
			return 'static';
		}
		this.stuck = 0;
		if (this.seen <= this.opts.warmup && this.warm < this.opts.warmupMs) {
			this.warm += dt;
			return 'measuring';
		}
		this.dts.push(dt);
		const spent = this.dts.reduce((a, b) => a + b, 0);
		if (this.dts.length < this.opts.samples && !(this.dts.length >= 8 && spent >= this.opts.enough)) return 'measuring';

		const sorted = [...this.dts].sort((a, b) => a - b);
		const median = sorted[sorted.length >> 1];
		this.dts = [];
		if (median <= this.opts.target) {
			this.done = true;
			return 'settled';
		}
		if (this.lowered < this.opts.steps) {
			this.lowered++;
			this.seen = 0;
			this.warm = 0;
			return 'lower';
		}
		this.done = true;
		return median > this.opts.giveUp ? 'static' : 'settled';
	}
}

/** Tests draw in software and want the scene whatever it costs: window.__intentlyPatience = true, set before the page runs. */
export const patient = (): boolean => !!(window as Window & { __intentlyPatience?: boolean }).__intentlyPatience;

export function pageBudget(): FrameBudget {
	return new FrameBudget(patient() ? { ...DEFAULTS, giveUp: Infinity, hopeless: Infinity } : DEFAULTS);
}
