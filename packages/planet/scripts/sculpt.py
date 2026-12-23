"""The creatures, sculpted from the Intently logo. Each one is the logo seen from the front, exactly,
and a different body from every other side.

    python3 -m venv /tmp/v
    /tmp/v/bin/pip install numpy scipy scikit-image fast-simplification pillow
    /tmp/v/bin/python packages/planet/scripts/sculpt.py /tmp/shapes          # all, or name some: niya duar
    node packages/planet/scripts/pack-shapes.mjs /tmp/shapes                 # writes src/shapes/*.bin

Units: x = (svg - 200) / 100, y = (376 - svg) / 100 (feet at 0), z = depth. A body is the set where
F(x, y) > (z - Z(x, y))^2: F is how thick it is there, Z where its middle lies. Inside the logo's
outline F is above zero and outside below, so the outline can't change.
"""
import json
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import fast_simplification
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from skimage import measure
from skimage.graph import MCP_Geometric

SVG = Path(__file__).resolve().parents[3] / 'apps/hub/public/brand/intently-logo.svg'
N = 400      # field samples across the logo's 400-unit frame
STEP = .0125  # the sculpting grid
# How many triangles each keeps: no more than its size on screen can show.
SHIPPED = {'mark': 10000, 'niya': 7000, 'gulp': 7000, 'hati': 9000, 'peek': 6000, 'hush': 7000, 'duar': 9000}


