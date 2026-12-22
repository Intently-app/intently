/**
 * The colour a flight ends on, and the app's site opens in. For the apps whose site begins inside its
 * own hour of the day (Loop, PaceShift, TwoHearts, Mirror: packages/ui HourLanding) it is that hour's
 * sky, so flying in never leaves the light you were in. Sites with a look of their own keep the app's
 * colour. packages/day/src/arrival-color.test.ts holds these to the skies.
 */
import type { App } from '@intently/registry';

export const HOUR_SKY: Readonly<Record<string, string>> = {
	loop: '#4E4E86',
	paceshift: '#84C2EC',
	twohearts: '#6E4C78',
	mirror: '#252C63',
};

export const arrivalColor = (app: Pick<App, 'id' | 'color'>): string => HOUR_SKY[app.id] ?? app.color;
