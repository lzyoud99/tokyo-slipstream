/* Coconut Grove checks (node tools/grove/test-grove.mjs [out.png-prefix]):
 *  - the drive-surface raster builds;
 *  - everything that must be reachable by car is connected to the garage exit (flood fill over drivable cells);
 *  - optional: writes the raster as a raw RGB dump for a debug image. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, reachable, nearest, snapMarkers, S, ROAD_ONLY } from '../../dist/grove-raster.mjs';
import { buildRoadGraph, makeTraffic, parkingSlots, walkways, poseOn, laneOf, lanesOf } from '../../dist/grove-traffic.mjs';
const overlapScan = { ticks: 0, frames: 0 };
// two moving cars whose 4.6 x 1.9 m hitboxes intersect (separating-axis test on the two headings)
function anyOverlap(cars) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; if (a.speed < .5 && b.speed < .5) continue;
    if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9) continue;
    const ax = [[Math.sin(a.heading), Math.cos(a.heading)], [Math.cos(a.heading), -Math.sin(a.heading)]], bx = [[Math.sin(b.heading), Math.cos(b.heading)], [Math.cos(b.heading), -Math.sin(b.heading)]];
    const d = [b.x - a.x, b.z - a.z]; let sep = false;
    for (const n of [...ax, ...bx]) {
      const ra = a.length / 2 * Math.abs(ax[0][0] * n[0] + ax[0][1] * n[1]) + a.width * Math.abs(ax[1][0] * n[0] + ax[1][1] * n[1]);
      const rb = b.length / 2 * Math.abs(bx[0][0] * n[0] + bx[0][1] * n[1]) + b.width * Math.abs(bx[1][0] * n[0] + bx[1][1] * n[1]);
      if (Math.abs(d[0] * n[0] + d[1] * n[1]) > ra + rb) { sep = true; break; }
    }
    if (!sep) return true;
  }
  return false;
}
function inPolyT(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }
function edgeDist(poly, x, z) { let m = 1e9; for (let i = 1; i < poly.length; i++) { const a = poly[i - 1], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return m; }
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data);
let t = performance.now();
const R = buildRaster(data, design);
console.log('raster', R.W + 'x' + R.H, 'built in', (performance.now() - t).toFixed(0), 'ms');
const counts = {}; for (const c of R.codes) counts[c] = (counts[c] || 0) + 1;
console.log('cells', Object.fromEntries(Object.entries(S).map(([k, v]) => [k, counts[v] || 0])));
const g = design.garage.exit;
console.log('garage door surface', R.surface(R.at(design.garage.door.x, design.garage.door.z)).name, '· entry', R.surface(R.at(design.garage.entry.x, design.garage.entry.z)).name);
console.log('garage exit surface', R.surface(R.at(g.x, g.z)).name);
t = performance.now();
const reach = reachable(R, g.x, g.z, ROAD_ONLY);   // roads, lots, docks, runways and the dirt loop only (no lawns)
console.log('flood fill', (performance.now() - t).toFixed(0), 'ms');
snapMarkers(R, design.markers, reach);
const reachAll = reachable(R, g.x, g.z);   // including lawns
const roadOK = c => c === S.ROAD || c === S.PAVE || c === S.DOCK || c === S.RUNWAY || c === S.DIRT;
const checks = [
  ['I-95 north end', design.i95.northEntry], ['I-95 at SW 27th Ave ramp', { x: data.layout.junctions[0].road.at(-1)[0], z: data.layout.junctions[0].road.at(-1)[1] }],
  ['I-95 at Grand Ave ramp', { x: data.layout.junctions[1].road.at(-1)[0], z: data.layout.junctions[1].road.at(-1)[1] }],
  ['airport terminal road', { x: data.layout.airport.terminalRoad.at(-1)[0], z: data.layout.airport.terminalRoad.at(-1)[1] }],
  ['runway 08L', { x: data.layout.airport.runways[0].from[0], z: data.layout.airport.runways[0].from[1] }],
  ['runway 12/30', { x: data.layout.airport.runways[3].to[0], z: data.layout.airport.runways[3].to[1] }],
  ['dirt loop start', design.track.start], ['dirt loop gate (Pan American Dr)', design.track.gate],
  ...design.markers.filter(m => m.radius).map(m => [m.name + ' marker', m])
];
let fail = 0;
for (const [name, p] of checks) {
  const snap = nearest(R, p.x, p.z, roadOK, 60);
  const ok = snap && reach.has(snap[0], snap[1]);
  if (!ok) fail++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name.padEnd(36), snap ? 'at ' + snap.map(v => v.toFixed(0)).join(',') + ' ' + R.surface(R.at(snap[0], snap[1])).name : 'no drivable cell nearby');
}
// road gaps: every mapped road point inside the district must join the garage's road network (no islands)
{
  let pts = 0, off = 0; const islands = new Map();
  for (const r of data.roads) for (const p of r.p) {
    if (R.at(p[0], p[1]) !== S.ROAD) continue; pts++;
    if (!reach.has(p[0], p[1])) { off++; islands.set(r.n || r.c, (islands.get(r.n || r.c) || 0) + 1); }
  }
  const okRoads = off / pts < .01;
  if (!okRoads) fail++;
  console.log((okRoads ? 'OK  ' : 'FAIL') + ' road network connected'.padEnd(37), `${pts - off}/${pts} road points joined to the garage` + (off ? ' · cut off: ' + [...islands].slice(0, 6).map(([k, v]) => k + ' ' + v).join(', ') : ''));
}
// street life: 40 cars for 2 simulated minutes on the street graph
{
  const graph = buildRoadGraph(data, R), tr = makeTraffic(graph);
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cars = Array.from({ length: 40 }, () => ({ length: 4.6, width: .95 })); tr.setFleet(cars); cars.forEach(c => tr.place(c, null));
  const start = cars.map(c => [c.x, c.z]); let off = 0, samples = 0, redStops = 0, runRed = 0, laneSamples = 0, laneMiss = 0, multiLane = 0;
  for (let i = 0; i < 60 * 120; i++) {
    tr.update(cars, 1 / 60, i / 60, null);
    for (const c of cars) { if (c.recycle) { c.recycle = false; tr.place(c, null); } if (c.atLight === 'red' && c.speed < .3) redStops++; if (c.atLight === 'red' && c.speed > 8 && c.edge.L - c.s < 6) runRed++; }
    if (i % 30 === 0) for (const c of cars) { samples++; const k = R.at(c.x, c.z); if (k !== S.ROAD && k !== S.PAVE) off++; }
    // lanes (v110.38): away from junctions, every car sits on one of its street's lane centres, never between two
    if (i % 30 === 0 && i > 600) for (const c of cars) { if (c.dynamic || c.s < 20 || c.edge.L - c.s < 20) continue;
      const p = poseOn(c.edge, c.s, c.dir, 0), lat = (c.x - p.x) * -Math.cos(p.heading) + (c.z - p.z) * Math.sin(p.heading);
      const L = lanesOf(c.edge), miss = Math.min(...L.map(l => Math.abs(l - lat))); laneSamples++; if (miss > .3) laneMiss++; if (L.length > 1) multiLane++; }
    if (i % 3 === 0) { overlapScan.ticks++; if (anyOverlap(cars)) { overlapScan.frames++; } }
  }
  overlapScan.frames = overlapScan.frames || 0;
  const moved = cars.filter((c, i) => Math.hypot(c.x - start[i][0], c.z - start[i][1]) > 50).length;
  const ok = moved >= 34 && off / samples < .03 && redStops > 0 && overlapScan.frames === 0;
  if (!ok) fail++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' district traffic'.padEnd(37), `${graph.edges.length} streets, ${graph.lights.length} signals · ${moved}/40 cars travelled · ${(100 - off / samples * 100).toFixed(1)}% on the road · stopped at red lights · ${runRed} late reds · moving overlaps in ${overlapScan.frames}/${overlapScan.ticks} ticks`);
  { const lok = laneSamples > 200 && laneMiss / laneSamples < .01 && multiLane > 20; if (!lok) fail++;
    console.log((lok ? 'OK  ' : 'FAIL') + ' traffic keeps to its lanes'.padEnd(37), `${laneSamples - laneMiss}/${laneSamples} mid-street samples on a lane centre (±0.3 m) · ${multiLane} on two-lane streets`); }
  console.log('     parking slots ' + parkingSlots(data, R, rnd).length + ' · walkways ' + walkways(data, R).length + ' · driveways ' + R.driveways.length + ' · turning circles ' + R.culdesacs.length + ' · trees ' + R.trees.length);
}
// QA (v110.31 retest): Heavy traffic around the parked player at the garage, mixed cars and 11 m buses, as in the
// game (spawn 40-320 m out, recycle beyond 420 m to 160-380 m), six seeds x 2 minutes
{
  const graph = buildRoadGraph(data, R), player = { x: design.garage.exit.x, z: design.garage.exit.z, speed: 0 };
  const sizes = [[4.6, .95], [5.2, 1.0], [4.4, .9], [6.0, 1.1], [11, 1.3]]; let ticks = 0, bad = 0, moved = 0;
  for (let seed = 1; seed <= 6; seed++) {
    let sd = seed * 7919; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, tr = makeTraffic(graph, rnd);
    const cars = Array.from({ length: 40 }, (_, i) => ({ length: sizes[i % 5][0], width: sizes[i % 5][1] }));
    tr.setFleet(cars); cars.forEach(c => tr.place(c, player, 40, 320)); const start = cars.map(c => [c.x, c.z]);
    for (let i = 0; i < 60 * 120; i++) {
      tr.update(cars, 1 / 60, i / 60, player);
      for (const c of cars) if (c.recycle || Math.hypot(c.x - player.x, c.z - player.z) > 420) { c.recycle = false; tr.place(c, player, 160, 380); }
      if (i % 3 === 0) { ticks++; if (anyOverlap(cars)) bad++; }
    }
    moved += cars.filter((c, i) => Math.hypot(c.x - start[i][0], c.z - start[i][1]) > 50).length;
  }
  const ok = bad === 0 && moved >= 6 * 30; if (!ok) fail++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' heavy traffic at the garage'.padEnd(37), `moving overlaps in ${bad}/${ticks} ticks · ${moved}/240 cars travelled 50 m+`);
}
// QA (v110.30 audit): I-95 lanes clear, traffic lanes clear, rendered buildings solid, garage lead-in
{
  const solidAt = (x, z) => R.solid(R.at(x, z));
  // I-95: centreline and the six lane centres, every 2 m
  const hw = design.i95.dense; let hwBad = [];
  for (let i = 1; i < hw.length; i++) {
    const a = hw[i - 1], b = hw[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    for (let d = 0; d < l; d += 2) for (const o of [0, -1.9, 1.9, -5.55, 5.55, -9.2, 9.2]) {
      const x = a[0] + (b[0] - a[0]) * d / l + nx * o, z = a[1] + (b[1] - a[1]) * d / l + nz * o;
      if (solidAt(x, z)) hwBad.push([x.toFixed(0), z.toFixed(0), R.surface(R.at(x, z)).name]);
    }
  }
  const okHw = !hwBad.length; if (!okHw) fail++;
  console.log((okHw ? 'OK  ' : 'FAIL') + ' I-95 lanes clear'.padEnd(37), hwBad.length ? hwBad.length + ' blocked samples, e.g. ' + hwBad.slice(0, 4).map(p => p.join(' ')).join(' · ') : 'centreline and six lanes clear');
  // every traffic lane (both directions) every metre
  const graph = buildRoadGraph(data, R); let ls = 0, lb = 0; const badE = new Set();
  for (const e of graph.edges) for (const dir of e.oneway ? [1] : [1, -1]) for (let s2 = 0; s2 <= e.L; s2 += 1) {
    const p = poseOn(e, s2, dir, laneOf(e)); ls++; if (solidAt(p.x, p.z)) { lb++; badE.add(e.name || e.id); }
  }
  const okL = lb === 0; if (!okL) fail++;
  console.log((okL ? 'OK  ' : 'FAIL') + ' traffic lanes clear'.padEnd(37), `${ls - lb}/${ls} lane samples drivable` + (lb ? ' · ' + [...badE].slice(0, 6).join(', ') : ''));
  // rendered buildings: interior samples must be solid (no drive-through)
  const bad = [];
  for (const b of data.buildings) {
    if (b.skip) continue;
    const xs = b.p.map(p => p[0]), zs = b.p.map(p => p[1]);
    let n = 0, open = 0;
    for (let x = Math.min(...xs) + 1; x < Math.max(...xs) - 1; x += 1.5) for (let z = Math.min(...zs) + 1; z < Math.max(...zs) - 1; z += 1.5) {
      if (!inPolyT(b.p, x, z) || edgeDist(b.p, x, z) < 1.2) continue; n++; if (!solidAt(x, z)) open++;
    }
    if (open) bad.push(b.id + ' ' + open + '/' + n);
  }
  const okB = !bad.length; if (!okB) fail++;
  console.log((okB ? 'OK  ' : 'FAIL') + ' building footprints solid'.padEnd(37), bad.length ? bad.length + ' with open cells: ' + bad.slice(0, 6).join(', ') : 'every drawn building is solid inside');
  // garage exit: clear road straight ahead
  const ex = design.garage.exit; let lead = 0; while (lead < 60 && !solidAt(ex.x + Math.sin(ex.heading) * lead, ex.z + Math.cos(ex.heading) * lead)) lead += .5;
  const okG = lead >= 30; if (!okG) fail++;
  console.log((okG ? 'OK  ' : 'FAIL') + ' garage exit lead-in'.padEnd(37), lead >= 60 ? '60+ m clear ahead' : lead.toFixed(1) + ' m to the first solid cell ahead');
}
// every dock connected?
let docksOK = 0, docksRoad = 0;
for (const d of data.docks) { const p = d.p[0]; const s = nearest(R, p[0], p[1], c => c === S.DOCK, 4); if (s && reachAll.has(s[0], s[1])) docksOK++; if (s && reach.has(s[0], s[1])) docksRoad++; }
console.log('docks reachable by car', docksOK + '/' + data.docks.length, '(' + docksRoad + ' without crossing a lawn)');
if (process.argv[2]) {
  const pal = [[20, 26, 30], [70, 105, 70], [62, 66, 70], [140, 140, 132], [150, 112, 70], [200, 170, 120], [30, 90, 120], [200, 185, 160], [40, 44, 48], [230, 60, 60], [220, 205, 160], [180, 180, 180]];
  const step = 2, w = Math.floor(R.W / step), h = Math.floor(R.H / step), buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * step) * R.W + x * step, c = R.codes[i], o = ((h - 1 - y) * w + (w - 1 - x)) * 3;   // flip both: north up, east right
    const col = pal[c] || [255, 0, 255], dim = reach.seen[i] ? 1 : .55;
    buf[o] = col[0] * dim; buf[o + 1] = col[1] * dim; buf[o + 2] = col[2] * dim;
  }
  fs.writeFileSync(process.argv[2] + '.rgb', buf); fs.writeFileSync(process.argv[2] + '.json', JSON.stringify({ w, h }));
}
process.exitCode = fail ? 1 : 0;
