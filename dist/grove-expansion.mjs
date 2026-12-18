/* Claude (v110.115): the Grove expansion, a generated continuation of subtropical Miami beyond the authored Coconut
 * Grove map. Pure (no PlayCanvas, no DOM): the page, the renderer and the Node tests all ask it the same questions.
 *
 * WHERE: on land the authored map does not cover (its raster says OUT, or beyond the raster) and not in the bay
 * (east of a coastline that continues the authored shore north and south). Kept clear of I-95 and its stubs, the
 * airport and the runway with its extension, and a margin round the authored district.
 *
 * THE NETWORK (designed before any scenery):
 *  - A lattice of junctions, one per CELL x CELL square, jittered and on a gently warped grid (alignment drifts
 *    across districts). Lattice roads are straight. Every 4th line is a four-lane arterial (double yellow median, two
 *    lanes each way), every 2nd a two-lane avenue with parking and storefronts, the rest two-lane collector streets.
 *  - The three connections (grove-links.mjs) are fixed inputs: a gate road leaves each seam straight on its measured
 *    heading, width and lanes, at the authored ground height, then curves to the nearest lattice junction ahead.
 *  - Inside each lattice cell ("quad"): local residential streets on the cell's iso-lines (straight lines between
 *    matching points on opposite sides), so every local street meets its neighbours and the lattice roads squarely.
 *    Some segments are left out for longer blocks; every dead end gets a cul-de-sac bulb; pieces that reach no lattice
 *    road are dropped. Block size varies by region.
 *  - Ownership: a lattice road belongs to its key (h:i,j / v:i,j), a lattice junction to its node, a quad's local
 *    streets, T junctions, crossings, cul-de-sacs, lots and trees to the quad. Every one is a pure function of the
 *    seed and integer coordinates, so any order of loading gives the same answer.
 *  - Traffic uses the lattice (roadsAt); routing for tests uses the full street graph (graphIn).
 * LAND USE: storefronts along arterials and avenues (at the back of the sidewalk, awnings, 1-2 floors, the odd
 *   2-3 floor deco block), homes along collectors and local streets (stucco villas with hip roofs, front yards),
 *   street trees in the verge (palms on the busy roads, shade trees on the quiet ones; canopy density by region),
 *   yard trees, streetlights on the busy roads. Nothing on pavement or near junction corners.
 * CROSS SECTION (from the centre line): asphalt to hw, kerb 0.25 m, verge 1.4 m (grass, or paved on shop streets),
 *   sidewalk 1.8 m; the kerb, verge and sidewalk stand RELIEF above the road (tyres feel it as the Grove's kerbs).
 * GROUND: the authored terrain inside the raster's bounds (exactly the same answers), blending beyond into the same
 *   kind of land (rising from the coast) within 400 m of the bounds.
 * Coordinates: world metres, +x west, +z north; heading h faces (sin h, cos h). */
import { S, SURFACE } from './grove-raster.mjs';

export const EXP = { CELL: 400, BUCKET: 32, CURB: .25, VERGE: 1.4, WALK: 1.8, RELIEF: .13, LOCAL_HW: 3.6 };
const SIDE = EXP.CURB + EXP.VERGE + EXP.WALK;          // kerb + verge + sidewalk
const smooth = t => t * t * (3 - 2 * t), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const CLS = { arterial: { hw: 7.2, lanes: 2, shops: .8 }, avenue: { hw: 5.5, lanes: 1, shops: .7 }, collector: { hw: 4.2, lanes: 1, shops: .12 }, local: { hw: EXP.LOCAL_HW, lanes: 1, shops: 0 }, street: { hw: 3.25, lanes: 1, shops: 0 } };

function segDist(x, z, a, b) {
  const sx = b[0] - a[0], sz = b[1] - a[1], L2 = sx * sx + sz * sz || 1e-9, t = clamp(((x - a[0]) * sx + (z - a[1]) * sz) / L2, 0, 1);
  return { d: Math.hypot(x - a[0] - sx * t, z - a[1] - sz * t), t };
}
const polyDist = (x, z, line) => { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(x, z, line[i - 1], line[i]).d); return d; };
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };

/* authored: { codeAt(x, z), bounds: { x0, z0, x1, z1 }, groundAt(x, z) (terrain.at), outline, i95 (polyline: the
 * motorway and its stubs), airport (ring), runway (extension polygon) }; links: grove-links.mjs measureLinks() */
