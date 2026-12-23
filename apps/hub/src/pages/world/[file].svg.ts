/** The day's drawn landscapes as static files (@intently/day/world/files). The pages show the planet now; these addresses stay. */
import type { APIRoute } from 'astro';
import { sceneFile, scenePaths } from '@intently/day/world/files';

export const prerender = true;
export const getStaticPaths = () => scenePaths();
export const GET: APIRoute = ({ props }) => sceneFile(props);