def smin(a, b, k):
    """The smaller of two, with the corner between them rounded over k."""
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def ss(a, b, x):
    """0 at a, 1 at b, smooth between (b may be the smaller one)."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def outline(d):
    """The polygons of an SVG path (absolute M, C, L, Z only, which is what the logo script writes)."""
    polys, cur, p = [], [], (0, 0)
    for c, a in re.findall(r'([MCLZ])([^MCLZ]*)', d):
        n = [float(v) for v in re.findall(r'-?\d*\.?\d+', a)]
        if c == 'M':
            cur = [(n[0], n[1])]
            p = cur[0]
        elif c == 'L':
            for i in range(0, len(n), 2):
                p = (n[i], n[i + 1])
                cur.append(p)
        elif c == 'C':
            for i in range(0, len(n), 6):
                a0, b, c1, e = np.array(p), np.array(n[i:i + 2]), np.array(n[i + 2:i + 4]), np.array(n[i + 4:i + 6])
                for t in np.linspace(.2, 1, 5):
                    cur.append(tuple((1 - t)**3 * a0 + 3 * (1 - t)**2 * t * b + 3 * (1 - t) * t * t * c1 + t**3 * e))
                p = tuple(e)
        elif c == 'Z':
            polys.append(cur)
    return polys


def fields():
    """From the logo's body: the distance to its edge, and a pillow over it (a disc of radius R gives R^2 - r^2)."""
    body = outline(re.search(r'id="body".*? d="([^"]+)"', SVG.read_text()).group(1))
    im = Image.new('L', (N * 4, N * 4), 0)
    s = im.size[0] / 400
    draw = ImageDraw.Draw(im)
    for q in body:
        draw.polygon([(x * s, y * s) for x, y in q], fill=255)
    m = np.asarray(im) > 127
    sd = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) / s / 100
    k = im.size[0] // N
    sd = nd.gaussian_filter(sd, k * .5)[k // 2::k, k // 2::k]
    ins = sd > 0
    idx = -np.ones_like(sd, int)
    idx[ins] = np.arange(ins.sum())
    h = 400 / N / 100
    ys, xs = np.nonzero(ins)
    n = len(ys)
    r, c, v = [], [], []
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        j = idx[ys + dy, xs + dx]
        ok = j >= 0
        r.append(np.arange(n)[ok])
        c.append(j[ok])
        v.append(-np.ones(ok.sum()))
    A = coo_matrix((np.concatenate(v + [np.full(n, 4.)]), (np.concatenate(r + [np.arange(n)]), np.concatenate(c + [np.arange(n)]))), shape=(n, n)).tocsc()
    u = np.zeros_like(sd)
    u[ins] = spsolve(A, np.full(n, 4 * h * h))
    return sd, u


def solid(name):
    """The body as a volume: above zero inside."""
    sd, u = fields()
    c = (np.arange(N) + .5) * 400 / N
    X, Y = np.meshgrid((c - 200) / 100, (376 - c) / 100)
    p = np.maximum(sd, 0)
    r2 = 1.61**2 - X**2 - (Y - 1.6)**2  # the logo's outer circle, as a ball
    zc = 0 * X
    if name in ('mark', 'niya'):
        H = 2.5 * u
    elif name == 'gulp':    # nearly the whole ball
        H = smin(4.8 * p + 2 * u, .60 * np.maximum(r2 + .2, 0), .22)
    elif name == 'peek':    # the big arm curls forward over the face
        H = 2.1 * u
        zc = 1.05 * ss(1.7, 3.1, Y) * ss(.75, -.5, X) + .35 * ss(1.7, 2.5, Y) * ss(.6, 1.3, X)
    elif name == 'hush':    # cupped, like two hands round a flame
        H = .75 * u + .02 * p
        zc = .775 * (np.abs(X / 1.6)**2) - .25
    elif name == 'duar':    # a doorway: flat and deep
        H = smin(5.2 * p + .6 * u, .50 - .16 * ss(1.9, 3.1, Y), .26)
    elif name == 'hati':    # an animal seen from the side
        d2 = (X**2 + (Y - 1.6)**2) / 1.70**2
        H = smin(4.8 * p + 1.2 * u, .98 * np.clip(1 - d2**3, 0, 1) + .02, .3)
        H = H * (1 - .80 * ss(1.85, 2.75, Y) * (X < .75) - .72 * ss(1.75, 2.35, Y) * (X >= .75))
    H = np.where(sd > 0, np.maximum(H, 1.6 * sd), 0)
    if name == 'hati':      # full-width feet either side of the gap
        H = np.where(sd > 0, H + .42 * np.sqrt(p) * ss(1.55, 1.0, Y) * ss(.35, 0, sd), 0)
    if name not in ('hati', 'gulp', 'duar'):  # calm the side profile
        Hs = nd.gaussian_filter(H, 13) / np.maximum(nd.gaussian_filter((sd > 0) * 1., 13), .05)
        H = np.where(sd > 0, smin(Hs * 1.12, {'hush': 2.2}.get(name, 4.2) * p, .14), 0)
    H = np.maximum(H, 0)
    # Outside it goes on smoothly below zero, so the edge is clean.
    F = nd.gaussian_filter(H, .8) * (sd > 0) + np.where(sd <= 0, 1.6 * sd, 0)

    gx = np.arange(-1.72, 1.72, STEP)
    gy = np.arange(-.09, 3.29, STEP)
    GX, GY = np.meshgrid(gx, gy)
    at = lambda A: nd.map_coordinates(A, [(376 - GY * 100) * N / 400 - .5, (GX * 100 + 200) * N / 400 - .5], order=1, mode='nearest')
    F, Z, S = at(F), at(zc), at(sd)
    zm = float(np.sqrt(H.max()) + max(abs(zc.min()), abs(zc.max())) + .1)
    z = np.arange(-zm, zm + STEP, STEP)
    V = (F[..., None] - (z - Z[..., None])**2).astype(np.float32)
    x3, y3, z3 = GX[..., None], GY[..., None], z[None, None, :]
    if name == 'hati':
        # Each leg is a pair, with the belly hollow between them.
        gyy = ss(1.5, .8, GY)[..., None]
        g = .21 - np.abs(z3)
        cut = np.where(gyy > 0, -(g * gyy * 2.2), 1e9)
        V = smin(V, np.where(gyy > 0, cut + .35 * (1 - gyy), V + 1), .08)
        # Rings round the trunk, and a soft mouth line under it.
        t = ss(2.35, 3.0, GY)[..., None] * (x3 < .35)
        V = V - t * .011 * (np.cos((x3 * .55 + y3) * 46) + 1)
        V = V - .03 * np.exp(-((y3 - 1.93 - .12 * (x3 + 1.2)) / .035)**2) * ss(-1.0, -1.45, x3) * ss(.05, .22, np.abs(z3))
    if name == 'niya':
        # Three round toes on each foot, a soft crease where the arm begins.
        for cx in (-.62, .56):
            for o in (-.105, .105):
                V = V - .085 * np.exp(-((x3 - cx - o - .16 * (y3 - .12) * np.sign(-cx)) / .028)**2) * ss(.34, .14, y3) * ss(.02, .16, z3)
        V = V - .03 * np.exp(-((y3 - 1.98 - .25 * (x3 + 1.1)) / .05)**2) * ss(-.95, -.6, x3) * (x3 < 0)
    if name == 'duar':
        # Joints fanning out from the arch, like cut stone.
        a = np.arctan2(y3 - 1.0, x3 + .05)
        r = np.hypot(x3 + .05, y3 - 1.0)
        j = np.abs(np.sin(a * 5.5 + .35))
        V = V - .045 * np.exp(-(j / .10)**2) * ss(1.55, .75, r) * ss(.1, .35, np.abs(z3))
        V = V - .05 * np.exp(-((r - 1.02) / .022)**2) * ss(.12, .4, np.abs(z3)) * ss(.05, .3, y3)
        V = V - .03 * np.exp(-((y3 - .26) / .02)**2) * (1 + 0 * x3)
    return V, gx, gy, z, S


def surface(V, gx, gy, z):
    v, fc, _, _ = measure.marching_cubes(V, 0.)
    return np.stack([gx[0] + v[:, 1] * STEP, gy[0] + v[:, 0] * STEP, z[0] + v[:, 2] * STEP], 1), fc


def normals(v, fc):
    a, b, d = v[fc[:, 0]], v[fc[:, 1]], v[fc[:, 2]]
    fn = np.cross(b - a, d - a)
    inward = (a * np.cross(b, d)).sum() < 0
    if inward:
        fn = -fn
    nm = np.zeros_like(v)
    for i in range(3):
        np.add.at(nm, fc[:, ::-1][:, i] if inward else fc[:, i], fn)
    nm /= np.linalg.norm(nm, axis=1, keepdims=True) + 1e-9
    return nm, inward


def body(name):
    """A full mesh with, at each vertex, how open it is to the sky and how thick the body is behind it."""
    h = STEP
    V, gx, gy, z, _ = solid(name)
    v, fc = surface(V, gx, gy, z)
    # Taubin smoothing: the stair steps go, the volume stays.
    E = np.concatenate([fc[:, [0, 1]], fc[:, [1, 2]], fc[:, [2, 0]]])
    E = np.concatenate([E, E[:, ::-1]])
    W = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(len(v),) * 2).tocsr()
    W.data[:] = 1
    D = np.asarray(W.sum(1)).ravel()[:, None]
    for _ in range(9):
        for lam in (.5, -.53):
            v = v + lam * (W @ v / D - v)
    v, fc = fast_simplification.simplify(v.astype(np.float32), fc.astype(np.int32), target_count=36000)
    nm, inward = normals(v, fc)
    if inward:
        fc = fc[:, ::-1]

    rng = np.random.default_rng(1)
    rays = rng.normal(size=(96, 3))
    rays /= np.linalg.norm(rays, axis=1, keepdims=True)
    G = (V[::2, ::2, ::2] > 0).astype(np.float32)
    hh = 2 * h
    inside = lambda q: nd.map_coordinates(G, [(q[:, 1] - gy[0]) / hh, (q[:, 0] - gx[0]) / hh, (q[:, 2] - z[0]) / hh], order=0, cval=0) > .5
    occ, wt, th, tw = (np.zeros(len(v)) for _ in range(4))
    for d in rays:
        w = np.clip(nm @ d, 0, 1)
        hit = np.zeros(len(v), bool)
        for r in (.09, .16, .26, .4, .6, .9, 1.3, 1.8):
            q = v + nm * .03 + d * r
            hit |= inside(q) | (q[:, 1] < -.02)
        occ += w * hit
        wt += w
        wi = np.clip(-(nm @ d), 0, 1)**2
        go = np.ones(len(v), bool)
        L = np.zeros(len(v))
        for r in (.06, .14, .24, .36, .5, .68, .9, 1.2, 1.5):
            go &= inside(v - nm * .03 + d * r)
            L = np.where(go, r, L)
        th += wi * L
        tw += wi
    ao = np.nan_to_num(1 - occ / np.maximum(wt, 1e-6))
    th = np.clip(th / np.maximum(tw, 1e-6) / 1.15, 0, 1)
    for A in (ao, th):
        for _ in range(3):
            acc, cnt = np.zeros(len(v)), np.zeros(len(v))
            for i0, i1 in ((0, 1), (1, 2), (2, 0)):
                np.add.at(acc, fc[:, i0], A[fc[:, i1]])
                np.add.at(cnt, fc[:, i0], 1)
            A[:] = .4 * A + .6 * acc / np.maximum(cnt, 1)
    return np.round(v / 4 * 32767) / 32767 * 4, fc, np.round(nm * 127) / 127, np.round(ao * 255), np.round(th * 255)


