/** Simple forms and materials the places are built from. */
import * as THREE from 'three';
import { C } from './color.ts';

export type Mat = THREE.MeshPhysicalMaterial;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mat = (color: THREE.ColorRepresentation, o: THREE.MeshPhysicalMaterialParameters = {}): Mat => new THREE.MeshPhysicalMaterial({ color, roughness: 0.8, ...o });
/** Something that shines by itself; above 1 it blooms. */
export const glow = (color: THREE.ColorRepresentation, strength = 1) => new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(strength) });
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, cast = true) => {
	const o = new THREE.Mesh(g, m);
	o.position.set(x, y, z);
	o.castShadow = cast;
	o.receiveShadow = true;
	return o;
};
export const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = h / 2, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const post = (top: number, foot: number, h: number, m: THREE.Material, y = h / 2, sides = 24) => mesh(new THREE.CylinderGeometry(top, foot, h, sides), m, 0, y, 0);
export const ball = (r: number, n = 24) => new THREE.SphereGeometry(r, n, Math.max(6, (n * 0.7) | 0));
/** A form turned on a wheel, smooth through the given [radius, height] points. */
export const turned = (pts: [number, number][], around = 48, along = 36) => {
	const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
	return new THREE.LatheGeometry(
		c.getPoints(along).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)),
		around,
	);
};
export const group = (...children: THREE.Object3D[]) => {
	const g = new THREE.Group();
	if (children.length) g.add(...children);
	return g;
};
export const roundRect = (w: number, h: number, r: number, p: THREE.Shape | THREE.Path = new THREE.Shape()) => {
	const [x, y] = [-w / 2, -h / 2];
	p.moveTo(x + r, y);
	p.lineTo(x + w - r, y);
	p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
	p.lineTo(x + w, y + h - r);
	p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
	p.lineTo(x + r, y + h);
	p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
	p.lineTo(x, y + r);
	p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
	return p as THREE.Shape;
};
/** Extruded, with softened edges, its middle at z = 0. */
export const slab = (shape: THREE.Shape, depth: number, bevel: number, curve = 12) => {
	const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: curve });
	g.translate(0, 0, -(depth - bevel * 2) / 2);
	return g;
};

let spot: THREE.CanvasTexture | undefined;
/** A soft round spot of light. */
export const softDot = () => {
	if (spot) return spot;
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d')!;
	const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	// Falls off like light does, and all the way to nothing before the edge.
	for (let k = 0; k <= 12; k++) r.addColorStop(k / 12, `rgba(255,255,255,${(Math.exp(-4.2 * (k / 12) ** 2) * (1 - (k / 12) ** 2) ** 2).toFixed(4)})`);
	g.fillStyle = r;
	g.fillRect(0, 0, 128, 128);
	return (spot = new THREE.CanvasTexture(c));
};
export const halo = (color: THREE.ColorRepresentation, size: number, opacity: number) => {
	const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
	o.scale.setScalar(size);
	return o;
};
