/* v110.84: joins up the Grove's streets (run after build-grove.mjs; build-grove calls it). The map package's streets stop
 * where the OpenStreetMap extract or I-95 cut them, and its parking aisles lie on grass with no car park round them.
 * This pass changes grove-world.json so that:
 *   - a two-way street too narrow for two cars (4 m lanes, 4.6 m service roads over 60 m) is widened where it clears
 *     every building and the water (6–6.5 m);
 *   - a street that stops just short of the I-95 wall is carried on to it (the wall opens there: grove-mouths.mjs);
 *   - a street that ends in the middle of the map is joined to the nearest street it can reach in a clear straight line;
 *   - a service road that runs into a building stops short of it, and a service road that leads nowhere ends in a car
 *     park (data.parking, gen: 'end') when there is room;
 *   - the parallel parking aisles at Dinner Key and elsewhere get the car park they belong to (gen: 'aisles').
 * The map package's own streets and car parks are kept in roadsOSM / parkingOSM, so running it again starts from them.
 * Run: node tools/grove/connect-roads.mjs   (prints what it changed) */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const D = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const r1 = v => Math.round(v * 10) / 10, P1 = p => [r1(p[0]), r1(p[1])];
const segNear = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return { d: Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]), t, q: [a[0] + dx * t, a[1] + dz * t] }; };
const lineD = (p, line) => { let m = Infinity; for (let i = 1; i < line.length; i++) m = Math.min(m, segNear(p, line[i - 1], line[i]).d); return m; };
const lengthOf = line => { let L = 0; for (let i = 1; i < line.length; i++) L += D(line[i - 1], line[i]); return L; };
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = [];
  for (const q of p) { while (lo.length > 1 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length > 1 && cr(hi.at(-2), hi.at(-1), q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}
const area = ring => { let a = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };

export async function connectRoads(data, dist) {
  const b = pathToFileURL(dist + '/').href;
  const { buildDesign } = await import(b + 'grove-design.mjs'), { buildRaster, S } = await import(b + 'grove-raster.mjs');
  if (data.roadsOSM) data.roads = structuredClone(data.roadsOSM); else data.roadsOSM = structuredClone(data.roads);
  if (data.parkingOSM) data.parking = structuredClone(data.parkingOSM); else data.parkingOSM = structuredClone(data.parking);
  const log = { widened: [], toWall: [], joined: [], trimmed: [], lots: [], aisleLots: [], left: [] };
  const look = () => { const d = structuredClone(data), design = buildDesign(d); return { design, R: buildRaster(d, design) }; };
  let { design, R } = look();
  const OPEN = new Set([S.GRASS, S.PAVE, S.TREE, S.KERB, S.SAND]);
  const HARD = new Set([S.BUILDING, S.WATER, S.OUT, S.BARRIER, S.DOCK, S.DIRT, S.RUNWAY]);

  // ---- 1. widen the two-way streets that are too narrow for two cars, as far as the buildings and water allow
  for (const r of data.roads) {
    if (r.o) continue;
    const L = lengthOf(r.p), want = (r.c === 'residential' || r.c === 'unclassified') && r.w < 5 ? 6 : r.c === 'service' && r.w < 5 && L > 60 ? 6.5 : 0;
    if (!want) continue;
    const fits = w => { let s = 0; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], e = r.p[i], l = D(a, e); if (l < .01) continue; const fx = (e[0] - a[0]) / l, fz = (e[1] - a[1]) / l;
      for (let t = 0; t <= l; t += 1, s += 1) { if (s < 4 || s > L - 4) continue; for (const sd of [-1, 1]) { const c = R.at(a[0] + fx * t - fz * sd * (w / 2 + .3), a[1] + fz * t + fx * sd * (w / 2 + .3)); if (HARD.has(c)) return false; } } } return true; };
    let w = want; while (w > r.w + .4 && !fits(w)) w -= .5;
    if (w > r.w + .4) { log.widened.push(`${r.c} ${r.n || ''} ${r.w}→${w}`); r.w = w; }
  }
  // street ends: the end point, the way, and the direction it was heading
  const key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  const deadEnds = () => {
    const uses = new Map(); for (const r of data.roads) r.p.forEach((p, i) => uses.set(key(p), (uses.get(key(p)) || 0) + (i === 0 || i === r.p.length - 1 ? 1 : 2)));
    const out = [];
    for (const r of data.roads) for (const end of [0, 1]) {
      if (r.p.length < 2) continue;
      const p = end ? r.p.at(-1) : r.p[0], q = end ? r.p.at(-2) : r.p[1], l = D(q, p); if (uses.get(key(p)) !== 1 || l < .01) continue;
      // touching another street's body (OSM joins without a shared point) is joined already
      if (data.roads.some(o => o !== r && lineD(p, o.p) < o.w / 2 + .6)) continue;
      out.push({ r, end, p, u: [(p[0] - q[0]) / l, (p[1] - q[1]) / l] });
    }
    return out;
  };
  const clearPath = (p, q, w, endSlack, allowRoadAtEnd = true) => {
    const L = D(p, q), f = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
    for (let t = 0; t <= L; t += .7) for (const o of [-(w / 2 + .4), 0, w / 2 + .4]) {
      const x = p[0] + f[0] * t - f[1] * o, z = p[1] + f[1] * t + f[0] * o, c = R.at(x, z);
      if (HARD.has(c)) return false;
      if (c === S.ROAD && t > endSlack && (!allowRoadAtEnd || t < L - 6)) return false;
    }
    return true;
  };
  const extend = (de, pts) => { if (de.end) de.r.p.push(...pts.map(P1)); else de.r.p.unshift(...pts.map(P1).reverse()); };

  // ---- 2. streets that stop just short of the I-95 wall go on through it (it opens for every street that crosses)
  const wall = design.i95.wall;
  for (const de of deadEnds()) {
    const near = lineD(de.p, wall); if (near > 30) continue;
    let best = null; for (let i = 1; i < wall.length; i++) { const s = segNear(de.p, wall[i - 1], wall[i]); if (!best || s.d < best.d) best = s; }
    const v = [best.q[0] - de.p[0], best.q[1] - de.p[1]], l = Math.hypot(...v); if (l < .5) continue;
    const dir = [v[0] / l, v[1] / l]; if (dir[0] * de.u[0] + dir[1] * de.u[1] < .2) continue;   // heading away from the wall
    const q = [best.q[0] + dir[0] * 2.5, best.q[1] + dir[1] * 2.5];
    if (!clearPath(de.p, best.q, de.r.w, .5, false)) continue;
    extend(de, [q]); log.toWall.push(`${de.r.n || de.r.c} +${l.toFixed(0)} m`);
  }
  ({ design, R } = look());
  const mouthsAt = design.i95.mouths.map(m => m.at);

  // ---- 3. roads that run into a building stop 1.5 m short of it
  for (const r of [...data.roads]) {
    if (r.c !== 'service' && r.c !== 'track') continue;
    const L = lengthOf(r.p), fx = []; let s = 0;
    // walk the road; where it enters a kept building, split it
    const pieces = [[r.p[0]]]; let inside = false;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], e = r.p[i], l = D(a, e);
      for (let t = .5; t <= l; t += .5) {
        const x = a[0] + (e[0] - a[0]) * t / l, z = a[1] + (e[1] - a[1]) * t / l, inB = R.at(x, z) === S.BUILDING;
        if (inB && !inside) { const back = Math.max(0, t - 2); pieces.at(-1).push([a[0] + (e[0] - a[0]) * back / l, a[1] + (e[1] - a[1]) * back / l]); inside = true; }
        else if (!inB && inside) { const on = Math.min(l, t + 1.5); pieces.push([[a[0] + (e[0] - a[0]) * on / l, a[1] + (e[1] - a[1]) * on / l]]); inside = false; }
      }
      if (!inside) pieces.at(-1).push(e);
      s += l;
    }
    if (pieces.length === 1 && !inside) continue;
    const kept = pieces.map(q => q.map(P1)).filter(q => q.length > 1 && lengthOf(q) > 6);
    data.roads.splice(data.roads.indexOf(r), 1, ...kept.map(q => ({ ...r, p: q })));
    log.trimmed.push(`${r.c} ${r.n || ''} at ${P1(r.p[0])} (${kept.length} piece${kept.length === 1 ? '' : 's'} kept)`);
  }
  ({ design, R } = look());

  // ---- 4. join each remaining dead end to the nearest street it can reach in a straight, clear line
  const lots = [];
  const tryJoin = de => {
    const maxD = de.r.c === 'service' ? 40 : 90; let best = null;
    data.roads.forEach(o => {
      if (o === de.r) return;
      for (let i = 1; i < o.p.length; i++) {
        const a = o.p[i - 1], e = o.p[i], l = D(a, e); if (l < .01) continue;
        for (let t = 0; t <= l; t += 1.5) {
          const q = [a[0] + (e[0] - a[0]) * t / l, a[1] + (e[1] - a[1]) * t / l], d = D(de.p, q); if (d > maxD || d < 1) continue;
          const v = [(q[0] - de.p[0]) / d, (q[1] - de.p[1]) / d], ahead = v[0] * de.u[0] + v[1] * de.u[1]; if (ahead < .55) continue;
          const across = Math.abs(v[0] * (e[1] - a[1]) / l - v[1] * (e[0] - a[0]) / l); if (across < .4) continue;   // not along the other street
          const score = d * (2 - ahead); if (best && score >= best.score) continue;
          if (!clearPath(de.p, q, de.r.w, de.r.w / 2 + 1)) continue;
          best = { score, q, o, i, t, l, d };
        }
      }
    });
    if (!best) return false;
    // the joining point is a point of both streets (a junction for the traffic and the markings)
    const { o, i, t, l } = best; let q = best.q;
    if (t < 1.6) q = o.p[i - 1]; else if (l - t < 1.6) q = o.p[i]; else { q = P1(q); o.p.splice(i, 0, q); }
    extend(de, [q]); log.joined.push(`${de.r.c} ${de.r.n || ''} +${best.d.toFixed(0)} m → ${o.n || o.c}`);
    return true;
  };
  // a car park at the end of a service road: as large as fits (up to 26 × 24 m), aisle down the middle
  const tryLot = de => {
    for (const [L, H] of [[26, 12], [22, 11], [18, 9.5], [14, 8]]) for (const back of [2, L / 2, L - 3]) {
      const c0 = [de.p[0] - de.u[0] * back, de.p[1] - de.u[1] * back], n = [-de.u[1], de.u[0]];
      const P = (a, s) => [c0[0] + de.u[0] * a + n[0] * s, c0[1] + de.u[1] * a + n[1] * s];
      let ok = true;
      for (let a = 0; a <= L && ok; a += 1) for (let s = -H; s <= H && ok; s += 1) {
        const p = P(a, s), c = R.at(p[0], p[1]);
        if (HARD.has(c)) ok = false;
        else if (c === S.ROAD && lineD(p, de.r.p) > de.r.w / 2 + 1.2) ok = false;
        else if (lots.some(q => inPoly(q.p, p[0], p[1]))) ok = false;
      }
      if (!ok) continue;
      const ring = [P(0, -H), P(L, -H), P(L, H), P(0, H)].map(P1);
      const lot = { n: '', p: [...ring, ring[0]], gen: 'end', aisle: [P(0, 0), P(L, 0)].map(P1) };
      lots.push(lot); data.parking.push(lot);
      // the service road runs on to the far end of the car park as its aisle
      if (back < L) extend(de, [P(L - 1, 0)]);
      log.lots.push(`${de.r.n || de.r.c} at ${P1(de.p)} ${L}×${2 * H} m`);
      return true;
    }
    return false;
  };
  for (const de of deadEnds()) {
    if (R.at(de.p[0], de.p[1]) === S.OUT) continue;
    let edge = false; for (let a = 0; a < 8; a++) if (R.at(de.p[0] + Math.cos(a * .785) * 8, de.p[1] + Math.sin(a * .785) * 8) === S.OUT) edge = true;
    if (edge || mouthsAt.some(m => D(m, de.p) < 25) || lineD(de.p, wall) < 6) continue;   // the map edge, or I-95 (open)
    if (tryJoin(de)) continue;
    if ((de.r.c === 'service' || de.r.c === 'track') && tryLot(de)) continue;
    log.left.push(`${de.r.c} ${de.r.n || ''} at ${P1(de.p)}${de.r.c === 'service' ? '' : ' (turning circle)'}`);
  }

  // ---- 5. parking aisles: three or more short parallel service roads 6–30 m apart are one car park
  // each service road's longest straight piece is its aisle (a U-shaped road round two rows has two)
  const aisles = [];
  for (const r of data.roads) { if (r.c !== 'service' || lengthOf(r.p) > 400) continue;
    for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], e = r.p[i], l = D(a, e); if (l < 15 || l > 230) continue;
      aisles.push({ r, L: l, seg: [a, e], f: [(e[0] - a[0]) / l, (e[1] - a[1]) / l], m: [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2] }); } }
  const up = aisles.map((_, i) => i), find = i => up[i] === i ? i : (up[i] = find(up[i]));
  for (let i = 0; i < aisles.length; i++) for (let j = i + 1; j < aisles.length; j++) {
    const A = aisles[i], B = aisles[j]; if (Math.abs(A.f[0] * B.f[0] + A.f[1] * B.f[1]) < .97) continue;
    const v = [B.m[0] - A.m[0], B.m[1] - A.m[1]], gap = Math.abs(v[0] * -A.f[1] + v[1] * A.f[0]), along = Math.abs(v[0] * A.f[0] + v[1] * A.f[1]);
    if (gap < 6 || gap > 30 || along > (A.L + B.L) / 2 * .6) continue;
    up[find(i)] = find(j);
  }
  const groups = new Map(); aisles.forEach((a, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(a); });
  for (const g of groups.values()) {
    if (g.length < 3 || new Set(g.map(a => a.r)).size < 2) continue;
    const pts = []; for (const a of g) for (const p of a.seg) for (const s of [-1, 1]) pts.push([p[0] - a.f[1] * s * (a.r.w / 2 + 5.8), p[1] + a.f[0] * s * (a.r.w / 2 + 5.8)]);
    const ring = hull(pts).map(P1), A = area(ring); if (A > 30000) continue;
    // already a mapped car park?
    let n = 0, cov = 0; const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 3) for (let z = Math.min(...zs); z < Math.max(...zs); z += 3) if (inPoly(ring, x, z)) { n++; if (R.at(x, z) === S.PAVE) cov++; }
    if (cov / n > .5) continue;
    data.parking.push({ n: 'Parking', p: [...ring, ring[0]], gen: 'aisles' }); log.aisleLots.push(`${g.length} aisles, ${A.toFixed(0)} m² at ${P1(ring[0])}`);
  }
  return log;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist'), file = path.join(dist, 'grove-world.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8')), log = await connectRoads(data, dist);
  fs.writeFileSync(file, JSON.stringify(data));
  for (const [k, v] of Object.entries(log)) { console.log(`${k}: ${v.length}`); for (const s of v) console.log('  ' + s); }
}
