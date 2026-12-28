/** The day's scenes in order, and the sky each happens under: the logo at night, seven hours, and night again. */
import type { ChapterId } from '@intently/world/handoff';
import type { SkyKey } from './sky.ts';

export type SceneId = 'prologue' | ChapterId | 'finale';

export interface Scene {
	id: SceneId;
	sky: SkyKey;
}

export const SCENES: readonly Scene[] = [
	{ id: 'prologue', sky: 'night' },
	{ id: 'time', sky: 'dawn' },
	{ id: 'attention', sky: 'morning' },
	{ id: 'health', sky: 'noon' },
	{ id: 'wealth', sky: 'afternoon' },
	{ id: 'relationships', sky: 'dusk' },
	{ id: 'self', sky: 'bluehour' },
	{ id: 'faith', sky: 'lantern' },
	{ id: 'finale', sky: 'night' },
];

export function scene(id: SceneId): Scene {
	const found = SCENES.find((s) => s.id === id);
	if (!found) throw new Error(`Unknown scene: ${id}`);
	return found;
}
