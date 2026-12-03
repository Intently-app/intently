/**
 * The app's arches (qiraat: shared/.../designsystem/arches/VoiceArches.kt, ArchGeometry), so the
 * site draws the same shape the app does. Units: the outer arch's half width is 1; the foot of the
 * arches is the origin, y points up.
 *
 * Each arch is a pointed (two-centred) arch: straight legs up to the spring line, then two circular
 * arcs of [radius] that meet at the apex.
 */
export interface Arch {
	halfWidth: number;
	radius: number;
	spring: number;
}

export const STANDING: Arch[] = [
	{ halfWidth: 0.33, radius: 0.47, spring: 0.55 },
	{ halfWidth: 0.67, radius: 0.94, spring: 0.63 },
	{ halfWidth: 1.0, radius: 1.41, spring: 0.71 },
];

/** Where the two arcs meet, as an angle on the left arc's circle (radians, y down as in the app). */
export const apexAngle = (a: Arch): number => -Math.acos(-(a.radius - a.halfWidth) / a.radius);

/** How high the apex stands above the spring line. */
export const apexRise = (a: Arch): number => a.radius * Math.sin(-apexAngle(a));

/** Total height from foot to apex. */
export const archHeight = (a: Arch): number => a.spring + apexRise(a);

/**
 * A point [along] (0..1) the arch: 0 is the left foot, 0.5 the apex, 1 the right foot. Same
 * parametrisation as the app's pointOnArch, so motes travel at the same pace.
 */
export function pointOnArch(a: Arch, along: number): [number, number] {
	const apex = apexAngle(a);
	const leg = a.spring;
	const arcLength = a.radius * (apex + Math.PI);
	const half = leg + arcLength;
	const s = Math.min(1, Math.max(0, along)) * half * 2;
	const mirrored = s > half;
	const d = mirrored ? half * 2 - s : s;
	let x: number;
	let yDown: number;
	if (d <= leg) {
		x = -a.halfWidth;
		yDown = -d;
	} else {
		const angle = Math.PI + (d - leg) / a.radius;
		const cx = -a.halfWidth + a.radius;
		x = cx + a.radius * Math.cos(angle);
		yDown = -a.spring + a.radius * Math.sin(angle);
	}
	return [mirrored ? -x : x, -yDown];
}

/** The arch as [count] points from left foot to right foot. */
export function archPoints(a: Arch, count = 96): [number, number][] {
	return Array.from({ length: count }, (_, i) => pointOnArch(a, i / (count - 1)));
}

/** The arch as an SVG path, scaled by [unit] with its foot at (cx, foot) in SVG coordinates (y down). */
export function archSvgPath(a: Arch, cx: number, foot: number, unit: number): string {
	return archPoints(a, 72)
		.map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + x * unit).toFixed(1)} ${(foot - y * unit).toFixed(1)}`)
		.join(' ');
}
