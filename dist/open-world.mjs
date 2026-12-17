/* Claude (v110.113): Open Roads, an endless generated world (pure: no PlayCanvas, no DOM; the Node tests use it).
 *
 * Everything comes from a seed and world coordinates, so any place is the same every time you drive back to it, and
 * the world goes on in every direction:
 *  - Road network: one junction in every CELL x CELL square, jittered, joined to its four neighbours by curving roads.
 *    Every fourth row and column is a four-lane arterial; elsewhere two-lane country roads. A few country roads are
 *    left out (never two at one junction), so there are T junctions and long detours as well as crossroads.
 *  - Roads curve (a lateral meander that is zero, with zero slope, at both junctions, so roads leave a junction along
 *    the line to the next one) and follow the land: their height is the land's, smoothed, kept under 7% grade.
 *  - Land: rolling hills, broad valleys and occasional ridges (layered value noise). Near a road the land is levelled
 *    to it: flat shoulders, then a cutting or an embankment at about 1 in 1.6 back to the natural ground.
 *  - Scenery: forests (a low-frequency noise decides where), single trees in the fields, farmhouses by the roads, and
 *    the residents' garage beside the first road (you drive out of it at the start).
 * Coordinates: world metres (x, z); heading h faces (sin h, cos h). */
import { S, SURFACE } from './grove-raster.mjs';

export const OPEN = { CELL: 560, ARTERIAL: 4, GRADE: .07, SHOULDER: 6, SPACING: 3 };

const smooth = t => t * t * (3 - 2 * t);
let TREND_K = .58;   // scales the junction heights' relief (see trend())
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

