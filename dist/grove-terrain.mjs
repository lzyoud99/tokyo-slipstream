/* Coconut Grove elevation (v110.43): the ground is no longer flat. Pure JS (the page and the Node tests).
 *
 * The real Grove sits on the Miami Rock Ridge: sea level at the bayfront, rising inland along the bluff. Here the height
 * comes from the distance to the sea (bay water, canals and docks in the drive raster), smoothed, through a ridge profile,
 * plus long rolling swells that fade out toward the shore:
 *   H = ridge * smoothstep(0, RISE, d) + swell(x, z) * smoothstep(SHORE0, SHORE1, d)
 * Everything static is lifted by H at its own (x, z) when the world is built (liftGeometry: long triangles are split
 * first so surfaces follow the curve); moving things are placed on H; the physics feels the grade along the car.
 * Water stays at sea level, and so do the docks over it. H is smooth (curvature under ~0.001 / m), so a 10 m chord
 * strays from the surface by about a centimetre. */
import { S } from './grove-raster.mjs';

export const TERRAIN = { ridge: 13, rise: 380, shore0: 25, shore1: 140, swell: 4, cell: 4, split: 8 };
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildTerrain(raster, opts = {}) {
  const T = { ...TERRAIN, ...opts }, C = T.cell;
  const W = Math.ceil(raster.W * raster.cell / C) + 1, H = Math.ceil(raster.H * raster.cell / C) + 1;
  const X0 = raster.x0, Z0 = raster.z0;
  // 1. sea mask on the coarse grid: any water or dock under the cell
  const INF = 1e9, dist = new Float64Array(W * H).fill(INF);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    let sea = false;
    for (let a = 0; a < C && !sea; a += 1) for (let b = 0; b < C && !sea; b += 1) { const c = raster.at(X0 + i * C + a - C / 2, Z0 + j * C + b - C / 2); if (c === S.WATER || c === S.DOCK) sea = true; }
    if (sea) dist[j * W + i] = 0;
  }
  // 2. chamfer distance transform (two passes, 3-4 weights), in metres
  const d1 = C, d2 = C * Math.SQRT2;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; let v = dist[k];
    if (i > 0) v = Math.min(v, dist[k - 1] + d1); if (j > 0) { v = Math.min(v, dist[k - W] + d1); if (i > 0) v = Math.min(v, dist[k - W - 1] + d2); if (i < W - 1) v = Math.min(v, dist[k - W + 1] + d2); } dist[k] = v; }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W + i; let v = dist[k];
    if (i < W - 1) v = Math.min(v, dist[k + 1] + d1); if (j < H - 1) { v = Math.min(v, dist[k + W] + d1); if (i < W - 1) v = Math.min(v, dist[k + W + 1] + d2); if (i > 0) v = Math.min(v, dist[k + W - 1] + d2); } dist[k] = v; }
  // no sea in the raster at all: treat the east edge as the coast
  for (let k = 0; k < dist.length; k++) if (dist[k] >= INF) dist[k] = 2000;
  // 3. height per node, then a blur (removes the distance field's creases), and the sea pinned back to zero
  const h = new Float64Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, d = dist[k], x = X0 + i * C, z = Z0 + j * C;
    const swell = T.swell * (.62 * Math.sin(x / 96 + 1.3) * Math.cos(z / 118 - .4) + .38 * Math.sin((x - z) / 170 + 2.1));
    h[k] = d <= 0 ? 0 : T.ridge * smooth(0, T.rise, d) + swell * smooth(T.shore0, T.shore1, d);
  }
  const blur = (src, r) => { const out = new Float64Array(src.length), tmp = new Float64Array(src.length);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let a = -r; a <= r; a++) { const ii = i + a; if (ii < 0 || ii >= W) continue; s += src[j * W + ii]; n++; } tmp[j * W + i] = s / n; }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0, n = 0; for (let a = -r; a <= r; a++) { const jj = j + a; if (jj < 0 || jj >= H) continue; s += tmp[jj * W + i]; n++; } out[j * W + i] = s / n; }
    return out; };
  let hs = blur(blur(h, 5), 5);
  for (let k = 0; k < hs.length; k++) if (dist[k] <= 0) hs[k] = 0; else if (dist[k] < 12) hs[k] *= dist[k] / 12;
  hs = blur(hs, 2);
  for (let k = 0; k < hs.length; k++) if (dist[k] <= 0) hs[k] = 0;
  // 4. bilinear lookup (flat beyond the grid)
  const at = (x, z) => {
    let fx = (x - X0) / C, fz = (z - Z0) / C;
    fx = Math.max(0, Math.min(W - 1.0001, fx)); fz = Math.max(0, Math.min(H - 1.0001, fz));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * W + i;
    return (hs[k] * (1 - u) + hs[k + 1] * u) * (1 - v) + (hs[k + W] * (1 - u) + hs[k + W + 1] * u) * v;
  };
  const grad = (x, z, e = 1.5) => [(at(x + e, z) - at(x - e, z)) / (2 * e), (at(x, z + e) - at(x, z - e)) / (2 * e)];
  // the slope along a heading (forward = (sin h, cos h)) and across it (right of travel = (-cos h, sin h))
  const grade = (x, z, heading) => { const g = grad(x, z); return g[0] * Math.sin(heading) + g[1] * Math.cos(heading); };
  const bank = (x, z, heading) => { const g = grad(x, z); return -g[0] * Math.cos(heading) + g[1] * Math.sin(heading); };
  let max = 0; for (const v of hs) if (v > max) max = v;
  return { at, grad, grade, bank, max, T, liftGeometry: (geo, opts2) => liftGeometry(geo, at, { split: T.split, ...opts2 }) };
}

