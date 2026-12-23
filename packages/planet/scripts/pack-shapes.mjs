/**
 * Packs the creatures' shapes for the web: src/shapes/<name>.bin, read back by src/shapes.ts, where the
 * format is explained.
 *
 *   node packages/planet/scripts/pack-shapes.mjs <folder that sculpt.py wrote> [folder to write to]
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer/encoder';

const [from, to = path.join(import.meta.dirname, '../src/shapes')] = process.argv.slice(2);
if (!from) throw new Error('Which folder did sculpt.py write to?');

/** Small numbers of either sign as small numbers: 0, -1, 1, -2, 2 … */
const zig = (v) => (v < 0 ? -2 * v - 1 : 2 * v);
const XYZ = [0, 1, 2];
/** Positions are 13-bit steps over -4 … 4. */
const STEPS = 8191 / 8;
/** Shading in steps of 5 out of 255: finer can't be seen, and costs a third more. */
const shade = (x) => Math.round(x / 5);

function packMesh(m) {
	const triangles = m.i.length / 3;
	const index = Uint32Array.from(m.i);
	// An order in which neighbours follow each other (index is rewritten in place).
	const [remap, n] = MeshoptEncoder.reorderMesh(index, true, true);
	const old = new Int32Array(n);
	remap.forEach((to, v) => { if (to !== 0xffffffff) old[to] = v; });

	// Turn each triangle so that a vertex not seen before comes last, and number vertices by first use.
	const number = new Int32Array(n).fill(-1);
	let next = 0;
	const tris = [];
	for (let t = 0; t < triangles; t++) {
		let a = [...index.subarray(t * 3, t * 3 + 3)];
		for (let r = 0; r < 3; r++) {
			if (number[a[2]] < 0 && number[a[0]] >= 0 && number[a[1]] >= 0) break;
			if (r < 2) a = [a[1], a[2], a[0]];
		}
		for (const v of a) if (number[v] < 0) number[v] = next++;
		tris.push(a.map((v) => number[v]));
	}
	const p = new Int32Array(n * 3);
	const normal = new Float32Array(n * 3);
	const ao = new Uint8Array(n);
	const th = new Uint8Array(n);
	for (let v = 0; v < n; v++) {
		const w = number[v];
		for (const k of XYZ) {
			p[w * 3 + k] = Math.round((m.p[old[v] * 3 + k] + 4) * STEPS);
			normal[w * 3 + k] = m.n[old[v] * 3 + k];
		}
		ao[w] = m.a[old[v]];
		th[w] = m.t[old[v]];
	}

	// Triangles as distances back from the newest vertex. A new vertex is guessed from the triangle on the
	// other side of the edge it closes (the parallelogram's far corner), else from the vertex before it.
	const codes = [];
	const off = new Int32Array(n * 3);
	const near = new Int32Array(n);
	const across = new Map();
	const edge = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);
	let seen = 0;
	for (const t of tris) {
		for (let c = 0; c < 3; c++) {
			const v = t[c];
			let back = seen - v;
			if (v === seen) {
				seen++;
				back = 0;
				const e = c === 2 ? across.get(edge(t[0], t[1])) : undefined;
				let guess;
				if (e !== undefined) {
					guess = XYZ.map((k) => p[t[0] * 3 + k] + p[t[1] * 3 + k] - p[e * 3 + k]);
					near[v] = t[0];
				} else {
					const q = c > 0 ? t[c - 1] : Math.max(0, v - 1);
					guess = v ? XYZ.map((k) => p[q * 3 + k]) : [4096, 4096, 4096];
					near[v] = q;
				}
				for (const k of XYZ) off[v * 3 + k] = p[v * 3 + k] - guess[k];
			}
			for (; back >= 128; back >>= 7) codes.push(128 | (back & 127));
			codes.push(back);
		}
		for (let c = 0; c < 3; c++) across.set(edge(t[c], t[(c + 1) % 3]), t[(c + 2) % 3]);
	}

	// Normals: what the triangles say, corrected in 8-bit steps.
	const flat = new Float32Array(n * 3);
	for (const [a, b, c] of tris) {
		const u = XYZ.map((k) => p[b * 3 + k] - p[a * 3 + k]);
		const w = XYZ.map((k) => p[c * 3 + k] - p[a * 3 + k]);
		const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
		for (const v of [a, b, c]) for (const k of XYZ) flat[v * 3 + k] += x[k];
	}
	// Each kind of number on its own, coordinate by coordinate: like next to like is what gzip likes.
	const lo = new Uint8Array(n * 3);
	const hi = new Uint8Array(n * 3);
	const turn = new Uint8Array(n * 3);
	const dAo = new Uint8Array(n);
	const dTh = new Uint8Array(n);
	for (let v = 0; v < n; v++) {
		const l = Math.hypot(...flat.subarray(v * 3, v * 3 + 3)) || 1;
		for (const k of XYZ) {
			const z = zig(off[v * 3 + k]);
			lo[k * n + v] = z & 255;
			hi[k * n + v] = z >> 8;
			turn[k * n + v] = zig(Math.max(-127, Math.min(127, Math.round((normal[v * 3 + k] - flat[v * 3 + k] / l) * 48))));
		}
		dAo[v] = zig(shade(ao[v]) - (v ? shade(ao[near[v]]) : 0));
		dTh[v] = zig(shade(th[v]) - (v ? shade(th[near[v]]) : 0));
	}
	const head = new Uint8Array(new Uint32Array([n, triangles, codes.length]).buffer);
	return Buffer.concat([head, Uint8Array.from(codes), lo, hi, turn, dAo, dTh]);
}

function packVolume({ dims: [nx, ny, nz], distance, geo }) {
	const step = 32;
	const q = Int32Array.from(distance, (x) => Math.round(x / step));
	const at = (x, y, z) => (x < 0 || y < 0 || z < 0 ? 0 : q[(z * ny + y) * nx + x]);
	const lo = new Uint8Array(q.length);
	const hi = new Uint8Array(q.length);
	for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) {
		const guess = at(x - 1, y, z) + at(x, y - 1, z) + at(x, y, z - 1) - at(x - 1, y - 1, z) - at(x - 1, y, z - 1) - at(x, y - 1, z - 1) + at(x - 1, y - 1, z - 1);
		const r = zig(q[i] - guess);
		lo[i] = r & 255;
		hi[i] = r >> 8;
	}
	const g = new Uint8Array(geo.length);
	const G = (x, y) => (x < 0 || y < 0 ? 0 : geo[y * 128 + x] >> 1);
	for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) g[y * 128 + x] = zig(G(x, y) - (G(x - 1, y) + G(x, y - 1) - G(x - 1, y - 1))) & 255;
	return Buffer.concat([new Uint8Array(new Uint32Array([nx, ny, nz, step]).buffer), lo, hi, g]);
}

await MeshoptEncoder.ready;
await mkdir(to, { recursive: true });
for (const file of (await readdir(from)).filter((f) => f.endsWith('.json')).sort()) {
	const shape = JSON.parse(await readFile(path.join(from, file), 'utf8'));
	const bin = gzipSync(shape.dims ? packVolume(shape) : packMesh(shape), { level: 9 });
	await writeFile(path.join(to, file.replace('.json', '.bin')), bin);
	console.log(`${path.parse(file).name}: ${(bin.length / 1024).toFixed(1)} KB`);
}
