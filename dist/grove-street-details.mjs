/* v110.69: the small parts of streets and docks (an original set). Everything on a surface people or cars use is flat paint
 * or a thin plate (at most 1 cm thick, so nothing to hit); dock edges and piles stay below the deck or within 12 cm of it,
 * outside its edge. Drawn only, nothing here is solid. `at(x, z)` returns the geometry to draw into. Pure: no PlayCanvas.
 * Every function returns the number of triangles it drew. */

const UP = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];
/* a flat rectangle facing up: centre, half sizes along f (forward) and across it */
function plate(g, x, y, z, fx, fz, along, across, color) {
  const P = (a, b) => [x + fx * a + fz * b, y, z + fz * a - fx * b];
  g.polygon([P(-along, -across), P(-along, across), P(along, across), P(along, -across)], color, UP);
  return 2;
}
function disc(g, x, y, z, r, color, sides = 10) {
  const pts = Array.from({ length: sides }, (_, k) => { const a = -k / sides * Math.PI * 2; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });
  g.polygon(pts, color, pts.map(() => [0, 1, 0])); return sides - 2;
}
const length = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/* call fn(x, z, forwardX, forwardZ, k) every `every` metres along a line, starting `start` in */
export function along(pts, every, start, fn) {
  let next = start, k = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
    while (next <= l) { fn(a[0] + (b[0] - a[0]) * next / l, a[1] + (b[1] - a[1]) * next / l, (b[0] - a[0]) / l, (b[1] - a[1]) / l, k++); next += every; }
    next -= l;
  }
}

const SEAM = '#8f744f', PILE = '#5f4b38', CAP = '#d9d4c6', FASCIA = '#86694a';
function pile(g, x, z, y) {
  const before = g.indices.length; g.beam([x, -1.6, z], [x, y + .1, z], .15, PILE, 6); disc(g, x, y + .11, z, .16, CAP, 6);
  return (g.indices.length - before) / 3;
}
/* where docks overlap: returns covered(x, z, self, margin), true when another dock's deck is there. docks: rings (closed)
 * and strips (centre lines); self is the one being drawn */
export function dockCover(rings, strips, width) {
  const box = pts => { const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]); return [Math.min(...xs) - 3, Math.max(...xs) + 3, Math.min(...zs) - 3, Math.max(...zs) + 3]; };
  const R = rings.map(p => ({ p, b: box(p) })), S = strips.map(p => ({ p, b: box(p) })), near = (b, x, z) => x > b[0] && x < b[1] && z > b[2] && z < b[3];
  const toSeg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
  const within = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  return (x, z, self, margin = 0) => R.some(d => d.p !== self && near(d.b, x, z) && (within(d.p, x, z) || margin > 0 && d.p.some((a, i) => toSeg(x, z, a, d.p[(i + 1) % d.p.length]) < margin)))
    || S.some(d => d.p !== self && near(d.b, x, z) && d.p.slice(1).some((b, i) => toSeg(x, z, d.p[i], b) < width / 2 + margin));
}
const PILE_ROOM = .17;                                                  // a pile's radius: none of it may stand on a deck
/* a dock or gangway drawn as a strip: plank seams, edge boards under both sides, capped piles and cleats */
export function dockStrip(at, pts, width, y, covered = () => false) {
  if (pts.length < 2) return 0;
  let tris = 0; const half = width / 2, total = length(pts);
  along(pts, .9, .45, (x, z, fx, fz) => { if ([-1, 0, 1].some(s => covered(x + fz * s * half, z - fx * s * half, pts))) return; tris += plate(at(x, z), x, y + .004, z, fx, fz, .014, half - .04, SEAM); });
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) continue;
    const fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    for (const s of [-1, 1]) { at(mx, mz).box(mx + fz * s * (half - .04), y - .25, mz - fx * s * (half - .04), .08, .25, l, FASCIA, FASCIA, Math.atan2(fx, fz)); tris += 12; }
  }
  along(pts, 9, Math.min(1.5, total / 2), (x, z, fx, fz, k) => {
    for (const s of [-1, 1]) { const X = x + fz * s * (half + .17), Z = z - fx * s * (half + .17), own = pts.slice(1).some((b, i) => onStrip(X, Z, pts[i], b, half)); if (!own && !covered(X, Z, pts, PILE_ROOM)) tris += pile(at(X, Z), X, Z, y); }
    if (k % 2 && !covered(x, z, pts, half)) { const s = k % 4 === 1 ? 1 : -1; at(x, z).box(x + fz * s * (half - .14), y, z - fx * s * (half - .14), .07, .01, .3, '#aeb4b6', '#c5cacc', Math.atan2(fx, fz)); tris += 12; }
  });
  return tris;
}
const onStrip = (x, z, a, b, half) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < half + .12; };   // a bend can bring a pile onto its own strip
/* a dock drawn as a filled outline: seams across its longest side, edge boards and piles round it */
export function dockPlate(at, ring, y, covered = () => false) {
  const n = ring.length; if (n < 3) return 0;
  let tris = 0, best = 0, ux = 1, uz = 0, area = 0;
  ring.forEach((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); area += a[0] * b[1] - b[0] * a[1]; if (l > best) { best = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; } });
  if (!best) return 0;
  const U = ring.map(p => p[0] * ux + p[1] * uz), V = ring.map(p => -p[0] * uz + p[1] * ux);
  for (let u = Math.min(...U) + .45; u < Math.max(...U); u += .9) {
    const cut = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (U[i] > u !== U[j] > u) cut.push(V[i] + (V[j] - V[i]) * (u - U[i]) / (U[j] - U[i])); }
    cut.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cut.length; i += 2) {
      const v = (cut[i] + cut[i + 1]) / 2, h = (cut[i + 1] - cut[i]) / 2 - .06; if (h < .2) continue;
      const x = u * ux - v * uz, z = u * uz + v * ux; if ([-1, 0, 1].some(s => covered(x - uz * s * h, z + ux * s * h, ring))) continue; tris += plate(at(x, z), x, y + .004, z, ux, uz, .014, h, SEAM);
    }
  }
  const side = area > 0 ? 1 : -1;                                       // +1: outside is to the right of travel (fz, -fx)
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) return;
    const fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    at(mx, mz).box(mx - fz * side * .04, y - .25, mz + fx * side * .04, .08, .25, l, FASCIA, FASCIA, Math.atan2(fx, fz)); tris += 12;
  });
  along([...ring, ring[0]], 12, 2, (x, z, fx, fz) => { const X = x + fz * side * .17, Z = z - fx * side * .17; if (!covered(X, Z, ring, PILE_ROOM)) tris += pile(at(X, Z), X, Z, y); });
  return tris;
}

