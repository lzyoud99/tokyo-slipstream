/* Coconut Grove drive surface: a 1 m raster over the district (pure JS, used by the physics and the Node
 * tests). Every cell holds a surface code; the physics reads grip from it and treats solid codes as walls.
 * Paint order (later wins): outside, land grass, bay water, inland water, parks, plazas/paths, parking,
 * buildings, roads, I-95 and its ramps, airport, docks, the dirt loop, barriers. Roads are painted over
 * buildings on purpose so an OSM drive into a parking structure never leaves a gap. */
// landmarks cut back from the motorway rather than dropped (grove-landmarks.mjs)
const CLIP_NOT_DROP = new Set(['w483481841']);
import { groundOutline, openRing } from './grove-landmark-shapes.mjs';
/* Claude (activity slice): no trees inside these discs [x, z, r]: the inside of the Bayshore Precision corners (the 27th
 * Avenue turn, the 27th split, the Tigertail curl and S, the Darwin turn and its end at Bayshore), the Chop Shop's apron
 * and the garage drive's mouth on 27th Avenue, so the turn-ins and entrances can be seen from the approach. */
export const SIGHT_LINES = [[-266, -136, 20], [-256, 54, 14], [-259, 198, 16], [-275, 208, 14], [-350, 266, 16], [-462, 133, 16], [-255, -123, 16], [-259, 14, 14]];
export const S = { OUT: 0, GRASS: 1, ROAD: 2, PAVE: 3, DIRT: 4, DOCK: 5, WATER: 6, BUILDING: 7, RUNWAY: 8, BARRIER: 9, SAND: 10, KERB: 11, TREE: 12 };
export const SURFACE = [
  { name: 'outside', grip: 0, solid: true }, { name: 'grass', grip: .58, drag: 2.2 }, { name: 'asphalt', grip: 1 }, { name: 'concrete', grip: .94 },
  { name: 'dirt', grip: .66, drag: .5, loose: true }, { name: 'dock', grip: .82 }, { name: 'water', grip: 0, solid: true },
  { name: 'building', grip: 0, solid: true }, { name: 'runway', grip: 1 }, { name: 'barrier', grip: 0, solid: true },
  { name: 'sand', grip: .5, drag: 3, loose: true }, { name: 'kerb', grip: .9 }, { name: 'tree base', grip: .9 }   // v110.43: the trunk is a round prop collider (grove-colliders), not the whole 1 m cell
];

