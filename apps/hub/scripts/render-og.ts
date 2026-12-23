/**
 * Share images (Open Graph / Twitter): public/og/<scene>.jpg, 1200×630, one per scene of the day, cut
 * from the same still pictures the pages open on (src/stills). No text is drawn; the card shows the
 * title. Runs before every build (`prebuild`); the output is not committed.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SCENES } from '@intently/day/world/scenes';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'public/og');

await mkdir(outDir, { recursive: true });
for (const { id } of SCENES) {
	// The day ends as it began: the logo at night.
	const still = path.join(root, `src/stills/${id === 'finale' ? 'prologue' : id}-wide.webp`);
	await sharp(still)
		.resize(OG_WIDTH, OG_HEIGHT, { fit: 'cover', position: 'centre' })
		.jpeg({ quality: 82, mozjpeg: true })
		.toFile(path.join(outDir, `${id}.jpg`));
	console.log(`og/${id}.jpg`);
}
