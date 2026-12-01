/* Claude: ground relief for the Coconut Grove sandbox (pure JS: the page draws it, the physics drives on it, the Node
 * tests check it). The map was flat paint; v110.39 gives it the heights a wheel should feel, and draws exactly the same
 * shapes so nothing is felt that cannot be seen:
 *   - v110.83: every street, large or small, and every turning circle gets raised sidewalks, 0.13 m, from the road
 *     edge out 1.9 m, with a bevelled kerb face at the road edge (before, only main streets did). Service roads get
 *     the kerb alone (run.walk, 0.4 m), beside grass only, so car parks stay open;
 *   - curb cuts: the sidewalk drops to the road where another street, a driveway, an access lane or I-95 meets it
 *     (the same junction rule the lane markings use), so every junction and driveway stays flush;
 *   - the marked parking bays on the small streets (grove-traffic.mjs) are flush: the sidewalk stops for each one.
 * heightAt(x, z) is the ground height under a tyre; runs (the raised stretches, per street side) feed the renderer.
 * Heading convention: forward = (sin h, cos h); the right of travel is (-cos h, sin h). */
import { continuations } from './grove-streets.mjs';
import { BAY, parkingBays } from './grove-traffic.mjs';
export const RELIEF = { kerb: .13, bevel: .05, walk: 1.9, service: .4, step: 1.5, circle: 20 };   // circle: the sides of a turning circle
export const circleRing = c => Array.from({ length: RELIEF.circle + 1 }, (_, k) => { const a = (k % RELIEF.circle) / RELIEF.circle * Math.PI * 2; return [c.x + Math.sin(a) * c.r, c.z + Math.cos(a) * c.r]; });
/* v110.82: where a run starts and ends at a distance `lat` from the middle of the road. Runs that meet at a bend share a
 * mitred joint (m0, m1: how fast each end moves with lat), so the sidewalk turns the corner in one piece: no overlap on
 * the inside, no gap or false curb cut on the outside. j0, j1: that end is joined to another run (no ramp down). */
export const runSpan = (run, lat) => [run.s0 - (run.m0 || 0) * lat, run.s1 + (run.m1 || 0) * lat];

