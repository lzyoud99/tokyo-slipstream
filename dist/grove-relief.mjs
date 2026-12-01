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
import { continuations, MAIN as MAJOR } from './grove-streets.mjs';
export const RELIEF = { kerb: .13, bevel: .05, walk: 1.9, step: 1.5 };
/* v110.82: where a run starts and ends at a distance `lat` from the middle of the road. Runs that meet at a bend share a
 * mitred joint (m0, m1: how fast each end moves with lat), so the sidewalk turns the corner in one piece: no overlap on
 * the inside, no gap or false curb cut on the outside. j0, j1: that end is joined to another run (no ramp down). */
export const runSpan = (run, lat) => [run.s0 - (run.m0 || 0) * lat, run.s1 + (run.m1 || 0) * lat];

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
  // v110.82: the paved corners of the I-95 entrances
  for (const m of design.i95.mouths) for (const q of m.polys.slice(0, 2)) addB([...q, q[0]], .4, 'mouth');
  const cont = continuations(data.roads).map(s => new Set([...s].map(i => 'r' + i)));   // pieces of the same street do not cut each other's curbs
  const cul = raster.culdesacs || [];
  const blocked = (p, own, same) => {
    if (cul.some(c => Math.hypot(c.x - p[0], c.z - p[1]) < c.r + 2.5)) return true;
    const cx = Math.floor(p[0] / G), cz = Math.floor(p[1] / G);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of blockers.get((cx + dx) + ',' + (cz + dz)) || []) if (s.id !== own && !same.has(s.id) && segD(p, s) < s.half) return true;
    return false;
  };
  // the raised runs: per main-street segment and side, the stretches where the whole sidewalk band is clear
  let runs = [];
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
            const c = raster.at(p[0], p[1]); return c !== 6 && c !== 7 && c !== 0 && c !== 9 && !blocked(p, 'r' + ri, cont[ri]);   // not water, building, outside, barrier
          });
          if (ok && s0 === null) s0 = s;
          if (!ok && s0 !== null) { if (s - s0 > 2.5) runs.push({ a, b, w: r.w, side, s0, s1: s, L, fx, fz, rx, rz }); s0 = null; }
        }
      }
    }
  });
  /* v110.82: join the runs that meet at a bend, then cut away anything that still lands on another run or on a road.
   * Cutting can undo a joint, so repeat until nothing changes. */
  const at = (r, s, lat) => [r.a[0] + r.fx * s + r.rx * lat * r.side, r.a[1] + r.fz * s + r.rz * lat * r.side];
  const far = RELIEF.walk;
  const join = () => {
    const ends = new Map();
    for (const r of runs) {
      r.m0 = r.m1 = 0; r.j0 = r.j1 = false;
      for (const e of [0, 1]) {
        if (e ? r.s1 < r.L - .01 : r.s0 > .01) continue;
        const v = e ? r.b : r.a, k = v[0].toFixed(1) + ',' + v[1].toFixed(1); if (!ends.has(k)) ends.set(k, []);
        ends.get(k).push({ r, e, o: e ? [r.fx, r.fz] : [-r.fx, -r.fz], n: [r.rx * r.side, r.rz * r.side] });
      }
    }
    for (const list of ends.values()) {
      const fits = (a, b) => a.r !== b.r && Math.abs(a.r.w - b.r.w) < .1 && -(a.o[0] * b.o[0] + a.o[1] * b.o[1]) > .64 && a.n[0] * b.n[0] + a.n[1] * b.n[1] > .6;
      for (const a of list) {
        const f = list.filter(b => fits(a, b)); if (f.length !== 1 || list.filter(b => fits(f[0], b)).length !== 1) continue;
        const b = f[0], c = -(a.o[0] * b.o[0] + a.o[1] * b.o[1]), half = Math.acos(Math.min(1, c)) / 2;
        // the next piece turns towards this sidewalk: the inside of the bend, where both get shorter
        const m = Math.tan(half) * (-b.o[0] * a.n[0] - b.o[1] * a.n[1] > 0 ? -1 : 1), reach = Math.abs(m) * (a.r.w / 2 + far);
        if (m < 0 && [a, b].some(q => q.r.s1 - q.r.s0 < reach * 2 + 1.5)) continue;
        if (a.e) { a.r.m1 = m; a.r.j1 = true; } else { a.r.m0 = m; a.r.j0 = true; }
      }
    }
  };
  const cells = (r, fn) => { const ks = new Set(); for (const lat of [r.w / 2, r.w / 2 + far / 2, r.w / 2 + far]) { const [a, b] = runSpan(r, lat); for (let s = a; s < b + 2; s += 2) { const p = at(r, Math.min(s, b), lat); ks.add(key(p[0], p[1])); } } for (const k of ks) fn(k); };
  const inside = (r, p, gap) => { const dx = p[0] - r.a[0], dz = p[1] - r.a[1], lat = (dx * r.rx + dz * r.rz) * r.side; if (lat < r.w / 2 - gap || lat > r.w / 2 + far + gap) return false;
    const s = dx * r.fx + dz * r.fz, [a, b] = runSpan(r, lat); return s > a - gap && s < b + gap; };
  const onRoad = p => { const cx = Math.floor(p[0] / G), cz = Math.floor(p[1] / G);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of blockers.get((cx + dx) + ',' + (cz + dz)) || []) if (s.id[0] === 'r' && segD(p, s) < s.half - .21) return true;
    return false; };
  for (let pass = 0; pass < 8; pass++) {
    join();
    const kept = new Map(), next = []; let changed = false;
    for (const r of [...runs].sort((a, b) => (b.s1 - b.s0) - (a.s1 - a.s0))) {
      const lats = [0, .03, .3, .6, 1, 1.4, 1.7, far - .03, far].map(o => r.w / 2 + o), lo = Math.min(...lats.map(l => runSpan(r, l)[0])), hi = Math.max(...lats.map(l => runSpan(r, l)[1]));
      const bad = s => lats.some(l => { const [a, b] = runSpan(r, l); if (s < a - .001 || s > b + .001) return false; const p = at(r, s, l);
        return (!clear && onRoad(p)) || (kept.get(key(p[0], p[1])) || []).some(q => inside(q, p, -.01)); });
      // the roads do not move: a piece already found clear of them is only checked against the other pieces again
      const shape = [r.s0, r.s1, r.m0, r.m1].join(), clear = r.clear === shape;
      const n = Math.max(1, Math.ceil((hi - lo) / .2)), pieces = []; let from = null, hit = false;
      for (let k = 0; k <= n; k++) { const s = lo + (hi - lo) * k / n, b = bad(s); hit = hit || b;
        if (!b && from === null) from = s; if ((b || k === n) && from !== null) { pieces.push([from, b ? s - (hi - lo) / n : s]); from = null; } }
      if (!hit) r.clear = shape;
      let mine = [r];
      if (hit) { changed = true; mine = pieces.map(([a, b]) => ({ ...r, s0: a <= lo + .01 ? r.s0 : Math.max(r.s0, a + .1), s1: b >= hi - .01 ? r.s1 : Math.min(r.s1, b - .1), m0: a <= lo + .01 ? r.m0 : 0, m1: b >= hi - .01 ? r.m1 : 0, j0: a <= lo + .01 && r.j0, j1: b >= hi - .01 && r.j1 })).filter(q => q.s1 - q.s0 > 2.5); }
      for (const q of mine) { next.push(q); cells(q, k => { if (!kept.has(k)) kept.set(k, []); kept.get(k).push(q); }); }
    }
    runs = next;
    if (!changed) break;
  }
  const runGrid = new Map();
  for (const run of runs) cells(run, k => { if (!runGrid.has(k)) runGrid.set(k, []); runGrid.get(k).push(run); });
  /* height of the ground under (x, z): the sidewalk top inside a run, a bevelled kerb face at its road edge, the
   * road (0) elsewhere; the run ends are bevelled too (a curb cut ramps down over 0.6 m) */
  function heightAt(x, z) {
    const list = runGrid.get(key(x, z)); if (!list) return 0;
    let h = 0;
    for (const run of list) {
      const dx = x - run.a[0], dz = z - run.a[1], s = dx * run.fx + dz * run.fz, lat = (dx * run.rx + dz * run.rz) * run.side;
      const inner = run.w / 2, outer = run.w / 2 + RELIEF.walk;
      if (lat < inner || lat > outer) continue;
      const [from, to] = runSpan(run, lat);
      if (s < from || s > to) continue;
      const across = Math.min(1, (lat - inner) / RELIEF.bevel), along = Math.min(1, run.j0 ? 1 : (s - from) / .6, run.j1 ? 1 : (to - s) / .6);
      h = Math.max(h, RELIEF.kerb * Math.min(across, along));
    }
    return h;
  }
  return { runs, heightAt };
}
