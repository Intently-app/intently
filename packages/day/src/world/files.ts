/**
 * The day's landscapes as static SVG files, /world/<scene>-<wide|tall>.svg: every scene on the hub, one
 * hour on that hour's app site. A <picture> picks the variant, so a phone downloads only its own.
 */
import logo from '../brand/intently-logo.svg?raw';
import { SCENES, VARIANTS, type Scene, type SceneId, type Variant } from './scenes.ts';
import { renderScene } from './render-svg.ts';

const markInner = logo.replace(/^[\s\S]*?<\/title>/, '').replace(/<\/svg>\s*$/, '').replace(/id="/g, 'id="m-');

export const scenePaths = (only?: SceneId) =>
	SCENES.filter((s) => !only || s.id === only).flatMap((scene) =>
		(Object.keys(VARIANTS) as Variant[]).map((variant) => ({ params: { file: `${scene.id}-${variant}` }, props: { scene, variant } })));

export const sceneFile = (props: Record<string, unknown>): Response => {
	const { scene, variant } = props as { scene: Scene; variant: Variant };
	return new Response(renderScene(scene, variant, markInner), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
};