export function buildRelief(data, design, raster, bays = parkingBays(data, raster, design)) {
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
  for (const q of bays) { const f = [q.b[0] - q.a[0], q.b[1] - q.a[1]], l = Math.hypot(...f), k = BAY.depth / 2, P = t => [q.a[0] + f[0] * t / l + q.out[0] * k, q.a[1] + f[1] * t / l + q.out[1] * k]; addB([P(.3), P(l - .3)], k + .3, 'bay');   /* a little past each end, where the curb ramps down */ }
  const cul = raster.culdesacs || [];
  const blocked = (p, own, same) => {
    if (cul.some(c => c !== own && Math.hypot(c.x - p[0], c.z - p[1]) < c.r + (own.r ? .1 : RELIEF.walk + .3))) return true;
    const cx = Math.floor(p[0] / G), cz = Math.floor(p[1] / G);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of blockers.get((cx + dx) + ',' + (cz + dz)) || []) if (s.id !== own && !same.has(s.id) && segD(p, s) < s.half) return true;
    return false;
  };
  // the raised runs: per main-street segment and side, the stretches where the whole sidewalk band is clear
  let runs = [];
  const edge = (pts, w, sides, own, same, walk, grass, shortest) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < Math.min(2, shortest)) continue;
      const fx = (b[0] - a[0]) / L, fz = (b[1] - a[1]) / L, rx = -fz, rz = fx;                // right of travel
      for (const side of sides) {
        const n = Math.max(1, Math.round(L / RELIEF.step)); let s0 = null;
        for (let k = 0; k <= n; k++) {
          const s = L * k / n, ok = k < n && [Math.min(.3, walk / 2), walk / 2, walk - .1].every(o => {
            const p = [a[0] + fx * (s + L / n / 2) + rx * (w / 2 + o) * side, a[1] + fz * (s + L / n / 2) + rz * (w / 2 + o) * side];
            const c = raster.at(p[0], p[1]); return c !== 6 && c !== 7 && c !== 0 && c !== 9 && !blocked(p, own, same);   // not water, building, outside, barrier
          }) && (!grass || (q => q === 1 || q === 12)(raster.at(a[0] + fx * (s + L / n / 2) + rx * (w / 2 + 1.3) * side, a[1] + fz * (s + L / n / 2) + rz * (w / 2 + 1.3) * side)));
          if (ok && s0 === null) s0 = s;
          if (!ok && s0 !== null) { if (s - s0 > shortest) runs.push({ a, b, w, side, s0, s1: s, L, fx, fz, rx, rz, walk, shortest }); s0 = null; }
        }
      }
    }
  };
  data.roads.forEach((r, ri) => { const lane = r.c === 'service' || r.c === 'track' || r.c === 'construction'; edge(r.p, r.w, [1, -1], 'r' + ri, cont[ri], lane ? RELIEF.service : RELIEF.walk, lane, 2.5); });
  // round each turning circle, on whichever side of its ring is the outside
  for (const c of cul) { const ring = circleRing(c), a = ring[0], b = ring[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), o = (a[0] - c.x) * -(b[1] - a[1]) / l + (a[1] - c.z) * (b[0] - a[0]) / l; edge(ring, 0, [o > 0 ? 1 : -1], c, new Set(), RELIEF.walk, false, 1.2); }
  /* v110.82: join the runs that meet at a bend, then cut away anything that still lands on another run or on a road.
   * Cutting can undo a joint, so repeat until nothing changes. */
  const at = (r, s, lat) => [r.a[0] + r.fx * s + r.rx * lat * r.side, r.a[1] + r.fz * s + r.rz * lat * r.side];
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
      const fits = (a, b) => a.r !== b.r && Math.abs(a.r.w - b.r.w) < .1 && a.r.walk === b.r.walk && -(a.o[0] * b.o[0] + a.o[1] * b.o[1]) > .64 && a.n[0] * b.n[0] + a.n[1] * b.n[1] > .6;
      for (const a of list) {
        const f = list.filter(b => fits(a, b)); if (f.length !== 1 || list.filter(b => fits(f[0], b)).length !== 1) continue;
        const b = f[0], c = -(a.o[0] * b.o[0] + a.o[1] * b.o[1]), half = Math.acos(Math.min(1, c)) / 2;
        // the next piece turns towards this sidewalk: the inside of the bend, where both get shorter
        const m = Math.tan(half) * (-b.o[0] * a.n[0] - b.o[1] * a.n[1] > 0 ? -1 : 1), reach = Math.abs(m) * (a.r.w / 2 + a.r.walk);
        if (m < 0 && [a, b].some(q => q.r.s1 - q.r.s0 < reach * 2 + 1.5)) continue;
        if (a.e) { a.r.m1 = m; a.r.j1 = true; } else { a.r.m0 = m; a.r.j0 = true; }
      }
    }
  };
  // every grid square a run touches: points at most 1 m apart, each with the squares 1 m round it, so no corner is missed
  const cells = (r, fn) => { const ks = new Set(); for (const lat of [r.w / 2, r.w / 2 + r.walk / 2, r.w / 2 + r.walk]) { const [a, b] = runSpan(r, lat); for (let s = a; s < b + 1; s += 1) { const p = at(r, Math.min(s, b), lat); for (const dx of [-1, 1]) for (const dz of [-1, 1]) ks.add(key(p[0] + dx, p[1] + dz)); } } for (const k of ks) fn(k); };
  const inside = (r, p, gap) => { const dx = p[0] - r.a[0], dz = p[1] - r.a[1], lat = (dx * r.rx + dz * r.rz) * r.side; if (lat < r.w / 2 - gap || lat > r.w / 2 + r.walk + gap) return false;
    const s = dx * r.fx + dz * r.fz, [a, b] = runSpan(r, lat); return s > a - gap && s < b + gap; };
  const onRoad = p => { const cx = Math.floor(p[0] / G), cz = Math.floor(p[1] / G);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of blockers.get((cx + dx) + ',' + (cz + dz)) || []) if (s.id[0] === 'r' && segD(p, s) < s.half - .21) return true;
    return false; };
  for (let pass = 0; pass < 8; pass++) {
    join();
    const kept = new Map(), next = []; let changed = false;
    for (const r of [...runs].sort((a, b) => (b.s1 - b.s0) - (a.s1 - a.s0))) {
      const lats = [...[0, .03, .3, .6, 1, 1.4, 1.7].filter(o => o < r.walk - .03), r.walk - .03, r.walk].map(o => r.w / 2 + o), lo = Math.min(...lats.map(l => runSpan(r, l)[0])), hi = Math.max(...lats.map(l => runSpan(r, l)[1]));
      const bad = s => lats.some(l => { const [a, b] = runSpan(r, l); if (s < a - .001 || s > b + .001) return false; const p = at(r, s, l);
        return (!clear && onRoad(p)) || (kept.get(key(p[0], p[1])) || []).some(q => inside(q, p, -.01)); });
      // the roads do not move: a piece already found clear of them is only checked against the other pieces again
      const shape = [r.s0, r.s1, r.m0, r.m1].join(), clear = r.clear === shape;
      const n = Math.max(1, Math.ceil((hi - lo) / .2)), pieces = []; let from = null, hit = false;
      for (let k = 0; k <= n; k++) { const s = lo + (hi - lo) * k / n, b = bad(s); hit = hit || b;
        if (!b && from === null) from = s; if ((b || k === n) && from !== null) { pieces.push([from, b ? s - (hi - lo) / n : s]); from = null; } }
      if (!hit) r.clear = shape;
      let mine = [r];
      if (hit) { changed = true; mine = pieces.map(([a, b]) => ({ ...r, s0: a <= lo + .01 ? r.s0 : Math.max(r.s0, a + .1), s1: b >= hi - .01 ? r.s1 : Math.min(r.s1, b - .1), m0: a <= lo + .01 ? r.m0 : 0, m1: b >= hi - .01 ? r.m1 : 0, j0: a <= lo + .01 && r.j0, j1: b >= hi - .01 && r.j1 })).filter(q => q.s1 - q.s0 > q.shortest); }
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
      const inner = run.w / 2, outer = run.w / 2 + run.walk;
      if (lat < inner || lat > outer) continue;
      const [from, to] = runSpan(run, lat);
      if (s < from || s > to) continue;
      const across = Math.min(1, (lat - inner) / RELIEF.bevel), along = Math.min(1, run.j0 ? 1 : (s - from) / .6, run.j1 ? 1 : (to - s) / .6);
      h = Math.max(h, RELIEF.kerb * Math.min(across, along));
    }
    return h;
  }
  return { runs, bays, heightAt };
}
