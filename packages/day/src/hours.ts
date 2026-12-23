/**
 * The seven hours of the Intently day, as every site needs them: when, under which sky, and which app
 * looks after that part of life. The words of each hour are the hub's (apps/hub/src/data/chapters.ts).
 */
import type { ChapterId } from '@intently/world/handoff';
import type { SkyKey } from './sky.ts';

export interface HourFacts {
	id: ChapterId;
	/** The part of life. */
	name: string;
	/** The hour's page on liveintently.app. */
	path: string;
	sky: SkyKey;
	clock: string;
	/** Its light, for marks on any ground. */
	light: string;
	/** The app that lives here (packages/registry). */
	app: string;
}

export const HOURS: readonly HourFacts[] = [
	{ id: 'time', name: 'Time', path: '/time/', sky: 'dawn', clock: '5:50 am', light: '#FFB077', app: 'loop' },
	{ id: 'attention', name: 'Attention', path: '/attention/', sky: 'morning', clock: '7:10 am', light: '#7FC8FF', app: 'respite' },
	{ id: 'health', name: 'Health', path: '/health/', sky: 'noon', clock: '12:40 pm', light: '#FFE58A', app: 'paceshift' },
	{ id: 'wealth', name: 'Wealth', path: '/wealth/', sky: 'afternoon', clock: '3:30 pm', light: '#FFCB6B', app: 'hisab' },
	{ id: 'relationships', name: 'Relationships', path: '/relationships/', sky: 'dusk', clock: '6:40 pm', light: '#FF8E8E', app: 'twohearts' },
	{ id: 'self', name: 'Self', path: '/self/', sky: 'bluehour', clock: '8:15 pm', light: '#C9B8FF', app: 'mirror' },
	{ id: 'faith', name: 'Faith', path: '/faith/', sky: 'lantern', clock: '10:30 pm', light: '#F2B84B', app: 'qiraat' },
];

export function hour(id: ChapterId): HourFacts {
	return HOURS.find((h) => h.id === id)!;
}

/** The hour an app lives in. */
export function hourOf(appId: string): HourFacts {
	const found = HOURS.find((h) => h.app === appId);
	if (!found) throw new Error(`No hour for app: ${appId}`);
	return found;
}