/* joints across a raised sidewalk, and a drain in the gutter now and then. run: see grove-relief.mjs */
export function walkDetails(g, run, { top, walk, gutter }) {
  let tris = 0; const { s0, s1, w, side } = run, P = (s, lat) => [run.a[0] + run.fx * s + run.rx * lat * side, run.a[1] + run.fz * s + run.rz * lat * side];
  const i0 = w / 2 + .3, o = w / 2 + walk - .02;
  const lost = k => Math.max(0, -(run[k] || 0)) * (w / 2 + walk);   // the inside of a mitred bend is shorter
  for (let s = s0 + 1.8 + lost('m0'); s < s1 - .8 - lost('m1'); s += 2.4) { const [x, z] = P(s, (i0 + o) / 2); tris += plate(g, x, top + .004, z, run.fx, run.fz, .012, (o - i0) / 2, '#a8a297'); }
  for (let s = s0 + 9; s < s1 - 3; s += 38) {
    const [x, z] = P(s, w / 2 - .24); tris += plate(g, x, gutter, z, run.fx, run.fz, .42, .17, '#2a2e31');
    for (const k of [-.28, -.14, 0, .14, .28]) { const [a, b] = P(s + k, w / 2 - .24); tris += plate(g, a, gutter + .003, b, run.fx, run.fz, .03, .15, '#6d7377'); }
  }
  return tris;
}

/* along a main road: round covers in the lanes and repaired patches. skip(p) is true where nothing may be drawn */
export function roadDetails(at, pts, width, y, seed, skip = () => false) {
  // v110.83: everything stays on this road, also where a small road bends sharply
  const off = (x, z) => { let m = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z)); } return m; };
  const inRoad = (x, z, fx, fz, long, wide) => [1, -1].every(a => [1, -1].every(b => off(x + fx * a * long + fz * b * wide, z + fz * a * long - fx * b * wide) < width / 2 - .02));
  let tris = 0; const lane = width / 4, fits = (x, z, fx, fz, s, r) => ![[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => skip([x + fz * s + fx * a + fz * b, z - fx * s + fz * a - fx * b]));
  along(pts, 46, 14 + seed % 17, (x, z, fx, fz, k) => {
    const s = (k + seed) % 2 ? lane : -lane, X = x + fz * s, Z = z - fx * s; if (!fits(x, z, fx, fz, s, 1) || !inRoad(X, Z, fx, fz, .46, .46)) return;
    tris += disc(at(X, Z), X, y + .003, Z, .46, '#2f3437') + disc(at(X, Z), X, y + .006, Z, .37, '#5a6064');
    for (const q of [-.16, 0, .16]) tris += plate(at(X, Z), X + fx * q, y + .009, Z + fz * q, fx, fz, .022, .24, '#43494d');
  });
  along(pts, 71, 30 + seed % 29, (x, z, fx, fz, k) => {
    const s = (k + seed) % 2 ? -lane : lane, long = 1.1 + (seed + k * 7) % 5 * .45, wide = Math.min(lane - .35, .55 + (seed + k * 3) % 3 * .2); if (wide < .3 || !fits(x, z, fx, fz, s, long)) return;
    const X = x + fz * s, Z = z - fx * s; if (!inRoad(X, Z, fx, fz, long, wide)) return; tris += plate(at(X, Z), X, y + .002, Z, fx, fz, long, wide, (k + seed) % 3 ? '#34393d' : '#4d5256');
  });
  return tris;
}
