/**
 * The creatures' shapes, as small as they go: scripts/pack-shapes.mjs writes them, this reads them.
 *
 * A mesh is a run of triangles in an order where each new vertex usually closes a triangle on an edge
 * already seen, so its position is close to the parallelogram's far corner and only the small
 * difference is kept. Normals are the triangles' own, plus an 8-bit correction towards the sculpt's.
 * The liquid shape is a grid of distances, each predicted from its seven neighbours. Everything is
 * then gzipped; the browser unpacks that natively.
 */
export interface MeshData {
	position: Float32Array;
	normal: Float32Array;
	/** How open to the sky each vertex is, 0 … 1. */
	ao: Float32Array;
	/** How thick the body is behind it, 0 … 1 (light shines through the thin parts). */
	th: Float32Array;
	index: Uint16Array;
}

export interface VolumeData {
	dim: [number, number, number];
	/** Distances to the logo's surface, in its own units. */
	distance: Float32Array;
	/** The logo's colour split, 128 × 128. */
	geo: Uint8Array;
}

const unzig = (v: number) => (v & 1 ? -((v + 1) >> 1) : v >> 1);
/** Positions are 13-bit steps over -4 … 4. */
const STEP = 8 / 8191;

export async function unpack(url: string): Promise<ArrayBuffer> {
	const res = await fetch(url);
	if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
	return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export function decodeMesh(buf: ArrayBuffer): MeshData {
	const [n, nt, codes] = new Uint32Array(buf, 0, 3);
	const bytes = new Uint8Array(buf, 12);
	const at = (k: number) => bytes.subarray(codes + k * n);
	const lo = at(0);
	const hi = at(3);
	const turn = at(6);
	const dAo = at(9);
	const dTh = at(10);
	const p = new Int32Array(n * 3);
	const ao = new Uint8Array(n);
	const th = new Uint8Array(n);
	const index = new Uint16Array(nt * 3);
	/** For each edge, the third corner of the last triangle that had it. */
	const opposite = new Map<number, number>();
	const edge = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
	const residual = (v: number, k: number) => unzig(lo[k * n + v] | (hi[k * n + v] << 8));
	let seen = 0;
	let o = 0;
	for (let i = 0; i < nt; i++) {
		const t = i * 3;
		for (let c = 0; c < 3; c++) {
			let d = 0;
			let shift = 0;
			let b: number;
			do {
				b = bytes[o++];
				d |= (b & 127) << shift;
				shift += 7;
			} while (b & 128);
			const v = seen - d;
			index[t + c] = v;
			if (d !== 0) continue;
			seen++;
			const far = c === 2 ? opposite.get(edge(index[t], index[t + 1])) : undefined;
			const near = far !== undefined ? index[t] : c > 0 ? index[t + c - 1] : Math.max(0, v - 1);
			for (let k = 0; k < 3; k++) {
				const guess = far !== undefined ? p[index[t] * 3 + k] + p[index[t + 1] * 3 + k] - p[far * 3 + k] : v ? p[near * 3 + k] : 4096;
				p[v * 3 + k] = guess + residual(v, k);
			}
			ao[v] = unzig(dAo[v]) + (v ? ao[near] : 0);
			th[v] = unzig(dTh[v]) + (v ? th[near] : 0);
		}
		opposite.set(edge(index[t], index[t + 1]), index[t + 2]);
		opposite.set(edge(index[t + 1], index[t + 2]), index[t]);
		opposite.set(edge(index[t + 2], index[t]), index[t + 1]);
	}

	const normal = new Float32Array(n * 3);
	for (let i = 0; i < nt * 3; i += 3) {
		const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
		const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
		const [wx, wy, wz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
		const [x, y, z] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
		for (const v of [a, b, c]) {
			normal[v] += x;
			normal[v + 1] += y;
			normal[v + 2] += z;
		}
	}
	for (let v = 0; v < n; v++) {
		const j = v * 3;
		const l = Math.hypot(normal[j], normal[j + 1], normal[j + 2]) || 1;
		let m = 0;
		for (let k = 0; k < 3; k++) {
			normal[j + k] = normal[j + k] / l + unzig(turn[k * n + v]) / 48;
			m += normal[j + k] ** 2;
		}
		m = Math.sqrt(m) || 1;
		for (let k = 0; k < 3; k++) normal[j + k] /= m;
	}
	return {
		position: Float32Array.from(p, (x) => x * STEP - 4),
		normal,
		ao: Float32Array.from(ao, (x) => x / 51),
		th: Float32Array.from(th, (x) => x / 51),
		index,
	};
}

export function decodeVolume(buf: ArrayBuffer): VolumeData {
	const [nx, ny, nz, step] = new Uint32Array(buf, 0, 4);
	const size = nx * ny * nz;
	const bytes = new Uint8Array(buf, 16);
	const q = new Int32Array(size);
	const row = nx;
	const slab = nx * ny;
	let i = 0;
	for (let z = 0; z < nz; z++) {
		for (let y = 0; y < ny; y++) {
			for (let x = 0; x < nx; x++, i++) {
				const a = x ? q[i - 1] : 0;
				const b = y ? q[i - row] : 0;
				const c = z ? q[i - slab] : 0;
				const ab = x && y ? q[i - 1 - row] : 0;
				const ac = x && z ? q[i - 1 - slab] : 0;
				const bc = y && z ? q[i - row - slab] : 0;
				const abc = x && y && z ? q[i - 1 - row - slab] : 0;
				q[i] = a + b + c - ab - ac - bc + abc + unzig(bytes[i] | (bytes[size + i] << 8));
			}
		}
	}
	const side = 128;
	const half = new Uint8Array(side * side);
	const geo = new Uint8Array(side * side);
	for (let y = 0, k = 0; y < side; y++) {
		for (let x = 0; x < side; x++, k++) {
			const left = x ? half[k - 1] : 0;
			const up = y ? half[k - side] : 0;
			const both = x && y ? half[k - 1 - side] : 0;
			const r = bytes[size * 2 + k];
			// The difference was kept in one byte, so it may have gone round.
			half[k] = (left + up - both + unzig(r)) & 127;
			geo[k] = half[k] * 2;
		}
	}
	return { dim: [nx, ny, nz], distance: Float32Array.from(q, (v) => ((v * step) / 32767) * 1.5), geo };
}
