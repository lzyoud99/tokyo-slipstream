/* Claude: ground relief for the Coconut Grove sandbox (pure JS: the page draws it, the physics drives on it, the Node
 * tests check it). The map was flat paint; v110.39 gives it the heights a wheel should feel, and draws exactly the same
 * shapes so nothing is felt that cannot be seen:
 *   - main streets (tertiary and up: South Bayshore, Main Highway, Grand Ave, 27th Ave, ...) get raised sidewalks,
 *     0.13 m, from the road edge out 1.9 m, with a bevelled kerb face at the road edge;
 *   - curb cuts: the sidewalk drops to the road where another street, a driveway, an access lane or I-95 meets it
 *     (the same junction rule the lane markings use), so every junction and driveway stays flush;
 *   - residential streets keep flush edges and swales (as in the Grove; cars park half on the verge there).
 * heightAt(x, z) is the ground height under a tyre; runs (the raised stretches, per street side) feed the renderer.
 * Heading convention: forward = (sin h, cos h); the right of travel is (-cos h, sin h). */
export const RELIEF = { kerb: .13, bevel: .05, walk: 1.9, step: 1.5 };
const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);

export function buildRelief(data, design, raster) {
  const G = 20, key = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
  const grid = new Map(), put = (k, v) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v); };
  const index = (pts, item) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (G / 2)) + 1, ks = new Set();
    for (let k = 0; k <= n; k++) ks.add(key(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); for (const kk of ks) put(kk, { ...item, a, b }); } };
  const segD = (p, s) => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dz) / l2));
    return Math.hypot(s.a[0] + dx * t - p[0], s.a[1] + dz * t - p[1]); };
  // everything a sidewalk must stop for: other carriageways, I-95 and its junction roads, driveways, access lanes,
  // turning circles
  const blockers = new Map(), addB = (pts, half, id) => { const g2 = blockers; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (G / 2)) + 1, ks = new Set();
    for (let k = 0; k <= n; k++) ks.add(key(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)); for (const kk of ks) { if (!g2.has(kk)) g2.set(kk, []); g2.get(kk).push({ a, b, half, id }); } } };
  data.roads.forEach((r, i) => addB(r.p, r.w / 2 + .2, 'r' + i));
  addB(design.i95.dense, design.i95.width / 2 + 1.5, 'i95'); for (const j of data.layout.junctions) addB(j.road, 6, 'jn');
  for (const d of raster.driveways || []) addB(d, 1.7, 'dw'); for (const d of raster.accessLanes || []) addB(d, 1.9, 'al');
  const cul = raster.culdesacs || [];
  const blocked = (p, own) => {
    if (cul.some(c => Math.hypot(c.x - p[0], c.z - p[1]) < c.r + 2.5)) return true;
    const cx = Math.floor(p[0] / G), cz = Math.floor(p[1] / G);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of blockers.get((cx + dx) + ',' + (cz + dz)) || []) if (s.id !== own && segD(p, s) < s.half) return true;
    return false;
  };
  // the raised runs: per main-street segment and side, the stretches where the whole sidewalk band is clear
  const runs = [];
  data.roads.forEach((r, ri) => {
    if (!MAJOR.has(r.c)) return;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], b = r.p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue;
      const fx = (b[0] - a[0]) / L, fz = (b[1] - a[1]) / L, rx = -fz, rz = fx;                // right of travel
      for (const side of [1, -1]) {
        const n = Math.max(1, Math.round(L / RELIEF.step)); let s0 = null;
        for (let k = 0; k <= n; k++) {
          const s = L * k / n, ok = k < n && [r.w / 2 + .3, r.w / 2 + RELIEF.walk / 2, r.w / 2 + RELIEF.walk - .1].every(o => {
            const p = [a[0] + fx * (s + L / n / 2) + rx * o * side, a[1] + fz * (s + L / n / 2) + rz * o * side];
            const c = raster.at(p[0], p[1]); return c !== 6 && c !== 7 && c !== 0 && c !== 9 && !blocked(p, 'r' + ri);   // not water, building, outside, barrier
          });
          if (ok && s0 === null) s0 = s;
          if (!ok && s0 !== null) { if (s - s0 > 2.5) runs.push({ a, b, w: r.w, side, s0, s1: s, L, fx, fz, rx, rz }); s0 = null; }
        }
      }
    }
  });
  const runGrid = new Map();
  for (const run of runs) { const ks = new Set(); for (let s = run.s0; s <= run.s1 + 2; s += 2) for (const o of [run.w / 2, run.w / 2 + RELIEF.walk / 2, run.w / 2 + RELIEF.walk]) ks.add(key(run.a[0] + run.fx * Math.min(s, run.s1) + run.rx * o * run.side, run.a[1] + run.fz * Math.min(s, run.s1) + run.rz * o * run.side));
    for (const k of ks) { if (!runGrid.has(k)) runGrid.set(k, []); runGrid.get(k).push(run); } }
  /* height of the ground under (x, z): the sidewalk top inside a run, a bevelled kerb face at its road edge, the
   * road (0) elsewhere; the run ends are bevelled too (a curb cut ramps down over 0.6 m) */
  function heightAt(x, z) {
    const list = runGrid.get(key(x, z)); if (!list) return 0;
    let h = 0;
    for (const run of list) {
      const dx = x - run.a[0], dz = z - run.a[1], s = dx * run.fx + dz * run.fz, lat = (dx * run.rx + dz * run.rz) * run.side;
      if (s < run.s0 || s > run.s1) continue;
      const inner = run.w / 2, outer = run.w / 2 + RELIEF.walk;
      if (lat < inner || lat > outer) continue;
      const across = Math.min(1, (lat - inner) / RELIEF.bevel), along = Math.min(1, (s - run.s0) / .6, (run.s1 - s) / .6);
      h = Math.max(h, RELIEF.kerb * Math.min(across, along));
    }
    return h;
  }
  return { runs, heightAt };
}