export function makeGroveExpansion({ seed = 1, authored, links }) {
  const SEED = (seed * 2654435761) | 0;
  const ih = (a, b, c = 0) => { let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ SEED) | 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const vn = (x, z, k = 0) => { const xi = Math.floor(x), zi = Math.floor(z), fx = smooth(x - xi), fz = smooth(z - zi);
    return lerp(lerp(ih(xi, zi, k), ih(xi + 1, zi, k), fx), lerp(ih(xi, zi + 1, k), ih(xi + 1, zi + 1, k), fx), fz); };
  const B = authored.bounds, C = EXP.CELL;
  const BK = EXP.BUCKET, roadBuckets = new Map(), discBuckets = new Map(), solidBuckets = new Map(), cellsDone = new Set();

  /* ------------------------------------------------------------------------------------- land, water, exclusions */
  // the coastline beyond the authored raster: x of the shore at z (land is west: x greater). North of the raster it
  // runs on up the bay from the authored shore; south, it bends away south-west past the bay's southern end.
  const COAST = [[-5000, 2600], [-1300, 400], [-900, 120], [-850, 40], [600, -1850], [1500, -1950], [2200, -2050], [2600, -2150], [4000, -2400], [9000, -3200]];
  const coastX = z => { let i = 0; while (i < COAST.length - 2 && z > COAST[i + 1][0]) i++; const a = COAST[i], b = COAST[i + 1], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return lerp(a[1], b[1], t); };
  const inBounds = (x, z) => x >= B.x0 && x < B.x1 && z >= B.z0 && z < B.z1;
  // the bay: authored water inside the bounds; beyond, east of the shore line (and east of the raster in its z range)
  function waterAt(x, z) {
    if (inBounds(x, z)) { const c = authored.codeAt(x, z); return c === S.WATER || (c === S.OUT && x < coastX(z) - 40 && z < B.z0 + 400); }
    if (z >= B.z0 && z < B.z1 && x < B.x0) return true;   // the bay east of the raster
    return x < coastX(z);
  }
  // land the authored map does not cover
  const outside = (x, z) => !inBounds(x, z) || authored.codeAt(x, z) === S.OUT;
  const I95B = new Map(), IB = 64; for (let i = 1; i < authored.i95.length; i++) { const a = authored.i95[i - 1], b = authored.i95[i];
    for (let bx = Math.floor((Math.min(a[0], b[0]) - 80) / IB); bx <= Math.floor((Math.max(a[0], b[0]) + 80) / IB); bx++) for (let bz = Math.floor((Math.min(a[1], b[1]) - 80) / IB); bz <= Math.floor((Math.max(a[1], b[1]) + 80) / IB); bz++) { const k = bx + ',' + bz; if (!I95B.has(k)) I95B.set(k, []); I95B.get(k).push([a, b]); } }
  const i95Dist = (x, z) => { let d = Infinity; for (const [a, b] of I95B.get(Math.floor(x / IB) + ',' + Math.floor(z / IB)) || []) d = Math.min(d, segDist(x, z, a, b).d); return d; };   // exact within 80 m, else Infinity
  const exclusion = (x, z, pad = 0) =>
    i95Dist(x, z) < 36 + pad || (inBounds(x, z) && polyDist(x, z, authored.outline) < 22 + pad) ||
    (authored.airport && (inPoly(authored.airport, x, z) || polyDist(x, z, authored.airport) < 90 + pad)) ||
    (authored.runway && (inPoly(authored.runway, x, z) || polyDist(x, z, authored.runway) < 140 + pad));
  // generated land at (x, z), clear of everything by `pad` m (water: 25 m + pad from the shore)
  function land(x, z, pad = 0) {
    if (!outside(x, z) || waterAt(x, z) || exclusion(x, z, pad)) return false;
    const r = 25 + pad; for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (waterAt(x + dx, z + dz) || !outside(x + dx, z + dz)) return false;
    return true;
  }

  /* ------------------------------------------------------------------------------------- ground */
  function farGround(x, z) {
    const dCoast = Math.max(0, x - coastX(z)) * .85;   // roughly the distance inland
    const swell = 4 * (.62 * Math.sin(x / 96 + 1.3) * Math.cos(z / 118 - .4) + .38 * Math.sin((x - z) / 170 + 2.1));
    return 13 * smooth(clamp(dCoast / 380, 0, 1)) + swell * smooth(clamp((dCoast - 25) / 115, 0, 1)) + (vn(x / 900, z / 900, 7) - .5) * 6 * smooth(clamp(dCoast / 600, 0, 1));
  }
  // the ground: authored inside the bounds (identical answers), blending beyond
  function groundAt(x, z) {
    if (inBounds(x, z)) return authored.groundAt(x, z);
    const cx = clamp(x, B.x0, B.x1 - .001), cz = clamp(z, B.z0, B.z1 - .001), d = Math.hypot(x - cx, z - cz), w = smooth(clamp(d / 400, 0, 1));
    return lerp(authored.groundAt(cx, cz), farGround(x, z), w) * (waterAt(x, z) ? 0 : 1);
  }

  /* ------------------------------------------------------------------------------------- the lattice */
  const nodes = new Map();
  function node(i, j) {
    const k = i + ',' + j; let n = nodes.get(k); if (n) return n;
    const bx = i * C, bz = j * C;
    // a gentle warp (alignment drifts over ~2 km) and a small jitter
    const wx = (vn(bx / 2200, bz / 2200, 3) - .5) * 110, wz = (vn(bx / 2200, bz / 2200, 4) - .5) * 110;
    const x = bx + wx + (ih(i, j, 1) - .5) * 36, z = bz + wz + (ih(i, j, 2) - .5) * 36;
    n = { i, j, x, z, key: 'n:' + k, valid: land(x, z, 14) }; nodes.set(k, n); return n;
  }
  const lineCls = (kind, i, j) => { const k = kind === 'h' ? j : i, m = ((k % 4) + 4) % 4; return m === 0 ? 'arterial' : m === 2 ? 'avenue' : 'collector'; };
  const segClear = (a, b, pad) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += 8) { const t = d / L; if (!land(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, pad)) return false; } return true; };
  // a collector junction drops at most one collector (its lowest hash, if under .22): T junctions, longer blocks
  const ehash = (kind, i, j) => ih(i, j, kind === 'h' ? 21 : 22);
  const nodeEdgeKeys = (i, j) => [['h', i, j], ['h', i - 1, j], ['v', i, j], ['v', i, j - 1]];
  function dropped(i, j) { let best = null, bh = .22; for (const [k, a, b] of nodeEdgeKeys(i, j)) { if (lineCls(k, a, b) !== 'collector') continue; const h = ehash(k, a, b); if (h < bh) { bh = h; best = k + ':' + a + ',' + b; } } return best; }
  const latticeCache = new Map();
  function lattice(kind, i, j) {
    const key = kind + ':' + i + ',' + j; if (latticeCache.has(key)) return latticeCache.get(key);
    const a = node(i, j), b = kind === 'h' ? node(i + 1, j) : node(i, j + 1), cls = lineCls(kind, i, j), spec = CLS[cls];
    let e = null;
    const keep = cls !== 'collector' || !(dropped(i, j) === key && dropped(b.i, b.j) === key);
    if (a.valid && b.valid && keep && segClear([a.x, a.z], [b.x, b.z], spec.hw + 6)) e = makeRoad(key, cls, [[a.x, a.z], [b.x, b.z]], a, b, spec);
    latticeCache.set(key, e); return e;
  }
  // a road: polyline (resampled every 4 m), heights from the ground, half width, lanes each way
  function makeRoad(key, cls, line, a, b, spec = CLS[cls]) {
    const pts = []; for (let k = 1; k < line.length; k++) { const p = line[k - 1], q = line[k], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 4)); for (let s = k > 1 ? 1 : 0; s <= n; s++) pts.push([lerp(p[0], q[0], s / n), lerp(p[1], q[1], s / n)]); }
    const S2 = [0]; for (let k = 1; k < pts.length; k++) S2.push(S2[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const r = { key, cls, a, b, pts, S: S2, length: S2.at(-1), hw: spec.hw, lanes: spec.lanes, art: cls === 'arterial', y: pts.map(p => groundAt(p[0], p[1])),
      x0: Math.min(...pts.map(p => p[0])) - spec.hw - SIDE, x1: Math.max(...pts.map(p => p[0])) + spec.hw + SIDE, z0: Math.min(...pts.map(p => p[1])) - spec.hw - SIDE, z1: Math.max(...pts.map(p => p[1])) + spec.hw + SIDE };
    index(r); return r;
  }

  /* ------------------------------------------------------------------------------------- the gates */
  const gates = (links || []).map(L => {
    const spec = { hw: L.hw, lanes: L.lanes }, h = L.heading, f = [Math.sin(h), Math.cos(h)], seam = [L.x, L.z];
    // the lattice junction ahead: within 60 degrees of the heading, 150-900 m out, reachable with a clear road
    let best = null;
    const ci = Math.round(L.x / C), cj = Math.round(L.z / C);
    for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) {
      const n = node(i, j); if (!n.valid) continue;
      const dx = n.x - L.x, dz = n.z - L.z, d = Math.hypot(dx, dz), cos = (dx * f[0] + dz * f[1]) / d;
      if (d < 150 || d > 900 || cos < .5) continue;
      const score = d * (2 - cos);
      if (!best || score < best.score) best = { n, score, d };
    }
    if (!best) return null;
    // straight on for 40 m from the seam (the authored street's line), then a curve to the junction
    const straight = 40, p1 = [L.x + f[0] * straight, L.z + f[1] * straight], ctrl = [L.x + f[0] * Math.min(best.d * .55, 220), L.z + f[1] * Math.min(best.d * .55, 220)];
    const line = [seam, p1]; for (let k = 1; k <= 24; k++) { const t = k / 24, v = 1 - t; line.push([v * v * p1[0] + 2 * v * t * ctrl[0] + t * t * best.n.x, v * v * p1[1] + 2 * v * t * ctrl[1] + t * t * best.n.z]); }
    const start = { i: 'g' + L.id, j: 0, x: L.x, z: L.z, key: 'seam:' + L.id, seam: true, valid: true };
    const r = makeRoad('g:' + L.id, L.cls, line, start, best.n, spec);
    r.link = L; r.y[0] = groundAt(L.x, L.z);
    return { link: L, road: r, node: best.n };
  }).filter(Boolean);
  const gateAt = new Map(gates.map(g => [g.node.key, g]));

  /* ------------------------------------------------------------------------------------- quads: local streets */
  const quadCache = new Map();
  // the four lattice sides of quad (i, j): bottom h:i,j, top h:i,j+1, left v:i,j, right v:i+1,j
  function quad(i, j) {
    const qk = i + ',' + j; if (quadCache.has(qk)) return quadCache.get(qk);
    const n00 = node(i, j), n10 = node(i + 1, j), n11 = node(i + 1, j + 1), n01 = node(i, j + 1);
    const sides = { bottom: lattice('h', i, j), top: lattice('h', i, j + 1), left: lattice('v', i, j), right: lattice('v', i + 1, j) };
    const Q = { i, j, key: 'q:' + qk, roads: [], tees: [], cross: [], culs: [], lots: [], trees: [], lamps: [], sides, corners: [n00, n10, n11, n01] };
    quadCache.set(qk, Q);
    const valid = Q.corners.filter(n => n.valid).length;
    // region rules: block size, a park now and then
    const reg = vn(i / 3, j / 3, 9), park = ih(i, j, 41) < .06 && valid === 4;
    if (valid >= 3 && !park) {
      const P = (u, v) => [lerp(lerp(n00.x, n10.x, u), lerp(n01.x, n11.x, u), v), lerp(lerp(n00.z, n10.z, u), lerp(n01.z, n11.z, u), v)];
      const block = 95 + reg * 60, nu = Math.max(2, Math.round(Math.hypot(n10.x - n00.x, n10.z - n00.z) / block)), nv = Math.max(2, Math.round(Math.hypot(n01.x - n00.x, n01.z - n00.z) / (block * 1.25)));
      const us = Array.from({ length: nu - 1 }, (_, k) => (k + 1) / nu + (ih(i, j, 50 + k) - .5) * .08), vs = Array.from({ length: nv - 1 }, (_, k) => (k + 1) / nv + (ih(i, j, 60 + k) - .5) * .08);
      // candidate segments: u-lines (bottom to top) and v-lines (left to right), split at the crossings
      const segs = [];
      us.forEach((u, a) => { const stops = [0, ...vs, 1]; for (let k = 1; k < stops.length; k++) segs.push({ dir: 'u', line: a, k, p: P(u, stops[k - 1]), q: P(u, stops[k]), ends: [k === 1 ? 'bottom' : null, k === stops.length - 1 ? 'top' : null] }); });
      vs.forEach((v, a) => { const stops = [0, ...us, 1]; for (let k = 1; k < stops.length; k++) segs.push({ dir: 'v', line: a, k, p: P(stops[k - 1], v), q: P(stops[k], v), ends: [k === 1 ? 'left' : null, k === stops.length - 1 ? 'right' : null] }); });
      // left out: some interior pieces (longer blocks), anything not on clear land
      for (const s of segs) {
        const interior = !s.ends[0] && !s.ends[1];
        s.on = segClear(s.p, s.q, EXP.LOCAL_HW + 4) && !gates.some(g => { const L = Math.hypot(s.q[0] - s.p[0], s.q[1] - s.p[1]); for (let d = 0; d <= L; d += 3) { const t = d / L; if (polyDist(lerp(s.p[0], s.q[0], t), lerp(s.p[1], s.q[1], t), g.road.pts) < g.road.hw + EXP.LOCAL_HW + 6) return true; } return false; }) && !(interior && ih(i, j, 100 + segs.indexOf(s)) < .16);
        // a piece that reaches a lattice side needs that side to exist (else it would cross empty land to nothing)
      }
      // connectivity: keep only pieces joined (through crossings) to an existing lattice side
      const keyOf = p => Math.round(p[0] * 10) + ',' + Math.round(p[1] * 10);
      for (let pass = 0; pass < 4; pass++) {
        const adj = new Map(), add = (k, s) => { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(s); };
        for (const s of segs) if (s.on) { add(keyOf(s.p), s); add(keyOf(s.q), s); }
        const seen = new Set(), queue = [];
        for (const s of segs) if (s.on && ((s.ends[0] && sides[s.ends[0]]) || (s.ends[1] && sides[s.ends[1]]))) { seen.add(s); queue.push(s); }
        while (queue.length) { const s = queue.shift(); for (const k of [keyOf(s.p), keyOf(s.q)]) for (const t of adj.get(k) || []) if (!seen.has(t)) { seen.add(t); queue.push(t); } }
        for (const s of segs) if (s.on && !seen.has(s)) s.on = false;
        // short dead-end stubs go (a cul-de-sac needs room)
        let changed = false;
        for (const s of segs) { if (!s.on) continue; const L = Math.hypot(s.q[0] - s.p[0], s.q[1] - s.p[1]);
          const dead = [0, 1].filter(e => { const k = keyOf(e ? s.q : s.p), side = s.ends[e]; return !(side && sides[side]) && (adj.get(k) || []).filter(t => t.on && t !== s).length === 0; });
          if (dead.length && L < 45) { s.on = false; changed = true; } }
        if (!changed) break;
      }
      // the kept pieces become roads; their meeting points: T junctions on a lattice side, crossings, cul-de-sacs
      const count = new Map(); for (const s of segs) if (s.on) for (const p of [s.p, s.q]) count.set(keyOf(p), (count.get(keyOf(p)) || 0) + 1);
      for (const s of segs) {
        if (!s.on) continue;
        const r = makeRoad(Q.key + ':' + s.dir + s.line + '.' + s.k, 'local', [s.p, s.q], null, null);
        r.quad = Q.key; Q.roads.push(r);
        [0, 1].forEach(e => { const p = e ? s.q : s.p, side = s.ends[e], k = keyOf(p);
          if (side && sides[side]) Q.tees.push({ x: p[0], z: p[1], road: r, side: sides[side].key, end: e });
          else if ((count.get(k) || 0) === 1) Q.culs.push({ x: p[0], z: p[1], r: 9, road: r, end: e, y: groundAt(p[0], p[1]) });
        });
      }
      // a crossing: an inside point where pieces of both directions meet (a straight run through a dropped side is no junction)
      const dirs = new Map(); for (const s of segs) if (s.on) for (const p of [s.p, s.q]) { const k = keyOf(p); if (!dirs.has(k)) dirs.set(k, { p, d: new Set() }); dirs.get(k).d.add(s.dir); }
      for (const [k, { p, d }] of dirs) if (d.size === 2) Q.cross.push({ x: p[0], z: p[1], y: groundAt(p[0], p[1]), n: count.get(k) });
      for (const c of Q.culs) indexDisc(c, c.r, Q);
      for (const c of Q.cross) indexDisc(c, EXP.LOCAL_HW + SIDE, Q);
      for (const t of Q.tees) { const lat = Object.values(sides).find(r => r && r.key === t.side); indexDisc(t, Math.hypot(lat.hw + SIDE, EXP.LOCAL_HW + 1), Q); }
    }
    populate(Q, park);
    return Q;
  }

  /* ------------------------------------------------------------------------------------- lots, trees, lamps */
  // everything a quad builds stays inside it: lots front its own local streets and its own side of each lattice road
  function populate(Q, park) {
    const { i, j } = Q, rnd = (() => { let s = (ih(i, j, 777) * 4294967296) >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; })();
    const [n00, n10, n11, n01] = Q.corners;
    const inQuad = (x, z) => inPoly([[n00.x, n00.z], [n10.x, n10.z], [n11.x, n11.z], [n01.x, n01.z]], x, z);
    const canopy = vn(i / 4, j / 4, 13);          // region: how leafy
    const roadsNear = [...Q.roads, ...Object.values(Q.sides).filter(Boolean)];
    for (const g of gates) roadsNear.push(g.road);
    const mine = new Set(roadsNear.map(r => r.key));
    const clearOfRoads = (x, z, m) => (roadBuckets.get(bkey(x, z)) || []).every(([r, k]) => !mine.has(r.key) || segDist(x, z, r.pts[k - 1], r.pts[k]).d > r.hw + m) && Q.culs.every(c => Math.hypot(x - c.x, z - c.z) > c.r + m) && Q.tees.every(t => Math.hypot(x - t.x, z - t.z) > 9 + m);
    const nearJunction = (x, z, r) => [...Q.cross, ...Q.tees, ...Q.corners].some(c => Math.hypot(x - c.x, z - c.z) < r);
    const boxes = [];
    const overlaps = (b) => boxes.some(o => obbOverlap(o, b));
    if (park) {
      for (let k = 0; k < 70; k++) { const u = rnd(), v = rnd(), x = lerp(lerp(n00.x, n10.x, u), lerp(n01.x, n11.x, u), v), z = lerp(lerp(n00.z, n10.z, u), lerp(n01.z, n11.z, u), v);
        if (land(x, z) && clearOfRoads(x, z, 6)) Q.trees.push({ x, z, kind: rnd() < .35 ? 'palm' : 'tree', s: .85 + rnd() * .4, seed: (rnd() * 1e6) | 0 }); }
    }
    // frontages: each road this quad fronts, on the quad's side of it
    const fronts = [];
    if (!park) {
    for (const r of Q.roads) for (const sd of [-1, 1]) fronts.push({ r, sd });
    for (const sideRoad of Object.values(Q.sides)) if (sideRoad) {
      const mid = sideRoad.pts[Math.floor(sideRoad.pts.length / 2)], q = sideRoad.pts[Math.floor(sideRoad.pts.length / 2) + 1], h = Math.atan2(q[0] - mid[0], q[1] - mid[1]);
      // which side of it is inside this quad
      const sd = inQuad(mid[0] - Math.cos(h) * 20, mid[1] + Math.sin(h) * 20) ? 1 : -1; fronts.push({ r: sideRoad, sd });
    }
    for (const { r, sd } of fronts) {
      const shops = rnd() < CLS[r.cls].shops, busy = r.cls === 'arterial' || r.cls === 'avenue';
      for (let s = 14; s < r.length - 14;) {
        const p = pointAt(r, s), rx = -Math.cos(p.heading) * sd, rz = Math.sin(p.heading) * sd;   // toward the lot
        const edge = r.hw + SIDE;
        // street trees and lamps in the verge (not near junctions)
        if (!nearJunction(p.x, p.z, 16)) {
          const vx = p.x + rx * (r.hw + EXP.CURB + EXP.VERGE / 2), vz = p.z + rz * (r.hw + EXP.CURB + EXP.VERGE / 2);
          if (rnd() < (busy ? .55 : .25 + canopy * .55) && inQuad(vx, vz) && land(vx, vz) && clearOfRoads(vx, vz, .6)) Q.trees.push({ x: vx, z: vz, kind: busy || rnd() < .3 ? 'palm' : 'tree', s: .8 + rnd() * .35, seed: (rnd() * 1e6) | 0, street: true });
          else if (busy && rnd() < .5 && inQuad(vx, vz) && clearOfRoads(vx, vz, .6)) Q.lamps.push({ x: vx, z: vz, heading: p.heading + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), y: groundAt(vx, vz) });
        }
        // a lot
        const w = shops ? 11 + rnd() * 10 : 10 + rnd() * 5, d = shops ? 14 + rnd() * 8 : 10 + rnd() * 4, set = shops ? .4 : 6 + rnd() * 3.5;
        const off = edge + set + d / 2, cx = p.x + rx * off, cz = p.z + rz * off, heading = p.heading + (sd > 0 ? -Math.PI / 2 : Math.PI / 2);
        const b = { x: cx, z: cz, heading, w, d };
        const corners = obbCorners(b);
        const ok = inQuad(cx, cz) && corners.every(c => inQuad(c[0], c[1]) && land(c[0], c[1])) && corners.every(c => clearOfRoads(c[0], c[1], SIDE + .4)) && clearOfRoads(cx, cz, SIDE + .4) && !nearJunction(cx, cz, 14 + w / 2) && !overlaps({ ...b, w: w + 1.6, d: d + 1.6 });
        if (ok) {
          boxes.push({ ...b, w: w + 1.6, d: d + 1.6 });
          const tall = shops && busy && rnd() < .14;
          Q.lots.push({ ...b, kind: tall ? 'deco' : shops ? 'shop' : 'villa', h: tall ? 7.5 + rnd() * 4 : shops ? (rnd() < .35 ? 7.2 : 3.8) : 3 + rnd() * 3.2, seed: (rnd() * 1e9) | 0, y: Math.min(...corners.map(c => groundAt(c[0], c[1]))), road: r.key });
          // a yard tree behind a house
          if (!shops && rnd() < .35 + canopy * .5) { const tx = cx + rx * (d / 2 + 4) + Math.sin(p.heading) * (rnd() - .5) * w, tz = cz + rz * (d / 2 + 4) + Math.cos(p.heading) * (rnd() - .5) * w;
            if (inQuad(tx, tz) && land(tx, tz) && clearOfRoads(tx, tz, SIDE + 2) && !boxes.some(o => obbOverlap(o, { x: tx, z: tz, heading: 0, w: 2, d: 2 }))) Q.trees.push({ x: tx, z: tz, kind: rnd() < .3 ? 'palm' : 'tree', s: .9 + rnd() * .4, seed: (rnd() * 1e6) | 0 }); }
        }
        s += ok ? w + 1.5 + rnd() * 2 : 6;
      }
    }
    }
    // keep street trees off the lots' fronts at the shops (their awnings) and away from each other
    Q.trees = Q.trees.filter((t, k) => !Q.trees.some((o, m) => m < k && Math.abs(o.x - t.x) < 5.5 && Math.hypot(o.x - t.x, o.z - t.z) <= 5.5) && !Q.lots.some(l => obbOverlap({ ...l, w: l.w + 1, d: l.d + 1 }, { x: t.x, z: t.z, heading: 0, w: 1.2, d: 1.2 })));
    for (const t of Q.trees) { t.y = groundAt(t.x, t.z); indexSolid({ type: 'c', x: t.x, z: t.z, y: t.y, r: (t.kind === 'palm' ? .25 : .32) * t.s, top: t.y + 8, kind: 'tree trunk', quadRef: Q }); }
    for (const l of Q.lamps) indexSolid({ type: 'c', x: l.x, z: l.z, y: l.y, r: .14, top: l.y + 8, kind: 'streetlight', quadRef: Q });
    for (const l of Q.lots) indexSolid({ type: 'box', ...l, top: l.y + l.h + 3, kind: 'building', quadRef: Q });
  }

  /* ------------------------------------------------------------------------------------- spatial index */
  const bkey = (x, z) => Math.floor(x / BK) + ',' + Math.floor(z / BK);
  function put(map, x0, z0, x1, z1, v) { for (let bx = Math.floor(x0 / BK); bx <= Math.floor(x1 / BK); bx++) for (let bz = Math.floor(z0 / BK); bz <= Math.floor(z1 / BK); bz++) { const k = bx + ',' + bz; let l = map.get(k); if (!l) map.set(k, l = []); l.push(v); } }
  function index(r) { for (let k = 1; k < r.pts.length; k++) { const p = r.pts[k - 1], q = r.pts[k], m = r.hw + 8; put(roadBuckets, Math.min(p[0], q[0]) - m, Math.min(p[1], q[1]) - m, Math.max(p[0], q[0]) + m, Math.max(p[1], q[1]) + m, [r, k]); } }
  function indexDisc(c, r, Q) { c.disc = r; c.quadRef = Q; put(discBuckets, c.x - r - SIDE, c.z - r - SIDE, c.x + r + SIDE, c.z + r + SIDE, c); }
  function indexSolid(s) { const m = s.type === 'box' ? Math.hypot(s.w, s.d) / 2 : s.r; put(solidBuckets, s.x - m, s.z - m, s.x + m, s.z + m, s); }
  // make sure everything that can reach (x, z) exists: the quads round its cell, their sides, the junctions
  function ensure(x, z) {
    const ci = Math.floor(x / C), cj = Math.floor(z / C), k = ci + ',' + cj; if (cellsDone.has(k)) return; cellsDone.add(k);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) quad(i, j);
  }

  /* ------------------------------------------------------------------------------------- queries */
  // the road under or near (x, z): the one whose asphalt edge is nearest. { r, d, hw, y, heading, x, z }
  function nearest(x, z, R = 30) {
    ensure(x, z);
    let best = null, bm = R;
    for (const v of roadBuckets.get(bkey(x, z)) || []) { const [r, k] = v, a = r.pts[k - 1], b = r.pts[k], q = segDist(x, z, a, b), m = q.d - r.hw;
      if (m < bm) { bm = m; best = { r, d: q.d, hw: r.hw, y: lerp(r.y[k - 1], r.y[k], q.t), heading: Math.atan2(b[0] - a[0], b[1] - a[1]), x: lerp(a[0], b[0], q.t), z: lerp(a[1], b[1], q.t), k, t: q.t }; } }
    return best;
  }
  const discAt = (x, z) => { ensure(x, z); for (const c of discBuckets.get(bkey(x, z)) || []) { const d = Math.hypot(x - c.x, z - c.z); if (d <= c.disc) return { c, d, on: true }; } return null; };
  const junctionAt = (x, z) => { ensure(x, z); for (const n of nearNodes(x, z)) { if (!n.valid) continue; const hw = junctionHw(n); if (Math.hypot(x - n.x, z - n.z) <= hw + 2) return n; } return null; };
  function nearNodes(x, z) { const ci = Math.round(x / C), cj = Math.round(z / C), out = []; for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) out.push(node(i, j)); return out; }
  function junctionHw(n) { if (n.hw === undefined) { let m = 0; for (const r of roadsAtNode(n)) m = Math.max(m, r.hw); n.hw = m; } return n.hw; }
  function roadsAtNode(n) { const out = []; if (typeof n.i !== 'number') return out; for (const [k, a, b] of nodeEdgeKeys(n.i, n.j)) { const r = lattice(k, a, b); if (r) out.push(r); } const g = gateAt.get(n.key); if (g) out.push(g.road); return out; }
  // on generated land? (the page uses the authored answers elsewhere)
  const gateOwns = (x, z) => gates.some(g => { const L = g.link, f = (x - L.x) * Math.sin(L.heading) + (z - L.z) * Math.cos(L.heading); if (f < 0 || f > 80) return false;
    return polyDist(x, z, g.road.pts.slice(0, 26)) <= g.road.hw + SIDE; });
  const owns = (x, z) => outside(x, z) || gateOwns(x, z);
  // the surface: asphalt, kerb, verge (grass or paved), sidewalk, ground; water where the bay is
  function surfaceAt(x, z) {
    if (waterAt(x, z)) return SURFACE[S.WATER];
    const n = nearest(x, z, 8);
    if ((n && n.d <= n.hw) || discAt(x, z) || junctionAt(x, z)) return SURFACE[S.ROAD];
    if (n) { const o = n.d - n.hw; if (o <= EXP.CURB) return SURFACE[S.KERB]; if (o <= EXP.CURB + EXP.VERGE) return SURFACE[CLS[n.r.cls].shops > .5 ? S.PAVE : S.GRASS]; if (o <= SIDE) return SURFACE[S.PAVE]; }
    return SURFACE[S.GRASS];
  }
  // the tyres' relief above the ground: the kerb, verge and sidewalk stand RELIEF high
  function reliefAt(x, z) {
    const n = nearest(x, z, 8); if (!n || discAt(x, z) || junctionAt(x, z)) return 0;
    const o = n.d - n.hw; return o > 0 && o <= SIDE ? EXP.RELIEF : 0;
  }
  // solid things: buildings (boxes), trunks and lamp posts (circles); the car's rectangle against them
  function solidsNear(x, z) { ensure(x, z); return solidBuckets.get(bkey(x, z)) || []; }
  function obstacle(x, z, h, hw, hl, alt = -1e9) {
    const car = { x, z, heading: h, w: hw * 2, d: hl * 2 }; let best = null;
    const ext = Math.hypot(hw, hl);
    for (let bx = Math.floor((x - ext) / BK); bx <= Math.floor((x + ext) / BK); bx++) for (let bz = Math.floor((z - ext) / BK); bz <= Math.floor((z + ext) / BK); bz++) {
      ensure(bx * BK, bz * BK);
      for (const s of solidBuckets.get(bx + ',' + bz) || []) {
        if (alt >= s.top) continue;   // alt: the bottom of the car, world height (0 = never above anything)
        const hit = s.type === 'box' ? obbContact(car, s) : circleContact(car, s);
        if (hit && (!best || hit.pen > best.pen)) best = { ...hit, p: s };
      }
    }
    return best;
  }
  // the height of whatever stands at (x, z) (ground + building), for flight
  function topAt(x, z) { let t = groundAt(x, z); for (const s of solidsNear(x, z)) if (s.type === 'box' ? obbContains(s, x, z) : Math.hypot(x - s.x, z - s.z) < 3) t = Math.max(t, s.top); return t; }

  /* ------------------------------------------------------------------------------------- areas (render / tests) */
  // everything in a rectangle: lattice roads, gate roads, quads, junctions
  function areaIn(x0, z0, x1, z1) {
    const out = { roads: [], quads: [], junctions: [], gates: [] }, seen = new Set();
    for (let i = Math.floor(x0 / C) - 1; i <= Math.floor(x1 / C) + 1; i++) for (let j = Math.floor(z0 / C) - 1; j <= Math.floor(z1 / C) + 1; j++) {
      const Q = quad(i, j); if (Q.x1 === undefined) quadBox(Q);
      if (Q.x1 >= x0 && Q.x0 <= x1 && Q.z1 >= z0 && Q.z0 <= z1) out.quads.push(Q);
      for (const r of [lattice('h', i, j), lattice('v', i, j)]) if (r && !seen.has(r.key) && r.x1 >= x0 && r.x0 <= x1 && r.z1 >= z0 && r.z0 <= z1) { seen.add(r.key); out.roads.push(r); }
      const n = node(i, j); if (n.valid && n.x >= x0 && n.x <= x1 && n.z >= z0 && n.z <= z1) { const rs = roadsAtNode(n); if (rs.length) out.junctions.push({ ...n, roads: rs, hw: junctionHw(n), y: groundAt(n.x, n.z) }); }
    }
    for (const g of gates) if (g.road.x1 >= x0 && g.road.x0 <= x1 && g.road.z1 >= z0 && g.road.z0 <= z1) out.gates.push(g);
    return out;
  }
  // what has been made already, without making anything (streaming asks this, then queues the rest as jobs)
  const quadReady = (i, j) => quadCache.has(i + ',' + j);
  function cachedIn(x0, z0, x1, z1) {
    const out = { roads: [], quads: [], junctions: [], gates: gates.filter(g => g.road.x1 >= x0 && g.road.x0 <= x1 && g.road.z1 >= z0 && g.road.z0 <= z1) }, seenN = new Set();
    for (const r of latticeCache.values()) if (r && r.x1 >= x0 && r.x0 <= x1 && r.z1 >= z0 && r.z0 <= z1) out.roads.push(r);
    for (const Q of quadCache.values()) { if (Q.x1 === undefined) quadBox(Q); if (Q.x1 < x0 || Q.x0 > x1 || Q.z1 < z0 || Q.z0 > z1) continue; out.quads.push(Q);
      for (const n of Q.corners) if (n.valid && !seenN.has(n.key) && n.x >= x0 && n.x <= x1 && n.z >= z0 && n.z <= z1) { seenN.add(n.key); const rs = roadsAtNode(n); if (rs.length) out.junctions.push({ ...n, roads: rs, hw: junctionHw(n), y: groundAt(n.x, n.z) }); } }
    return out;
  }
  function quadBox(Q) { const xs = Q.corners.map(n => n.x), zs = Q.corners.map(n => n.z); Q.x0 = Math.min(...xs); Q.x1 = Math.max(...xs); Q.z0 = Math.min(...zs); Q.z1 = Math.max(...zs); }
  // T junction points along a lattice road (from the quads on both sides): where its kerbs open
  function teesOn(r) {
    const [kind, ij] = r.key.split(':'), [i, j] = ij.split(',').map(Number);
    const qs = kind === 'h' ? [quad(i, j), quad(i, j - 1)] : kind === 'v' ? [quad(i, j), quad(i - 1, j)] : [];
    return qs.flatMap(Q => Q.tees.filter(t => t.side === r.key));
  }
  // the street graph in a rectangle (every road split at its junctions), for routing: nodes keyed by position
  function graphIn(x0, z0, x1, z1) {
    const A = areaIn(x0, z0, x1, z1), key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2), nodesG = new Map();
    const nodeG = (x, z) => { const k = key(x, z); let n = nodesG.get(k); if (!n) nodesG.set(k, n = { x, z, k, out: [] }); return n; };
    const link = (a, b, r, pts) => { const L = pts.reduce((s, p, k) => k ? s + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0, 0); a.out.push({ n: b, L, r, pts }); b.out.push({ n: a, L, r, pts: pts.slice().reverse() }); };
    const splitRoad = (r, cuts) => {
      // cut points (x, z) along r: sorted by distance along it
      const at = cuts.map(c => { let bk = 0, bd = Infinity; for (let k = 1; k < r.pts.length; k++) { const q = segDist(c.x, c.z, r.pts[k - 1], r.pts[k]); if (q.d < bd) { bd = q.d; bk = k - 1 + q.t; } } return { c, s: bk }; }).sort((a, b) => a.s - b.s);
      const marks = [{ s: 0, p: r.pts[0] }, ...at.map(a => ({ s: a.s, p: [a.c.x, a.c.z] })), { s: r.pts.length - 1, p: r.pts.at(-1) }];
      for (let m = 1; m < marks.length; m++) { const s0 = marks[m - 1].s, s1 = marks[m].s; if (s1 - s0 < .01) continue;
        const pts = [marks[m - 1].p, ...r.pts.filter((_, k) => k > s0 && k < s1), marks[m].p]; link(nodeG(...marks[m - 1].p), nodeG(...marks[m].p), r, pts); }
    };
    for (const r of A.roads) splitRoad(r, teesOn(r));
    for (const g of A.gates) splitRoad(g.road, []);
    for (const Q of A.quads) for (const r of Q.roads) splitRoad(r, Q.cross.filter(c => polyDist(c.x, c.z, r.pts) < .5 && Math.hypot(c.x - r.pts[0][0], c.z - r.pts[0][1]) > .5 && Math.hypot(c.x - r.pts.at(-1)[0], c.z - r.pts.at(-1)[1]) > .5));
    return { nodes: [...nodesG.values()], node: (x, z) => nodesG.get(key(x, z)), nearest: (x, z) => { let b = null, bd = Infinity; for (const n of nodesG.values()) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd && n.out.length) { bd = d; b = n; } } return b; } };
  }
  // forget far quads (regenerated identically on return)
  function forget(x, z, keep = 3200) {
    const far = (cx, cz) => Math.hypot(cx - x, cz - z) > keep;
    for (const [k, Q] of quadCache) { const n = Q.corners[0]; if (far(n.x + C / 2, n.z + C / 2)) quadCache.delete(k); }
    for (const [k, r] of latticeCache) if (r && far((r.a.x + r.b.x) / 2, (r.a.z + r.b.z) / 2)) latticeCache.delete(k); else if (!r) { const [kind, ij] = k.split(':'), [i, j] = ij.split(',').map(Number); if (far(i * C, j * C)) latticeCache.delete(k); }
    for (const [k, n] of nodes) if (far(n.x, n.z) && !gateAt.has(n.key)) nodes.delete(k);
    for (const k of [...cellsDone]) { const [ci, cj] = k.split(',').map(Number); if (far((ci + .5) * C, (cj + .5) * C)) cellsDone.delete(k); }
    const live = new Set([...[...latticeCache.values()].filter(Boolean), ...[...quadCache.values()].flatMap(Q => Q.roads), ...gates.map(g => g.road)].map(r => r));
    for (const [k, l] of roadBuckets) { const f = l.filter(v => live.has(v[0])); if (f.length) roadBuckets.set(k, f); else roadBuckets.delete(k); }
    const liveQ = new Set([...quadCache.values()]);
    for (const map of [solidBuckets, discBuckets]) for (const [k, l] of map) { const f = l.filter(s => liveQ.has(s.quadRef)); if (f.length) map.set(k, f); else map.delete(k); }
  }
  // traffic: the lattice roads at a junction (cars keep to the lattice; gate roads stay theirs)
  function roadsAt(n) { const out = []; if (typeof n.i !== 'number') return out; for (const [k, a, b] of nodeEdgeKeys(n.i, n.j)) { const r = lattice(k, a, b); if (r) out.push(r); } return out; }
  const stats = () => ({ quads: quadCache.size, lattice: [...latticeCache.values()].filter(Boolean).length, nodes: nodes.size, roadBuckets: roadBuckets.size, solidBuckets: solidBuckets.size,
    solids: [...solidBuckets.values()].reduce((s, l) => s + l.length, 0) });
  return { seed, EXP, CLS, owns, land, waterAt, groundAt, surfaceAt, reliefAt, nearest, obstacle, topAt, node, lattice, quad, gates, areaIn, teesOn, graphIn, roadsAt, junctionAt, forget, stats, quadReady, cachedIn, coastX, inBounds, pointAt, obbCorners, discAt, SIDE };
}