export function makeOpenWorld(seed = 1) {
  const SEED = (seed * 2654435761) | 0;
  // integer hash -> [0, 1)
  const ih = (a, b, c = 0) => { let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ SEED) | 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  // value noise and fractal sums
  const vn = (x, z, k = 0) => { const xi = Math.floor(x), zi = Math.floor(z), fx = smooth(x - xi), fz = smooth(z - zi);
    return lerp(lerp(ih(xi, zi, k), ih(xi + 1, zi, k), fx), lerp(ih(xi, zi + 1, k), ih(xi + 1, zi + 1, k), fx), fz); };
  const fbm = (x, z, oct, k) => { let s = 0, a = .5, f = 1, n = 0; for (let o = 0; o < oct; o++) { s += a * vn(x * f, z * f, k + o * 17); n += a; a *= .5; f *= 2.03; } return s / n; };

  /* ------------------------------------------------------------------------------------------- the land */
  // natural ground height (before the roads level it)
  function ground(x, z) {
    const hills = (fbm(x / 1400, z / 1400, 4, 11) - .5) * 70;            // rolling hills, ±35 m
    const ridge = 1 - Math.abs(fbm(x / 2600, z / 2600, 3, 41) * 2 - 1);    // occasional ridges
    const high = smooth(clamp((fbm(x / 5200, z / 5200, 2, 71) - .52) * 4, 0, 1));   // where the land is high
    const bumps = (fbm(x / 160, z / 160, 2, 91) - .5) * 4;                  // small undulation
    return hills + high * ridge * ridge * 60 + bumps;
  }
  // the land's broad shape (no small detail): the junctions sit on it, so neighbouring junctions are never further
  // apart in height than a road at the grade limit can climb
  function trend(x, z) {
    const hills = (fbm(x / 1400, z / 1400, 2, 11) - .5) * 70 * .8;
    const ridge = 1 - Math.abs(vn(x / 2600, z / 2600, 41) * 2 - 1), high = smooth(clamp((fbm(x / 5200, z / 5200, 2, 71) - .52) * 4, 0, 1));
    return (hills + high * ridge * ridge * 60) * TREND_K;
  }
  const forest = (x, z) => fbm(x / 700, z / 700, 3, 131);                // > .56: woods
  const dryness = (x, z) => fbm(x / 3000, z / 3000, 2, 151);             // grass colour: green .. golden

  /* ------------------------------------------------------------------------------------------- the network */
  const C = OPEN.CELL, A = OPEN.ARTERIAL;
  const nodes = new Map();
  function node(i, j) {
    const k = i + ',' + j; let n = nodes.get(k); if (n) return n;
    const x = (i + .3 + .4 * ih(i, j, 1)) * C, z = (j + .3 + .4 * ih(i, j, 2)) * C;
    // the junction's height: the land's broad shape there
    const y = trend(x, z);
    n = { i, j, x, z, y }; nodes.set(k, n); return n;
  }
  const isArterial = (kind, i, j) => kind === 'h' ? ((j % A) + A) % A === 0 : ((i % A) + A) % A === 0;
  // a removable (country) road's hash; a junction drops at most one road: its lowest-hash removable one, if below .3
  const ehash = (kind, i, j) => ih(i, j, kind === 'h' ? 21 : 22);
  function nodeEdges(i, j) { return [['h', i, j], ['h', i - 1, j], ['v', i, j], ['v', i, j - 1]]; }
  function dropped(i, j) {
    if (i === 0 && j === 0) return null;   // the garage's junction keeps all four roads
    let best = null, bh = .3;
    for (const [k, a, b] of nodeEdges(i, j)) { if (isArterial(k, a, b)) continue; const h = ehash(k, a, b); if (h < bh) { bh = h; best = k + ':' + a + ',' + b; } }
    return best;
  }
  function exists(kind, i, j) {
    if (isArterial(kind, i, j)) return true;
    const key = kind + ':' + i + ',' + j, [i2, j2] = kind === 'h' ? [i + 1, j] : [i, j + 1];
    return !(dropped(i, j) === key && dropped(i2, j2) === key);
  }

  /* ------------------------------------------------------------------------------------------- road geometry */
  const BUCKET = 32, buckets = new Map(), edges = new Map(), cellsDone = new Set();
  const bkey = (x, z) => Math.floor(x / BUCKET) + ',' + Math.floor(z / BUCKET);
  function buildEdge(kind, i, j) {
    const key = kind + ':' + i + ',' + j; if (edges.has(key)) return edges.get(key);
    const a = node(i, j), b = kind === 'h' ? node(i + 1, j) : node(i, j + 1), art = isArterial(kind, i, j);
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
    // the meander: sin^2 envelope (zero offset and slope at both junctions) times a mix of two waves
    const amp = (art ? .05 : .13) * L, a1 = (ih(i, j, kind === 'h' ? 31 : 32) - .5) * 2, a2 = (ih(i, j, kind === 'h' ? 33 : 34) - .5) * 2, ph = ih(i, j, 35) * Math.PI * 2;
    const lat = t => { const e = Math.sin(Math.PI * t); return e * e * amp * (a1 + .45 * a2 * Math.sin(2 * Math.PI * t + ph)); };
    const n = Math.max(8, Math.ceil(L / OPEN.SPACING)), pts = [];
    for (let k = 0; k <= n; k++) { const t = k / n, o = lat(t); pts.push([a.x + dx * t + nx * o, a.z + dz * t + nz * o]); }
    const S2 = [0]; for (let k = 1; k <= n; k++) S2.push(S2[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    // height: the land under the road, smoothed over ±75 m, pinned to the junctions, at most GRADE either way
    const raw = pts.map(p => ground(p[0], p[1])), W = Math.round(75 / OPEN.SPACING), sm = raw.map((_, k) => { let s = 0, c = 0; for (let q = Math.max(0, k - W); q <= Math.min(n, k + W); q++) { s += raw[q]; c++; } return s / c; });
    const base = sm.map((v, k) => v - lerp(sm[0], sm[n], k / n) + lerp(a.y, b.y, k / n));   // the smoothed shape between the junction heights
    // grade: inside the cones from both junctions (never steeper than GRADE between them), then clamped step by step
    // forward and back so every 3 m step keeps to it; the junction heights stay exact unless the two are too far apart
    // the last FLAT metres at each end are level with the junction (the junction is one flat surface)
    const g = OPEN.GRADE, F = 10, Ln = S2[n], da = k => Math.max(0, S2[k] - F), db = k => Math.max(0, Ln - F - S2[k]);
    const y = base.map((v, k) => S2[k] <= F ? a.y : S2[k] >= Ln - F ? b.y : clamp(v, Math.max(a.y - g * da(k), b.y - g * db(k)), Math.min(a.y + g * da(k), b.y + g * db(k))));
    for (let k = 1; k <= n; k++) { const ds = S2[k] - S2[k - 1]; y[k] = clamp(y[k], y[k - 1] - g * ds, y[k - 1] + g * ds); }
    for (let k = n - 1; k >= 0; k--) { const ds = S2[k + 1] - S2[k]; y[k] = clamp(y[k], y[k + 1] - g * ds, y[k + 1] + g * ds); }
    const hw = art ? 7.2 : 3.9;                              // half width of the asphalt: four lanes / two lanes
    const e = { key, kind, i, j, a, b, art, hw, lanes: art ? 2 : 1, pts, S: S2, y, length: S2[n],
      x0: Math.min(...pts.map(p => p[0])) - hw, x1: Math.max(...pts.map(p => p[0])) + hw, z0: Math.min(...pts.map(p => p[1])) - hw, z1: Math.max(...pts.map(p => p[1])) + hw, houses: [] };
    edges.set(key, e);
    for (let k = 0; k < n; k++) { const mx = (pts[k][0] + pts[k + 1][0]) / 2, mz = (pts[k][1] + pts[k + 1][1]) / 2, bk = bkey(mx, mz); let l = buckets.get(bk); if (!l) buckets.set(bk, l = []); l.push(e, k); }
    // farmhouses: now and then, set back from a country road, facing it
    if (!art) for (const t of [.3, .68]) { if (ih(i, j, kind === 'h' ? 41 + t * 10 : 51 + t * 10) > .3) continue;
      const k = Math.round(t * n), side = ih(i, j, 61 + t * 10) < .5 ? 1 : -1, p = pts[k], q = pts[Math.min(n, k + 1)], h = Math.atan2(q[0] - p[0], q[1] - p[1]);
      const off = hw + 27, cx = p[0] - Math.cos(h) * off * side, cz = p[1] + Math.sin(h) * off * side;
      e.houses.push({ x: cx, z: cz, heading: h + (side > 0 ? -Math.PI / 2 : Math.PI / 2), w: 11 + ih(i, j, 71 + t) * 5, d: 8 + ih(i, j, 72 + t) * 3, y: y[k], barn: ih(i, j, 73 + t) < .35, seed: Math.floor(ih(i, j, 74 + t) * 1e6) }); }
    return e;
  }
  // every road that can come within reach of cell (ci, cj): those with a junction in the 3 x 3 cells round it
  function ensureCell(ci, cj) {
    const ck = ci + ',' + cj; if (cellsDone.has(ck)) return; cellsDone.add(ck);
    for (let i = ci - 2; i <= ci + 1; i++) for (let j = cj - 2; j <= cj + 1; j++) for (const k of ['h', 'v']) if (exists(k, i, j)) buildEdge(k, i, j);
  }
  const ensure = (x, z) => ensureCell(Math.floor(x / C), Math.floor(z / C));

  /* ------------------------------------------------------------------------------------------- the garage */
  // beside the first arterial road east of junction (0, 0), 45 m along it, set back on its right, door facing it
  const garage = (() => {
    const e = buildEdge('h', 0, 0), k = Math.round(45 / OPEN.SPACING), p = e.pts[k], q = e.pts[k + 1], h = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const rx = -Math.cos(h), rz = Math.sin(h), set = e.hw + 26, door = { x: p[0] + rx * (set - 7), z: p[1] + rz * (set - 7) };
    const out = Math.atan2(p[0] - door.x, p[1] - door.z);   // from the door toward the road
    return { x: p[0] + rx * set, z: p[1] + rz * set, y: e.y[k], heading: out, w: 22, d: 14, door: { ...door, heading: out },
      drive: [[door.x, door.z], [p[0] + rx * (e.hw - .2), p[1] + rz * (e.hw - .2)]], road: { x: p[0], z: p[1], heading: h } };
  })();
  // out of the garage: on the drive, a few metres in front of the door, facing the road
  const spawn = { x: garage.door.x + Math.sin(garage.door.heading) * 4, z: garage.door.z + Math.cos(garage.door.heading) * 4, heading: garage.door.heading };

  /* ------------------------------------------------------------------------------------------- queries */
  // the nearest road centre-line point within R: { e, k, t, d, y, hw, x, z, heading }
  function nearest(x, z, R = 64) {
    ensure(x, z); ensure(x + R, z); ensure(x - R, z); ensure(x, z + R); ensure(x, z - R);
    let best = null, bd = R * R;
    const b0x = Math.floor((x - R) / BUCKET), b1x = Math.floor((x + R) / BUCKET), b0z = Math.floor((z - R) / BUCKET), b1z = Math.floor((z + R) / BUCKET);
    for (let bx = b0x; bx <= b1x; bx++) for (let bz = b0z; bz <= b1z; bz++) {
      const l = buckets.get(bx + ',' + bz); if (!l) continue;
      for (let q = 0; q < l.length; q += 2) { const e = l[q], k = l[q + 1], p = e.pts[k], r = e.pts[k + 1];
        const sx = r[0] - p[0], sz = r[1] - p[1], L2 = sx * sx + sz * sz, t = clamp(((x - p[0]) * sx + (z - p[1]) * sz) / L2, 0, 1);
        const px = p[0] + sx * t, pz = p[1] + sz * t, d2 = (x - px) ** 2 + (z - pz) ** 2;
        if (d2 < bd) { bd = d2; best = { e, k, t, x: px, z: pz }; } }
    }
    if (!best) return null;
    const { e, k, t } = best; best.d = Math.sqrt(bd); best.y = lerp(e.y[k], e.y[k + 1], t); best.hw = e.hw;
    best.heading = Math.atan2(e.pts[k + 1][0] - e.pts[k][0], e.pts[k + 1][1] - e.pts[k][1]);
    return best;
  }
  // every road with influence at (x, z) (for the levelling), each once: its nearest point
  function influences(x, z, R = 84) {
    ensure(x, z); const seen = new Map();
    const b0x = Math.floor((x - R) / BUCKET), b1x = Math.floor((x + R) / BUCKET), b0z = Math.floor((z - R) / BUCKET), b1z = Math.floor((z + R) / BUCKET);
    for (let bx = b0x; bx <= b1x; bx++) for (let bz = b0z; bz <= b1z; bz++) {
      const l = buckets.get(bx + ',' + bz); if (!l) continue;
      for (let q = 0; q < l.length; q += 2) { const e = l[q], k = l[q + 1], p = e.pts[k], r = e.pts[k + 1];
        const sx = r[0] - p[0], sz = r[1] - p[1], L2 = sx * sx + sz * sz, t = clamp(((x - p[0]) * sx + (z - p[1]) * sz) / L2, 0, 1);
        const d = Math.hypot(x - p[0] - sx * t, z - p[1] - sz * t), cur = seen.get(e);
        if (!cur || d < cur.d) seen.set(e, { e, d, y: lerp(e.y[k], e.y[k + 1], t) }); }
    }
    return [...seen.values()];
  }
  // flat pads (the garage, farmhouses): { x, z, r, y }
  const padsNear = (x, z) => {
    const out = [];
    if (Math.hypot(x - garage.x, z - garage.z) < 70) out.push({ x: garage.x, z: garage.z, r: 24, y: garage.y });
    for (const e of edgesIn(x - 60, z - 60, x + 60, z + 60)) for (const h of e.houses) if (Math.hypot(x - h.x, z - h.z) < 50) out.push({ x: h.x, z: h.z, r: 12, y: h.y });
    return out;
  };
  // the levelled ground (the road surface on the asphalt)
  function heightAt(x, z) {
    const near = influences(x, z), g0 = ground(x, z);
    let on = null; for (const r of near) if (r.d <= r.e.hw + OPEN.SHOULDER && (!on || r.d < on.d)) on = r;
    let h;
    if (on) h = on.y;
    else {
      // each road pulls the ground toward its own height, fully at its shoulder, not at all one slope-length out;
      // where several pull (a junction, two roads close together) they share it (continuous everywhere)
      let sum = 0, wsum = 0;
      for (const r of near) { const flat = r.e.hw + OPEN.SHOULDER, span = clamp(Math.abs(g0 - r.y) * 2.2, 10, 64), w = 1 - smooth(clamp((r.d - flat) / span, 0, 1)); if (w > 0) { sum += w * r.y; wsum += w; } }
      h = wsum <= 1 ? g0 + sum - wsum * g0 : sum / wsum;
    }
    if (!on) for (const p of padsNear(x, z)) { const d = Math.hypot(x - p.x, z - p.z), w = 1 - smooth(clamp((d - p.r) / 10, 0, 1)); if (w > 0) h = lerp(h, p.y, w); }
    return h;
  }
  /* heights for a whole grid (a terrain tile): (n + 1) x (n + 1) points from (x0, z0), step size / n. The same sums as
   * heightAt, but each road's segments near the tile are gathered once. Also returns, per point, the distance to the
   * nearest asphalt edge (negative on the road), for the renderer's colours and for keeping the ground under the road. */
  function heightGrid(x0, z0, size, n) {
    const R = 84, step = size / n, segs = [];
    for (const e of edgesIn(x0 - R, z0 - R, x0 + size + R, z0 + size + R))
      for (let k = 0; k < e.pts.length - 1; k++) { const p = e.pts[k], q = e.pts[k + 1];
        if (Math.max(p[0], q[0]) < x0 - R || Math.min(p[0], q[0]) > x0 + size + R || Math.max(p[1], q[1]) < z0 - R || Math.min(p[1], q[1]) > z0 + size + R) continue;
        segs.push(e, k); }
    const pads = []; if (Math.hypot(x0 + size / 2 - garage.x, z0 + size / 2 - garage.z) < size + 60) pads.push({ x: garage.x, z: garage.z, r: 24, y: garage.y });
    for (const e of edgesIn(x0 - 40, z0 - 40, x0 + size + 40, z0 + size + 40)) for (const h of e.houses) pads.push({ x: h.x, z: h.z, r: 12, y: h.y });
    const H = new Float32Array((n + 1) * (n + 1)), D = new Float32Array((n + 1) * (n + 1)), per = new Map();
    let row = [];
    for (let jz = 0; jz <= n; jz++) for (let ix = 0; ix <= n; ix++) {
      const x = x0 + ix * step, z = z0 + jz * step, g0 = ground(x, z); per.clear();
      if (ix === 0) { row = []; for (let q = 0; q < segs.length; q += 2) { const p = segs[q].pts[segs[q + 1]], r = segs[q].pts[segs[q + 1] + 1]; if (Math.min(p[1], r[1]) - R <= z && Math.max(p[1], r[1]) + R >= z) row.push(segs[q], segs[q + 1]); } }
      for (let q = 0; q < row.length; q += 2) { const e = row[q], k = row[q + 1], p = e.pts[k], r = e.pts[k + 1];
        if (p[0] - x > R && r[0] - x > R || x - p[0] > R && x - r[0] > R) continue;
        const sx = r[0] - p[0], sz = r[1] - p[1], L2 = sx * sx + sz * sz, t = clamp(((x - p[0]) * sx + (z - p[1]) * sz) / L2, 0, 1);
        const dx = x - p[0] - sx * t, dz = z - p[1] - sz * t, d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
        const cur = per.get(e); if (!cur || d2 < cur.d2) per.set(e, { d2, y: lerp(e.y[k], e.y[k + 1], t), hw: e.hw }); }
      let on = null, edge = 1e9, sum = 0, wsum = 0;
      for (const r of per.values()) { const d = Math.sqrt(r.d2); edge = Math.min(edge, d - r.hw); if (d <= r.hw + OPEN.SHOULDER && (!on || d < on.d)) on = { d, y: r.y };
        const span = clamp(Math.abs(g0 - r.y) * 2.2, 10, 64), w = 1 - smooth(clamp((d - r.hw - OPEN.SHOULDER) / span, 0, 1)); if (w > 0) { sum += w * r.y; wsum += w; } }
      let h = on ? on.y : wsum <= 1 ? g0 + sum - wsum * g0 : sum / wsum;
      if (!on) for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z), w = 1 - smooth(clamp((d - p.r) / 10, 0, 1)); if (w > 0) h = lerp(h, p.y, w); }
      H[jz * (n + 1) + ix] = h; D[jz * (n + 1) + ix] = edge;
    }
    return { H, D };
  }
  const grade = (x, z, h) => (heightAt(x + Math.sin(h), z + Math.cos(h)) - heightAt(x - Math.sin(h), z - Math.cos(h))) / 2;
  // the surface under a point: asphalt, the gravel shoulder (kerb grip), the garage forecourt and drive, grass
  // the surface under a point: asphalt (any road's, or a junction's disc), the garage drive, the gravel shoulder, grass.
  // Measured to the nearest asphalt EDGE, so a wide road's outer lane at a junction with a narrow one reads asphalt.
  function surfaceAt(x, z) {
    const n = nearestEdge(x, z, 24);
    if ((n && n.d <= n.hw) || inJunction(x, z)) return SURFACE[S.ROAD];
    if (onDrive(x, z)) return SURFACE[S.PAVE];
    if (n && n.d <= n.hw + 1.4) return SURFACE[S.KERB];
    return SURFACE[S.GRASS];
  }
  // within a junction's asphalt disc (radius: its widest road's half width + 1.6, as drawn)
  function inJunction(x, z) {
    const ci = Math.floor(x / C), cj = Math.floor(z / C);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const n = node(i, j), d = Math.hypot(x - n.x, z - n.z); if (d > 9) continue;
      const art = nodeEdges(i, j).some(([k, a, b]) => isArterial(k, a, b) && exists(k, a, b));
      if (d <= (art ? 7.2 : 3.9) + 1.6) return true;
    }
    return false;
  }
  // the road whose asphalt edge is nearest (d - hw smallest): { d, hw, e, ... } as nearest()
  function nearestEdge(x, z, R) {
    ensure(x, z); let best = null, bm = R;
    const b0x = Math.floor((x - R) / BUCKET), b1x = Math.floor((x + R) / BUCKET), b0z = Math.floor((z - R) / BUCKET), b1z = Math.floor((z + R) / BUCKET);
    for (let bx = b0x; bx <= b1x; bx++) for (let bz = b0z; bz <= b1z; bz++) {
      const l = buckets.get(bx + ',' + bz); if (!l) continue;
      for (let q = 0; q < l.length; q += 2) { const e = l[q], k = l[q + 1], p = e.pts[k], r = e.pts[k + 1];
        const sx = r[0] - p[0], sz = r[1] - p[1], L2 = sx * sx + sz * sz, t = clamp(((x - p[0]) * sx + (z - p[1]) * sz) / L2, 0, 1);
        const d = Math.hypot(x - p[0] - sx * t, z - p[1] - sz * t), m = d - e.hw;
        if (m < bm) { bm = m; best = { e, k, t, d, hw: e.hw }; } }
    }
    return best;
  }
  function onDrive(x, z) {
    const [a, b] = garage.drive, sx = b[0] - a[0], sz = b[1] - a[1], L2 = sx * sx + sz * sz, t = clamp(((x - a[0]) * sx + (z - a[1]) * sz) / L2, -.15, 1);
    return Math.hypot(x - a[0] - sx * t, z - a[1] - sz * t) < 3.4 || Math.hypot(x - garage.door.x, z - garage.door.z) < 6;
  }
  // roads whose bounds meet a rectangle
  function edgesIn(x0, z0, x1, z1) {
    for (let ci = Math.floor(x0 / C); ci <= Math.floor(x1 / C); ci++) for (let cj = Math.floor(z0 / C); cj <= Math.floor(z1 / C); cj++) ensureCell(ci, cj);
    const out = []; for (const e of edges.values()) if (e.x1 >= x0 && e.x0 <= x1 && e.z1 >= z0 && e.z0 <= z1) out.push(e);
    return out;
  }
  // junctions in a rectangle, with the roads that meet there
  function junctionsIn(x0, z0, x1, z1) {
    const out = [];
    for (let i = Math.floor(x0 / C) - 1; i <= Math.floor(x1 / C) + 1; i++) for (let j = Math.floor(z0 / C) - 1; j <= Math.floor(z1 / C) + 1; j++) {
      const n = node(i, j); if (n.x < x0 || n.x > x1 || n.z < z0 || n.z > z1) continue;
      const roads = nodeEdges(i, j).filter(([k, a, b]) => exists(k, a, b)).map(([k, a, b]) => buildEdge(k, a, b));
      out.push({ ...n, roads, hw: Math.max(...roads.map(e => e.hw)) });
    }
    return out;
  }
  // trees in a square tile: forests where the woods noise is high, a few field trees elsewhere; clear of roads, the
  // drive and buildings
  function treesIn(x0, z0, size) {
    const out = [], ti = Math.round(x0 / size), tj = Math.round(z0 / size), n = 240;
    const houses = edgesIn(x0 - 30, z0 - 30, x0 + size + 30, z0 + size + 30).flatMap(e => e.houses);
    for (let k = 0; k < n; k++) {
      const x = x0 + ih(ti, tj, 1000 + k) * size, z = z0 + ih(ti, tj, 2000 + k) * size, f = forest(x, z);
      const keep = f > .56 ? ih(ti, tj, 3000 + k) < .85 : ih(ti, tj, 3000 + k) < .04;
      if (!keep) continue;
      const r = nearest(x, z, 20); if (r && r.d < r.hw + 7) continue;
      if (Math.hypot(x - garage.x, z - garage.z) < 34 || onDrive(x, z)) continue;
      if (houses.some(h => Math.hypot(x - h.x, z - h.z) < 15)) continue;
      const conifer = (f > .62 ? .7 : .25) > ih(ti, tj, 4000 + k);
      out.push({ x, z, kind: conifer ? 'pine' : 'tree', s: .8 + ih(ti, tj, 5000 + k) * .55, seed: Math.floor(ih(ti, tj, 6000 + k) * 1e6) });
    }
    return out;
  }
  // forget roads far from (x, z) (the world is regenerated, identically, if you come back)
  function forget(x, z, keep = 2600) {
    for (const [k, e] of edges) if (Math.hypot((e.a.x + e.b.x) / 2 - x, (e.a.z + e.b.z) / 2 - z) > keep && k !== 'h:0,0') edges.delete(k);
    for (const [k, l] of buckets) { const f = []; for (let q = 0; q < l.length; q += 2) if (edges.get(l[q].key) === l[q]) f.push(l[q], l[q + 1]); if (f.length) buckets.set(k, f); else buckets.delete(k); }
    for (const ck of [...cellsDone]) { const [ci, cj] = ck.split(',').map(Number); if (Math.hypot((ci + .5) * C - x, (cj + .5) * C - z) > keep - C) cellsDone.delete(ck); }
    for (const [k, n] of nodes) if (Math.hypot(n.x - x, n.z - z) > keep + C) nodes.delete(k);
  }
  // the roads that meet at a junction (for traffic choosing its next road)
  const roadsAt = n => nodeEdges(n.i, n.j).filter(([k, a, b]) => exists(k, a, b)).map(([k, a, b]) => buildEdge(k, a, b));
  return { seed, roadsAt, inJunction, nearestEdge, heightGrid, ground, forest, dryness, node, exists, isArterial, buildEdge, edgesIn, junctionsIn, nearest, heightAt, grade, surfaceAt, onDrive, treesIn, forget,
    garage, spawn, stats: () => ({ edges: edges.size, buckets: buckets.size, nodes: nodes.size }) };
}
