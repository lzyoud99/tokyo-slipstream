/* Coconut Grove checks (node tools/grove/test-grove.mjs [out.png-prefix]):
 *  - the drive-surface raster builds;
 *  - everything that must be reachable by car is connected to the garage exit (flood fill over drivable cells);
 *  - optional: writes the raster as a raw RGB dump for a debug image. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, reachable, nearest, snapMarkers, S, ROAD_ONLY } from '../../dist/grove-raster.mjs';
import { buildRoadGraph, makeTraffic, parkingSlots, walkways } from '../../dist/grove-traffic.mjs';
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
  const cars = Array.from({ length: 40 }, () => ({ length: 4.6, width: .95 })); cars.forEach(c => tr.place(c, null));
  const start = cars.map(c => [c.x, c.z]); let off = 0, samples = 0, redStops = 0, runRed = 0;
  for (let i = 0; i < 60 * 120; i++) {
    tr.update(cars, 1 / 60, i / 60, null);
    for (const c of cars) { if (c.recycle) { c.recycle = false; tr.place(c, null); } if (c.atLight === 'red' && c.speed < .3) redStops++; if (c.atLight === 'red' && c.speed > 8 && c.edge.L - c.s < 6) runRed++; }
    if (i % 30 === 0) for (const c of cars) { samples++; const k = R.at(c.x, c.z); if (k !== S.ROAD && k !== S.PAVE) off++; }
  }
  const moved = cars.filter((c, i) => Math.hypot(c.x - start[i][0], c.z - start[i][1]) > 50).length;
  const ok = moved >= 34 && off / samples < .03 && redStops > 0;
  if (!ok) fail++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' district traffic'.padEnd(37), `${graph.edges.length} streets, ${graph.lights.length} signals · ${moved}/40 cars travelled · ${(100 - off / samples * 100).toFixed(1)}% on the road · stopped at red lights · ${runRed} late reds`);
  console.log('     parking slots ' + parkingSlots(data, R, rnd).length + ' · walkways ' + walkways(data, R).length + ' · driveways ' + R.driveways.length + ' · turning circles ' + R.culdesacs.length + ' · trees ' + R.trees.length);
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