/* ------------------------------------------------------------------------------------- helpers */
// a point on a road at distance s: { x, z, y, heading }
export function pointAt(r, s) {
  s = clamp(s, 0, r.length); let k = 1; while (k < r.S.length - 1 && r.S[k] < s) k++;
  const t = (s - r.S[k - 1]) / ((r.S[k] - r.S[k - 1]) || 1), a = r.pts[k - 1], b = r.pts[k];
  return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), y: lerp(r.y[k - 1], r.y[k], t), heading: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
// oriented boxes { x, z, heading, w (across), d (along heading) }
export function obbCorners(b) { const f = [Math.sin(b.heading), Math.cos(b.heading)], r = [Math.cos(b.heading), -Math.sin(b.heading)], w = b.w / 2, d = b.d / 2;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + r[0] * u * w + f[0] * v * d, b.z + r[1] * u * w + f[1] * v * d]); }
function obbOverlap(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z, r = (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2; if (dx * dx + dz * dz > r * r) return false;   // apart by more than their half-diagonals
  const A = obbCorners(a), Bc = obbCorners(b);
  for (const poly of [A, Bc]) for (let i = 0; i < 4; i++) { const p = poly[i], q = poly[(i + 1) % 4], nx = q[1] - p[1], nz = p[0] - q[0];
    const pa = A.map(c => c[0] * nx + c[1] * nz), pb = Bc.map(c => c[0] * nx + c[1] * nz);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false; }
  return true;
}
function obbContains(b, x, z) { const f = [Math.sin(b.heading), Math.cos(b.heading)], r = [Math.cos(b.heading), -Math.sin(b.heading)], dx = x - b.x, dz = z - b.z; return Math.abs(dx * r[0] + dz * r[1]) <= b.w / 2 && Math.abs(dx * f[0] + dz * f[1]) <= b.d / 2; }
// contact of the car's rectangle with a box / circle: { pen, nx, nz (car -> solid), cx, cz }
function obbContact(car, b) {
  if (!obbOverlap(car, b)) return null;
  // the separating direction of least overlap among the four axes
  let best = null;
  for (const o of [car, b]) for (const hd of [o.heading, o.heading + Math.PI / 2]) {
    const nx = Math.sin(hd), nz = Math.cos(hd), proj = q => obbCorners(q).map(c => c[0] * nx + c[1] * nz);
    const pa = proj(car), pb = proj(b), over = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
    if (!best || over < best.pen) { const sgn = (b.x - car.x) * nx + (b.z - car.z) * nz >= 0 ? 1 : -1; best = { pen: over, nx: nx * sgn, nz: nz * sgn }; }
  }
  return { ...best, cx: car.x + best.nx * Math.min(car.w, car.d) / 2, cz: car.z + best.nz * Math.min(car.w, car.d) / 2 };
}
function circleContact(car, s) {
  const f = [Math.sin(car.heading), Math.cos(car.heading)], r = [Math.cos(car.heading), -Math.sin(car.heading)], dx = s.x - car.x, dz = s.z - car.z;
  const u = clamp(dx * r[0] + dz * r[1], -car.w / 2, car.w / 2), v = clamp(dx * f[0] + dz * f[1], -car.d / 2, car.d / 2), px = car.x + r[0] * u + f[0] * v, pz = car.z + r[1] * u + f[1] * v;
  const d = Math.hypot(s.x - px, s.z - pz); if (d >= s.r) return null;
  const nx = d > 1e-4 ? (s.x - px) / d : f[0], nz = d > 1e-4 ? (s.z - pz) / d : f[1];
  return { pen: s.r - d, nx, nz, cx: px, cz: pz };
}

/* the authored inputs from the loaded map (the page and the tests build them the same way) */
export function groveAuthored({ data, design, raster: R, terrain: T }) {
  const i95 = design.i95, A = data.layout.airport;
  return { codeAt: R.codeAt, bounds: { x0: R.x0, z0: R.z0, x1: R.x0 + R.W * R.cell, z1: R.z0 + R.H * R.cell }, groundAt: T.at, outline: [...data.outline, data.outline[0]],
    i95: [...i95.extN.slice().reverse(), ...i95.dense, ...i95.extS], airport: A.siteRing ? [...A.siteRing, A.siteRing[0]] : null, runway: A.extension ? [...A.extension, A.extension[0]] : null };
}