export function buildRaster(data, design, cell = 1) {
  // bounds: the district, the airport and the full I-95 line, with a margin
  const all = [...data.outline, ...data.layout.airport.siteRing, ...data.layout.highway];
  const x0 = Math.floor(Math.min(...all.map(p => p[0])) - 40), x1 = Math.ceil(Math.max(...all.map(p => p[0])) + 40);
  const z0 = Math.floor(Math.min(...all.map(p => p[1])) - 40), z1 = Math.ceil(Math.max(...all.map(p => p[1])) + 40);
  const W = Math.ceil((x1 - x0) / cell), H = Math.ceil((z1 - z0) / cell);
  const codes = new Uint8Array(W * H);                       // all OUT
  const toCell = ([x, z]) => [(x - x0) / cell, (z - z0) / cell];
  const at = (x, z) => {
    const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell);
    if (cx < 0 || cz < 0 || cx >= W || cz >= H) return S.OUT;
    return codes[cz * W + cx];
  };

  // even-odd scanline fill of one or more rings; `test(code)` decides which cells may be overwritten
  function fill(rings, code, test = null) {
    rings = rings.filter(r => r && r.length > 2).map(r => r.map(toCell));
    if (!rings.length) return;
    let minY = Infinity, maxY = -Infinity;
    for (const r of rings) for (const p of r) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    const ys = Math.max(0, Math.floor(minY)), ye = Math.min(H - 1, Math.ceil(maxY));
    const xs = [];
    for (let y = ys; y <= ye; y++) {
      const cy = y + .5; xs.length = 0;
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, ay] = r[i], [bx, by] = r[j];
        if ((ay > cy) !== (by > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k] - .5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - .5));
        const row = y * W;
        for (let x = a; x <= b; x++) if (!test || test(codes[row + x])) codes[row + x] = code;
      }
    }
  }
  // thick polyline: each segment as a quad plus round joins
  function stroke(points, width, code, test = null) {
    const hw = width / 2;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      if (l < 1e-6) continue;
      const nx = -dz / l * hw, nz = dx / l * hw;
      fill([[[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]], code, test);
    }
    for (const p of points) disc(p, hw, code, test);
  }
  function disc([x, z], r, code, test = null) {
    const [cx, cz] = toCell([x, z]), rc = r / cell;
    for (let y = Math.max(0, Math.floor(cz - rc)); y <= Math.min(H - 1, Math.ceil(cz + rc)); y++)
      for (let xx = Math.max(0, Math.floor(cx - rc)); xx <= Math.min(W - 1, Math.ceil(cx + rc)); xx++)
        if ((xx + .5 - cx) ** 2 + (y + .5 - cz) ** 2 <= rc * rc) { const i = y * W + xx; if (!test || test(codes[i])) codes[i] = code; }
  }

  let landMask = null;
  const A = data.layout.airport;
  // district land (grass) and the airport site; then the bay (outside the coast) back to water
  fill([data.outline], S.GRASS);
  fill([A.siteRing], S.GRASS);
  {
    // water = district cells that are neither on the mainland nor on an island
    const land = new Uint8Array(W * H), save = codes.slice();
    codes.fill(0); fill([data.land], 1); for (const r of data.islands) fill([r], 1);
    land.set(codes); codes.set(save); landMask = land;
    for (let i = 0; i < codes.length; i++) if (codes[i] === S.GRASS && !land[i]) codes[i] = S.WATER;
    // keep the airport dry even where the relocated site overlaps old shoreline
    fill([A.siteRing], S.GRASS);
  }
  for (const w of data.water) fill([w.p], S.WATER, c => c !== S.OUT);
  for (const p of data.paths) stroke(p.p, p.c === 'cycleway' ? 2.4 : 1.8, S.PAVE, c => c === S.GRASS);
  for (const p of data.parking) fill([p.p], S.PAVE, c => c !== S.OUT && c !== S.WATER);
  for (const b of data.buildings) if (!b.part) fill([b.p], S.BUILDING, c => c !== S.OUT && c !== S.WATER);
  for (const r of data.roads) stroke(r.p, r.w, S.ROAD, c => c !== S.OUT || insideStreet(r));
  // I-95 (on the district edge, so painted over OUT) and its ramps
  stroke(design.i95.dense, design.i95.width, S.ROAD, () => true);   // the same curve the renderer draws
  stroke(design.i95.extN.slice(0, 13), design.i95.width, S.ROAD, () => true);   // north of the end, up to the barricade
  for (const j of data.layout.junctions) stroke(j.road, 9, S.ROAD, () => true);
  // a mapped building that the roads mostly cover (OSM areas along I-95 and its ramps) is dropped entirely: its
  // remaining cells become pavement and the renderer skips it (b.skip), so nothing is drawn where you can drive
  for (const b of data.buildings) {
    if (b.part) { b.skip = true; continue; }
    const xs = b.p.map(p => p[0]), zs = b.p.map(p => p[1]);
    let n = 0, solid = 0;
    for (let x = Math.min(...xs) + .5; x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs) + .5; z < Math.max(...zs); z += 1.5) {
      if (!inPoly(b.p, x, z)) continue; n++; if (at(x, z) === S.BUILDING) solid++;
    }
    // anything on or touching I-95 and its ramps is dropped as well (OSM areas mapped under the motorway)
    // footprint walls sampled every 2 m (a long wall can cross the carriageway with both corners clear of it)
    const wallPts = []; for (let i = 1; i < b.p.length; i++) { const a = b.p[i - 1], c = b.p[i], n2 = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2)); for (let k = 0; k < n2; k++) wallPts.push([a[0] + (c[0] - a[0]) * k / n2, a[1] + (c[1] - a[1]) * k / n2]); }
    const onHighway = wallPts.some(p => near(design.i95.dense, p, design.i95.width / 2 + 3) || data.layout.junctions.some(j => near(j.road, p, 6.5)))
      || design.i95.dense.some(q => inPoly(b.p, q[0], q[1]));
    if (onHighway && CLIP_NOT_DROP.has(b.id)) {
      // a landmark the planned motorway runs past (CocoWalk): cut it back from the carriageway instead of dropping it
      const ring = b.p[0][0] === b.p.at(-1)[0] && b.p[0][1] === b.p.at(-1)[1] ? b.p.slice(0, -1) : b.p.slice();
      const c = ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length], [0, 0]), hw = design.i95.dense, keep = design.i95.width / 2 + 4;
      let cut = ring;
      for (let i = 1; i < hw.length && cut.length > 2; i++) {
        const a = hw[i - 1], e = hw[i], dx = e[0] - a[0], dz = e[1] - a[1], l = Math.hypot(dx, dz);
        if (!cut.some(p => near([a, e], p, keep + 40))) continue;
        let nx = -dz / l, nz = dx / l; if ((c[0] - a[0]) * nx + (c[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
        const sd = p => (p[0] - a[0]) * nx + (p[1] - a[1]) * nz - keep, out = [];
        for (let j = 0; j < cut.length; j++) {
          const p = cut[j], q = cut[(j + 1) % cut.length], sp = sd(p), sq = sd(q);
          if (sp >= 0) out.push(p);
          if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
        }
        cut = out;
      }
      if (cut.length > 2) {
        fill([b.p], S.PAVE, c2 => c2 === S.BUILDING); b.p = [...cut, cut[0]];
        fill([b.p], S.BUILDING, c2 => c2 !== S.OUT && c2 !== S.WATER && c2 !== S.ROAD);
        b.skip = false; continue;
      }
    }
    b.skip = (n > 0 && solid / n < .6) || onHighway;
    if (b.skip) fill([b.p], S.PAVE, c => c === S.BUILDING);
  }
  // every building that is drawn is solid all the way through: a mapped street or lawn crossing a kept footprint
  // (service lanes under a podium, courtyards) would otherwise let a car drive through a wall
  // A small building that a mapped service lane runs through (a campus drive between outbuildings, a carport over
  // a lane) is dropped instead, so the lane stays open; larger buildings close the lane.
  for (const b of data.buildings) {
    if (b.skip) continue;
    let a2 = 0; for (let i = 1; i < b.p.length; i++) a2 += b.p[i - 1][0] * b.p[i][1] - b.p[i][0] * b.p[i - 1][1];
    if (Math.abs(a2 / 2) > 1500) continue;
    const crossed = data.roads.some(r => r.c === 'service' && r.p.some((p, i) => i && segCrossesPoly(r.p[i - 1], p, b.p)));
    if (crossed) { b.skip = true; b.laneSkip = true; fill([b.p], S.PAVE, c => c === S.BUILDING); for (const r of data.roads) if (r.c === 'service') stroke(r.p, r.w, S.ROAD, c => c === S.PAVE); }
  }
  for (const b of data.buildings) if (!b.skip) fill([b.p], S.BUILDING, c => c !== S.OUT && c !== S.WATER);
  // v110.47 (QA): landmarks drawn on another outline at ground level (the Grand Bay towers stand on their twisted
  // floor plate, not on the OSM footprint) are solid where drawn: the footprint's cells go back to paving, the drawn
  // ground outline is filled, and the exact edges below use it (b.solidRing)
  { const byId = new Map(data.buildings.map(b => [b.id, b]));
    for (const b of data.buildings) { if (b.skip) continue; const g = groundOutline(b, id => byId.get(id) && openRing(byId.get(id).p)); if (!g) continue;
      fill([b.p], S.PAVE, c => c === S.BUILDING); fill([g], S.BUILDING, c => c !== S.OUT && c !== S.WATER); b.solidRing = [...g, g[0]]; } }
  // airport: site grass, aprons, runways, taxiways, roads, buildings
  fill([A.apron], S.PAVE); fill([A.cargoApron], S.PAVE); fill([A.parking], S.PAVE);
  for (const r of A.runways) stroke([r.from, r.to], r.width + 6, S.RUNWAY, () => true);
  for (const t of A.taxiways) stroke(t, 9, S.RUNWAY, () => true);
  stroke(A.terminalRoad, 9, S.ROAD, () => true); stroke(A.highwayRoad, 9, S.ROAD, () => true);
  fill([A.terminal], S.BUILDING); for (const h of A.hangars) fill([h], S.BUILDING);
  for (const c of A.concourses) stroke(c.roof, 10, S.BUILDING, () => true);
  // parked jets: the fuselage and the engines are solid to the car (it drives under the wings)
  for (const j of design.jets) {
    const f = [Math.sin(j.h), Math.cos(j.h)], sd = [Math.cos(j.h), -Math.sin(j.h)], P = (a, b) => [j.x + (f[0] * a + sd[0] * b) * j.k, j.z + (f[1] * a + sd[1] * b) * j.k];
    stroke([P(-17, 0), P(19, 0)], 4.2 * j.k, S.BUILDING, c => c !== S.OUT);
    for (const s of [-1, 1]) stroke([P(-1.5, s * 7), P(4, s * 7)], 2 * j.k, S.BUILDING, c => c !== S.OUT);
  }
  // docks: platforms over the water
  for (const d of data.docks) { if (d.closed) fill([d.p], S.DOCK, () => true); else stroke(d.p, 2.6, S.DOCK, () => true); }
  // gangways: a dock that stops short of the sea wall gets a short walkway to the nearest dry ground
  const gangways = [];   // drawn as plank ribbons by the renderer (the same segments the raster paints)
  const dry = c => c === S.ROAD || c === S.PAVE || c === S.GRASS;
  for (const d of data.docks) {
    for (const end of [d.p[0], d.p.at(-1), ...d.p]) {
      const near = nearest({ at: (x, z) => at(x, z), cell }, end[0], end[1], dry, 12);
      if (!near) continue;
      if (Math.hypot(near[0] - end[0], near[1] - end[1]) > 1.2) { stroke([end, near], 2.6, S.DOCK, c => c === S.WATER || c === S.OUT); gangways.push([end, near]); }
      break;
    }
  }
  // docks the mapped piers leave floating: a longer gangway (up to 45 m) to dry land or to a connected pier
  for (const d of data.docks) {
    const end = d.p[0];
    if (nearest({ at: (x, z) => at(x, z), cell }, end[0], end[1], dry, 12)) continue;
    let near2 = null, bd = 45;
    for (const q of d.p) { const n2 = nearest({ at: (x, z) => at(x, z), cell }, q[0], q[1], dry, 45); if (n2) { const dd = Math.hypot(n2[0] - q[0], n2[1] - q[1]); if (dd < bd) { bd = dd; near2 = [q, n2]; } } }
    if (near2) { stroke(near2, 2.6, S.DOCK, c => c === S.WATER || c === S.OUT); gangways.push(near2); }
  }
  // the Regatta Park dirt loop, its run-off aprons and the entry lane from Pan American Drive
  const T = design.track;
  stroke([...T.center, T.center[0]], T.width + 4, S.DIRT, c => c === S.GRASS || c === S.PAVE);
  stroke([...T.center, T.center[0]], T.width, S.DIRT, c => c !== S.WATER && c !== S.BUILDING);
  stroke(T.entry, T.entryWidth, S.DIRT, c => c !== S.WATER && c !== S.BUILDING && c !== S.ROAD);
  // ---- streets that end inside the district get a turning circle (cul-de-sac)
  const ends = new Map(), keyOf = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);
  for (const r of data.roads) r.p.forEach((p, i) => { const k = keyOf(p); ends.set(k, (ends.get(k) || 0) + (i === 0 || i === r.p.length - 1 ? 1 : 2)); });
  const culdesacs = [];
  for (const r of data.roads) {
    if (r.c !== 'residential' && r.c !== 'unclassified' && r.c !== 'tertiary') continue;
    for (const p of [r.p[0], r.p.at(-1)]) {
      if (ends.get(keyOf(p)) !== 1 || at(p[0], p[1]) !== S.ROAD) continue;
      let edge = false; for (let a = 0; a < 8 && !edge; a++) for (const d of [10, 20, 28]) { const c = at(p[0] + Math.cos(a * Math.PI / 4) * d, p[1] + Math.sin(a * Math.PI / 4) * d); if (c === S.OUT || c === S.WATER) edge = true; }
      if (edge) continue;
      const rad = Math.max(6.5, r.w / 2 + 3.5);
      culdesacs.push({ x: p[0], z: p[1], r: rad });
      disc(p, rad, S.ROAD, c => c === S.GRASS || c === S.PAVE);
    }
  }
  // ---- driveways: each house and small building gets a paved drive to the nearest street
  const roadPts = [], G = 20, grid = new Map();
  for (const r of data.roads) {
    if (!['residential', 'unclassified', 'service', 'tertiary', 'secondary', 'living_street'].includes(r.c)) continue;
    for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let t = 0; t <= l; t += 2) { const q = { x: a[0] + (b[0] - a[0]) * t / l, z: a[1] + (b[1] - a[1]) * t / l, w: r.w }; const k = Math.floor(q.x / G) + ',' + Math.floor(q.z / G); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); } }
  }
  const driveways = [];
  for (const b of data.buildings) {
    if (b.skip || b.h > 12.5) continue;
    const ring = b.p, cx = ring.reduce((s2, p) => s2 + p[0], 0) / ring.length, cz = ring.reduce((s2, p) => s2 + p[1], 0) / ring.length;
    let best = null, bd = 34;
    for (let gx = Math.floor(cx / G) - 2; gx <= Math.floor(cx / G) + 2; gx++) for (let gz = Math.floor(cz / G) - 2; gz <= Math.floor(cz / G) + 2; gz++)
      for (const q of grid.get(gx + ',' + gz) || []) { const d = Math.hypot(q.x - cx, q.z - cz); if (d < bd) { bd = d; best = q; } }
    if (!best) continue;
    // start at the wall facing the street (the footprint point nearest the road point)
    let s0 = ring[0], sd = Infinity;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], c2 = ring[(i + 1) % ring.length]; for (let t = 0; t <= 1; t += .1) { const p = [a[0] + (c2[0] - a[0]) * t, a[1] + (c2[1] - a[1]) * t], d = Math.hypot(p[0] - best.x, p[1] - best.z); if (d < sd) { sd = d; s0 = p; } } }
    if (sd < 2.5) continue;
    const ux = (best.x - s0[0]) / sd, uz = (best.z - s0[1]) / sd, end = [best.x - ux * best.w / 2 * .6, best.z - uz * best.w / 2 * .6];
    let clear = true;
    for (let t = 1.5; t < sd - best.w / 2; t += 1) { const c = at(s0[0] + ux * t, s0[1] + uz * t); if (c === S.BUILDING || c === S.WATER || c === S.OUT || c === S.DIRT) { clear = false; break; } }
    if (!clear) continue;
    const startP = [s0[0] + ux * .2, s0[1] + uz * .2];
    driveways.push([startP, end]);
    stroke([startP, end], 3, S.PAVE, c => c === S.GRASS);
  }
  // ---- trees (solid trunks): palms along the bayfront streets, shade trees on residential streets and in parks
  const trees = [];
  let tseed = 1234567; const trnd = () => (tseed = (tseed * 16807) % 2147483647) / 2147483647;
  const treeOK = (x, z) => {
    if (at(x, z) !== S.GRASS) return false;
    for (const [dx, dz] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5], [1.8, 1.8], [-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8]]) { const c = at(x + dx, z + dz); if (c === S.BUILDING || c === S.ROAD || c === S.DIRT || c === S.TREE) return false; }
    const T2 = design.track; if (T2.center.some(p => Math.hypot(p[0] - x, p[1] - z) < T2.width / 2 + 6)) return false;
    if (SIGHT_LINES.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2])) return false;
    return true;
  };
  const addTree = (x, z, kind) => { if (!treeOK(x, z)) return; trees.push({ x, z, kind, seed: Math.floor(trnd() * 1e6) }); const cx2 = Math.floor((x - x0) / cell), cz2 = Math.floor((z - z0) / cell); codes[cz2 * W + cx2] = S.TREE; };
  const palmStreet = /bayshore|main highway|mcfarlane|grand avenue|tigertail|pan american|darwin|aviation/i;
  for (const r of data.roads) {
    const palmy = palmStreet.test(r.n), leafy = r.c === 'residential' || r.c === 'unclassified' || r.c === 'tertiary';
    if (!palmy && !leafy) continue;
    const spacing = palmy ? 17 : 21;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 6) continue;
      const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      for (let t = spacing / 2; t < l; t += spacing) for (const sd of [-1, 1]) {
        if (!palmy && trnd() < .35) continue;
        const off = r.w / 2 + 2.6, x = a[0] + (b[0] - a[0]) * t / l + nx * sd * off, z = a[1] + (b[1] - a[1]) * t / l + nz * sd * off;
        addTree(x, z, palmy || trnd() < .25 ? 'palm' : 'tree');
      }
    }
  }
  for (const g of data.greens) {
    if (g.p.length < 4) continue;
    const xs = g.p.map(p => p[0]), zs = g.p.map(p => p[1]), mnx = Math.min(...xs), mxx = Math.max(...xs), mnz = Math.min(...zs), mxz = Math.max(...zs);
    const count = Math.min(70, Math.floor((mxx - mnx) * (mxz - mnz) / 1500));
    for (let k = 0; k < count; k++) {
      const x = mnx + trnd() * (mxx - mnx), z = mnz + trnd() * (mxz - mnz);
      if (!inPoly(g.p, x, z)) continue;
      let water = false; for (const [dx, dz] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) if (at(x + dx, z + dz) === S.WATER) water = true;
      addTree(x, z, water || trnd() < .3 ? 'palm' : 'tree');
    }
  }
  // dirt loop fences (solid)
  // (v110.47 QA: the dirt-loop fences are exact rail colliders now (grove-colliders addLine), not 0.5 m strokes that
  // missed cells on this 1 m grid)
  // ---- docks: access lanes from where each dock lands to the nearest street (no lawn crossing)
  const accessLanes = [];
  for (const d of data.docks) {
    let land = null;
    for (const p of [d.p[0], d.p.at(-1), ...d.p]) { const q = nearest({ at: (x, z) => at(x, z), cell }, p[0], p[1], c => c === S.GRASS || c === S.PAVE || c === S.ROAD, 14); if (q) { land = q; break; } }
    if (!land || at(land[0], land[1]) === S.ROAD) continue;
    let best = null, bd = 70;
    for (let gx = Math.floor(land[0] / G) - 4; gx <= Math.floor(land[0] / G) + 4; gx++) for (let gz = Math.floor(land[1] / G) - 4; gz <= Math.floor(land[1] / G) + 4; gz++)
      for (const q of grid.get(gx + ',' + gz) || []) { const dd = Math.hypot(q.x - land[0], q.z - land[1]); if (dd < bd) { bd = dd; best = q; } }
    if (!best) continue;
    const ux = (best.x - land[0]) / bd, uz = (best.z - land[1]) / bd;
    let ok = true; for (let t = 0; t < bd; t += 1) { const c = at(land[0] + ux * t, land[1] + uz * t); if (c === S.BUILDING || c === S.WATER || c === S.TREE || c === S.BARRIER || c === S.DIRT) { ok = false; break; } }
    if (!ok) continue;
    accessLanes.push([land, [best.x, best.z]]); stroke([land, [best.x, best.z]], 3.4, S.PAVE, c => c === S.GRASS);
  }
  // I-95 jersey barriers
  // 1.5 m: a thin stroke along a cell boundary could paint no cells at all (a hole in the wall); 1.5 m always seals
  for (const b of design.barriers) stroke(b, 1.5, S.BARRIER, () => true);
  // Designated connections: a street pocket that only ever met the motorway at grade (no ramp) would be sealed off by
  // the solid inner wall. Where such a pocket's street reaches the wall, the wall opens (one opening per pocket, the
  // street end nearest the carriageway) so the neighbourhood stays playable; everywhere else the wall stays closed.
  // design.barriers is split at each opening (so the drawn wall has the same gap) and the openings are listed in
  // design.i95.connections for the junction markings.
  design.i95.connections = [];
  {
    const drive = c => c === S.ROAD || c === S.PAVE || c === S.DIRT || c === S.DOCK || c === S.RUNWAY || c === S.KERB;
    const flood = () => { const seen = new Uint8Array(W * H), q = [], g = design.garage.exit;
      const start = Math.floor(g.z - z0) * W + Math.floor(g.x - x0); seen[start] = 1; q.push(start);
      while (q.length) { const i = q.pop(), x = i % W, y = (i - x) / W;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!seen[j] && drive(codes[j])) { seen[j] = 1; q.push(j); } } }
      return seen; };
    const wallLine = design.barriers.filter(b => b.length > 40 && b !== design.i95.outerWall);   // the inner runs
    const nearest = p => { let best = null; for (const b of wallLine) for (let i = 1; i < b.length; i++) { const a = b[i - 1], c = b[i], dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!best || d < best.d) best = { d, q }; } return best; };
    for (let round = 0; round < 12; round++) {
      const seen = flood(); let cand = null;
      for (const r of data.roads) for (const p of r.p) {
        const ci = Math.floor(p[1] - z0) * W + Math.floor(p[0] - x0); if (ci < 0 || ci >= W * H || codes[ci] !== S.ROAD || seen[ci]) continue;
        const w = nearest(p); if (w && w.d < 10 && (!cand || w.d < cand.w.d)) cand = { p, w, r };
      }
      if (!cand) break;
      // open: the street to the wall and through it onto the carriageway's edge, street width (min 8 m)
      const hwN = design.i95.dense.reduce((m, q) => Math.hypot(q[0] - cand.w.q[0], q[1] - cand.w.q[1]) < Math.hypot(m[0] - cand.w.q[0], m[1] - cand.w.q[1]) ? q : m), dx = cand.w.q[0] - hwN[0], dz = cand.w.q[1] - hwN[1], l = Math.hypot(dx, dz) || 1;
      const edge = [hwN[0] + dx / l * 11, hwN[1] + dz / l * 11], width = Math.max(8, cand.r.w);
      stroke([cand.p, cand.w.q, edge], width, S.ROAD, c => c === S.BARRIER || c === S.GRASS || c === S.TREE || c === S.KERB || c === S.PAVE);
      design.i95.connections.push({ at: cand.w.q, street: cand.r.n || cand.r.c, from: cand.p, width, edge });
    }
    // split the drawn inner walls at the openings
    if (design.i95.connections.length) {
      const out = [];
      for (const b of design.barriers) {
        if (!wallLine.includes(b)) { out.push(b); continue; }
        let run = [];
        for (const p of b) { const gap = design.i95.connections.some(c => Math.hypot(c.at[0] - p[0], c.at[1] - p[1]) < c.width / 2 + 1.5); if (gap) { if (run.length > 1) out.push(run); run = []; } else run.push(p); }
        if (run.length > 1) out.push(run);
      }
      design.barriers.length = 0; design.barriers.push(...out);
    }
  }
  function insideStreet() { return false; }
  function near(line, p, d) {
    for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); if (Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) < d) return true; }
    return false;
  }
  function segCrossesPoly(a, b, poly) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1));
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (inPoly(poly, x, z)) return true; }
    return false;
  }
  function inPoly(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }

  const solid = code => !!SURFACE[code]?.solid;
  const landAt = (x, z) => { const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell); return cx >= 0 && cz >= 0 && cx < W && cz < H ? !!landMask[cz * W + cx] : true; };
  // the garage forecourt: from the service drive to the door in the tower face
  { const G = design.garage, fore = [[G.entry.x, G.door.z], [G.door.x + .4, G.door.z]];
    stroke(fore, 7, S.PAVE, c => c !== S.OUT && c !== S.WATER && c !== S.ROAD && c !== S.BUILDING); driveways.push(fore); G.forecourt = fore; }
  /* v110.47 (QA) exact edges. The 1 m cells put a building's or a wall's solid edge up to ~1.2 m inside or outside
   * what is drawn (a cell is solid when its centre is). Along every drawn building footprint and every jersey wall
   * (0.64 m at its base), the cells within reach of the outline remember those shapes, and there the true shape
   * decides: inside the footprint / within 0.32 m of the wall line is solid, outside is the open surface next to it.
   * Everything else (water, the map edge, airport buildings, deep inside a footprint) stays the raster's. */
  const edgeOf = new Map(), shapes = [];
  const markBand = (sh, a, b, reach) => {
    const xa = Math.floor(Math.min(a[0], b[0]) - reach - x0), xb = Math.ceil(Math.max(a[0], b[0]) + reach - x0), za = Math.floor(Math.min(a[1], b[1]) - reach - z0), zb = Math.ceil(Math.max(a[1], b[1]) + reach - z0);
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
    for (let cz = Math.max(0, za); cz <= Math.min(H - 1, zb); cz++) for (let cx = Math.max(0, xa); cx <= Math.min(W - 1, xb); cx++) {
      const px = x0 + cx + .5, pz = z0 + cz + .5, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
      if (Math.hypot(a[0] + dx * t - px, a[1] + dz * t - pz) > reach) continue;
      const i = cz * W + cx; let l = edgeOf.get(i); if (!l) edgeOf.set(i, l = []); if (l[l.length - 1] !== sh) l.push(sh);
    }
  };
  for (const b of data.buildings) { if (b.skip || b.part || !b.p || b.p.length < 3) continue; const ring = b.solidRing || b.p, sh = { poly: ring, code: S.BUILDING }; shapes.push(sh);
    for (let i = 1; i < ring.length; i++) markBand(sh, ring[i - 1], ring[i], 1.8);
    if (b.solidRing) for (let i = 1; i < b.p.length; i++) markBand(sh, b.p[i - 1], b.p[i], 1.8); }   // the old footprint's edge cells too
  for (const w of design.barriers) { const sh = { line: w, hw: .32, code: S.BARRIER }; shapes.push(sh); for (let i = 1; i < w.length; i++) markBand(sh, w[i - 1], w[i], 1.6); }
  // a band cell deep inside another building (two footprints close together) must know that building too
  for (const sh of shapes) { if (!sh.poly) continue; const xs = sh.poly.map(q => q[0]), zs = sh.poly.map(q => q[1]);
    for (let cz = Math.max(0, Math.floor(Math.min(...zs) - z0)); cz <= Math.min(H - 1, Math.ceil(Math.max(...zs) - z0)); cz++) for (let cx = Math.max(0, Math.floor(Math.min(...xs) - x0)); cx <= Math.min(W - 1, Math.ceil(Math.max(...xs) - x0)); cx++) {
      const i = cz * W + cx, l = edgeOf.get(i); if (!l || l.includes(sh)) continue;
      // any part of the cell inside the polygon (its centre or a corner)
      const px = x0 + cx, pz = z0 + cz; if (inPoly(sh.poly, px + .5, pz + .5) || inPoly(sh.poly, px + .02, pz + .02) || inPoly(sh.poly, px + .98, pz + .02) || inPoly(sh.poly, px + .02, pz + .98) || inPoly(sh.poly, px + .98, pz + .98)) l.push(sh);
    } }
  const distLine = (line, x, z) => { let d = Infinity; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
  // the open surface beside an edge cell (what a solid-coded cell outside the true shape really is)
  const openNear = i => { const cx = i % W, cz = (i - cx) / W, n = new Map(); for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= W || z >= H) continue; const c = codes[z * W + x]; if (!SURFACE[c].solid) n.set(c, (n.get(c) || 0) + 1); } let best = S.PAVE, bn = 0; for (const [c, k] of n) if (k > bn) { bn = k; best = c; } return best; };
  const openCache = new Map();
  /* the exact code at a point: the raster's, corrected along drawn building and wall outlines */
  const codeAt = (x, z) => {
    const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell);
    if (cx < 0 || cz < 0 || cx >= W || cz >= H) return S.OUT;
    const i = cz * W + cx, c = codes[i], list = edgeOf.get(i);
    if (!list || (c !== S.BUILDING && c !== S.BARRIER && SURFACE[c].solid)) return c;   // water / the edge of the map stay
    for (const sh of list) if (sh.poly ? inPoly(sh.poly, x, z) : distLine(sh.line, x, z) < sh.hw) return sh.code;
    if (c !== S.BUILDING && c !== S.BARRIER) return c;
    let o = openCache.get(i); if (o === undefined) openCache.set(i, o = openNear(i)); return o;
  };
  const solidAt = (x, z) => SURFACE[codeAt(x, z)].solid;
  return { x0, z0, W, H, cell, codes, at, codeAt, solidAt, edgeCells: edgeOf.size, landAt, solid, gangways, driveways, culdesacs, trees, accessLanes, grip: code => SURFACE[code]?.grip ?? .5, surface: code => SURFACE[code] };
}

