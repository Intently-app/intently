/** This hour's landscape as a static file: the first paint, and all there is where the live scene can't run. */
import type { APIRoute } from 'astro';
import { sceneFile, scenePaths } from '@intently/day/world/files';
import { hourOf } from '@intently/day/hours';

export const getStaticPaths = () => scenePaths(hourOf('paceshift').id);
export const GET: APIRoute = ({ props }) => sceneFile(props);