/* Split every triangle whose horizontal (x, z) edge is longer than `split` (shared edges split at the same midpoint,
 * so no cracks), then lift every vertex by H(x, z). Works on playcanvas-world Geometry ({positions, normals, colors,
 * indices, uvs?}) and on plain objects with those arrays. `extraUvs`: a separate uv array kept in step (the ground). */
export function liftGeometry(geo, at, { split = 10, extraUvs = null, offset = 0 } = {}) {
  const P = geo.positions, N = geo.normals, Cc = geo.colors, I = geo.indices, U = geo.uvs && geo.uvs.length ? geo.uvs : null;
  const nv0 = P.length / 3, cw = nv0 ? Cc.length / nv0 : 4;
  if (split > 0 && I.length) {
    const cache = new Map(), s2 = split * split, out = [];
    const mid = (a, b) => {
      const key = a < b ? a * 4194304 + b : b * 4194304 + a;
      let m = cache.get(key); if (m !== undefined) return m;
      m = P.length / 3;
      for (let k = 0; k < 3; k++) { P.push((P[a * 3 + k] + P[b * 3 + k]) / 2); N.push((N[a * 3 + k] + N[b * 3 + k]) / 2); }
      for (let k = 0; k < cw; k++) Cc.push((Cc[a * cw + k] + Cc[b * cw + k]) / 2);
      if (U) for (let k = 0; k < 2; k++) U.push((U[a * 2 + k] + U[b * 2 + k]) / 2);
      if (extraUvs) for (let k = 0; k < 2; k++) extraUvs.push((extraUvs[a * 2 + k] + extraUvs[b * 2 + k]) / 2);
      cache.set(key, m); return m;
    };
    const len2 = (a, b) => { const dx = P[a * 3] - P[b * 3], dz = P[a * 3 + 2] - P[b * 3 + 2]; return dx * dx + dz * dz; };
    const stack = [];
    for (let t = I.length - 3; t >= 0; t -= 3) stack.push(I[t], I[t + 1], I[t + 2]);
    let guard = 0;
    while (stack.length) {
      const c = stack.pop(), b = stack.pop(), a = stack.pop();
      const ab = len2(a, b), bc = len2(b, c), ca = len2(c, a), mx = Math.max(ab, bc, ca);
      if (mx <= s2 || ++guard > 2e7) { out.push(a, b, c); continue; }
      // split the longest edge, keeping the winding
      if (mx === ab) { const m = mid(a, b); stack.push(a, m, c, m, b, c); }
      else if (mx === bc) { const m = mid(b, c); stack.push(a, b, m, a, m, c); }
      else { const m = mid(c, a); stack.push(a, b, m, m, b, c); }
    }
    geo.indices = out;
  }
  for (let v = 0; v < P.length / 3; v++) P[v * 3 + 1] += at(P[v * 3], P[v * 3 + 2]) + offset;
  return geo;
}