/* Nearest cell matching `ok` to (x, z), searching outwards in rings (for snapping markers and spawns). */
export function nearest(raster, x, z, ok, maxR = 120) {
  for (let r = 0; r <= maxR; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const px = x + dx * raster.cell, pz = z + dz * raster.cell;
      if (ok(raster.at(px, pz))) return [px, pz];
    }
  }
  return null;
}

/* Connected drivable region from a start point (4-neighbour flood fill over non-solid cells). */
export const ROAD_ONLY = c => c === S.ROAD || c === S.PAVE || c === S.DIRT || c === S.DOCK || c === S.RUNWAY || c === S.KERB;
export function reachable(raster, x, z, drivableTest = null) {
  const { W, H, codes, cell, x0, z0 } = raster, seen = new Uint8Array(W * H);
  const sx = Math.floor((x - x0) / cell), sz = Math.floor((z - z0) / cell), q = new Int32Array(W * H);
  let h = 0, t = 0; q[t++] = sz * W + sx; seen[sz * W + sx] = 1;
  const drivable = drivableTest || (c => c === S.ROAD || c === S.PAVE || c === S.DIRT || c === S.DOCK || c === S.RUNWAY || c === S.KERB || c === S.GRASS || c === S.SAND);
  while (h < t) {
    const i = q[h++], cx = i % W, cz = (i - cx) / W;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const j = nz * W + nx; if (seen[j] || !drivable(codes[j])) continue;
      seen[j] = 1; q[t++] = j;
    }
  }
  return { seen, has: (px, pz) => { const cx = Math.floor((px - x0) / cell), cz = Math.floor((pz - z0) / cell); return cx >= 0 && cz >= 0 && cx < W && cz < H && !!seen[cz * W + cx]; } };
}

/* Put each marker on the nearest cell you can drive to on roads (so every entrance is reachable). */
export function snapMarkers(raster, markers, reach) {
  for (const m of markers) {
    if (!m.radius) continue;
    const p = nearest(raster, m.x, m.z, c => ROAD_ONLY(c), 150);
    let best = null;
    for (let r = 0; r <= 150 && !best; r += 1) {
      for (let k = 0; k < 64 && !best; k++) {
        const a = k / 64 * Math.PI * 2, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
        if (ROAD_ONLY(raster.at(x, z)) && (!reach || reach.has(x, z))) best = [x, z];
      }
    }
    const q = best || p;
    if (q) { m.x = q[0]; m.z = q[1]; }
  }
  return markers;
}