def lighter(v, f, nm, ao, th, target):
    """Fewer triangles; the shading still comes from the full mesh."""
    q, g = fast_simplification.simplify(v.astype('f4'), f.astype('i4'), target_count=target)
    d, i = cKDTree(v).query(q, k=4)
    w = 1 / (d + 1e-4)
    w /= w.sum(1, keepdims=True)
    n = (nm[i] * w[..., None]).sum(1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    return q, g, n, (ao[i] * w).sum(1), (th[i] * w).sum(1)


def creature(job):
    name, out = job
    p, i, n, a, t = lighter(*body(name), SHIPPED[name])
    (out / f'{name}.json').write_text(json.dumps({
        'p': np.round(p.ravel(), 5).tolist(), 'i': i.ravel().tolist(), 'n': np.round(n.ravel(), 4).tolist(),
        'a': np.round(a).astype(int).tolist(), 't': np.round(t).astype(int).tolist(),
    }))
    return f'{name}: {len(p)} vertices, {len(i)} triangles'


def liquid(out):
    """For the two that melt and grow (Joma, Kuri): the distance to the logo's surface on a grid (one
    half, the other is its mirror), and how far each spot is from its soles, walking inside it."""
    h = STEP
    V, gx, gy, z, S = solid('mark')
    v, fc = surface(V, gx, gy, z)
    n, _ = normals(v, fc)
    X, Y, Z = np.meshgrid(np.linspace(-1.85, 1.85, 112), np.linspace(-.25, 3.45, 112), np.linspace(0, 1.05, 30), indexing='ij')
    q = np.stack([X, Y, Z], -1).reshape(-1, 3)
    d, i = cKDTree(v).query(q, workers=-1)
    pl = ((q - v[i]) * n[i]).sum(1)
    D = np.where(d < .05, pl, np.where(pl > 0, 1, -1) * d).reshape(X.shape)
    D = nd.gaussian_filter(D, .6, mode='nearest')
    full = np.round(np.clip(D, -1.5, 1.5) / 1.5 * 32767).transpose(2, 1, 0).astype('f4')
    nx, ny, nz = 80, 80, 22
    small = nd.map_coordinates(full, np.meshgrid(np.linspace(0, 29, nz), np.linspace(0, 111, ny), np.linspace(0, 111, nx), indexing='ij'), order=1)

    m = S > 0
    soles = np.argwhere(m & (np.arange(len(gy))[:, None] * h + gy[0] < .06))
    cost, _ = MCP_Geometric(np.where(m, 1., 1e4)).find_costs([tuple(s) for s in soles])
    g = np.where(m, cost * h, np.nan)
    g = nd.gaussian_filter(g[tuple(nd.distance_transform_edt(~m, return_distances=False, return_indices=True))], 2)
    GX, GY = np.meshgrid(np.linspace(-1.85, 1.85, 128), np.linspace(-.25, 3.45, 128))
    geo = nd.map_coordinates(g, [(GY - gy[0]) / h, (GX - gx[0]) / h], order=1, mode='nearest')
    (out / 'liquid.json').write_text(json.dumps({
        'dims': [nx, ny, nz], 'distance': (np.round(small / 64) * 64).astype(int).ravel().tolist(),
        'geo': np.round(np.clip(geo / float(g[m].max()), 0, 1) * 255).astype(int).ravel().tolist(),
    }))
    return 'liquid: 80 x 80 x 22'


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    names = sys.argv[2:] or [*SHIPPED, 'liquid']
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as pool:
        for line in pool.map(creature, [(n, out) for n in names if n != 'liquid']):
            print(line)
    if 'liquid' in names:
        print(liquid(out))
