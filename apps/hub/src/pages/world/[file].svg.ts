/** The day's landscapes as static files (@intently/day/world/files), for the home page and the hours. */
import type { APIRoute } from 'astro';
import { sceneFile, scenePaths } from '@intently/day/world/files';

export const prerender = true;
export const getStaticPaths = () => scenePaths();
export const GET: APIRoute = ({ props }) => sceneFile(props);
