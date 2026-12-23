// The logo itself, out for a walk.
import { sin, cos, abs, max, phys, act } from './moves.js';

/** The logo itself, out for a walk. `c.walk` is how much it is walking, `c.pace` where it is in its stride. */
export const mark = {
	id: 'mark',
	mesh: 'mark',
	feel: { f: 3.2, z: 0.62 },
	headLag: 16,
	soft: 0.05,
	sss: 0.22,
	light: '#07a8f6',
	dark: '#1784ea',
	skin: () => phys({ color: '#fff', roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.25, sheenColor: '#9fdcff' }),
	idle(c, T, t) {
		const w = c.walk ?? 0,
			p = c.pace ?? 0,
			s = sin(p),
			k = cos(p);
		T.breath = 0.4 * sin(t * 1.6) * (1 - w);
		T.stepL = 0.46 * s * w;
		T.stepR = -0.46 * s * w;
		T.up0 = T.up2 = 0.2 * max(0, k) * w;
		T.up1 = T.up3 = 0.2 * max(0, -k) * w;
		T.y = 0.1 * abs(k) * w;
		T.sq = 1 + 0.035 * cos(p * 2) * w;
		T.armL = 0.07 * sin(p * 2) * w;
		T.armLf = -0.16 * s * w;
		T.armR = -0.1 * w;
		T.armRf = 0.42 * s * w;
		T.leanZ = 0.07 * w;
		T.leanX = 0.03 * k * w;
		T.hy = 0.07 * abs(sin(p + 0.5)) * w;
		T.hz = 0.1 * s * w;
		T.twist = 0.12 * s * w;
	},
	moves: act({}),
};

export default mark;
