/* Claude: obstacle heights for the Grove (shared by the Roadster's jets: what it clears, where it can settle).
 * v110.36 replaced the arcade plane model that lived here with v109's jets (roadster-jets.mjs). */
/* Height map for flight collisions: the tops of buildings, trees, walls and airport structures on a 2 m grid. */
export function buildHeightMap(data, design, raster) {
  const cell = 2, x0 = raster.x0, z0 = raster.z0, W = Math.ceil(raster.W / cell), H = Math.ceil(raster.H / cell), h = new Float32Array(W * H);
  const put = (x, z, v) => { const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell); if (cx >= 0 && cz >= 0 && cx < W && cz < H) { const i = cz * W + cx; if (v > h[i]) h[i] = v; } };
  const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  const fillPoly = (poly, v) => { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs) + cell; x += cell / 2) for (let z = Math.min(...zs); z <= Math.max(...zs) + cell; z += cell / 2) if (inPoly(poly, x, z)) put(x, z, v); };
  const line = (pts, width, v) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 1) + 1;
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; for (let dx = -width / 2; dx <= width / 2; dx += 1) for (let dz = -width / 2; dz <= width / 2; dz += 1) put(x + dx, z + dz, v); } } };
  for (const b of data.buildings) if (!b.skip && !b.part) fillPoly(b.p, b.groundPlate ? 76 : b.h + 1.5);   // + parapet and roof plant
  for (const t of raster.trees || []) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) put(t.x + dx, t.z + dz, t.kind === 'palm' ? 9 : 10);
  for (const w of design.barriers) line(w, 1, 1);
  const A = data.layout.airport;
  fillPoly(A.terminal, 18); for (const hg of A.hangars) fillPoly(hg, 16); for (const c of A.concourses) line(c.roof, 10, 11);
  { const tc = A.terminal.reduce((m, p) => [m[0] + p[0] / A.terminal.length, m[1] + p[1] / A.terminal.length], [0, 0]); for (let dx = -6; dx <= 6; dx += 2) for (let dz = -6; dz <= 6; dz += 2) put(tc[0] - 70 + dx, tc[1] + 20 + dz, 41); }
  for (const j of design.jets) { const f = [Math.sin(j.h), Math.cos(j.h)], s = [Math.cos(j.h), -Math.sin(j.h)];
    for (let a = -18; a <= 19; a += 1) for (let bb = -2; bb <= 2; bb += 1) put(j.x + (f[0] * a + s[0] * bb) * j.k, j.z + (f[1] * a + s[1] * bb) * j.k, 6.5 * j.k);
    for (let bb = -15; bb <= 15; bb += 1) for (let a = -9; a <= 2; a += 1) put(j.x + (f[0] * a + s[0] * bb) * j.k, j.z + (f[1] * a + s[1] * bb) * j.k, 3.8 * j.k);   // wings
    for (let a = -19; a <= -13; a += 1) put(j.x + f[0] * a * j.k, j.z + f[1] * a * j.k, 11.5 * j.k); }   // tail fin
  return { cell, at: (x, z) => { const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell); return cx >= 0 && cz >= 0 && cx < W && cz < H ? h[cz * W + cx] : 0; } };
}
