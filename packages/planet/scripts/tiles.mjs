/**
 * The small pictures of the seven places (src/tiles, shown by Tile.astro), cut out of the hour pages'
 * own still pictures. Run it after apps/hub/scripts/stills.mjs:
 *
 *   node packages/planet/scripts/tiles.mjs
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const from = path.join(import.meta.dirname, '../../../apps/hub/src/stills');
const to = path.join(import.meta.dirname, '../src/tiles');
const HOURS = ['time', 'attention', 'health', 'wealth', 'relationships', 'self', 'faith'];
/** The creature and its big thing, in the 1920 × 1080 picture of the act. */
const CUT = { left: 850, top: 150, width: 1070, height: 764 };

await mkdir(to, { recursive: true });
await Promise.all(HOURS.flatMap((hour) => {
	const cut = sharp(path.join(from, `${hour}-act-wide.webp`)).extract(CUT).resize(560, 400);
	return [
		cut.clone().avif({ quality: 50, effort: 6 }).toFile(path.join(to, `${hour}.avif`)),
		cut.clone().webp({ quality: 70, effort: 6 }).toFile(path.join(to, `${hour}.webp`)),
	];
}));
