/* Coconut Grove autopilot drives (node tools/grove/drive-test.mjs [out-prefix]).
 * Drives the real physics (playcanvas-physics.mjs, open-world hook) over the drive raster with a path-following
 * autopilot, the same way a player would:
 *   1. garage exit -> I-95 north end (where the endless run starts), on roads only;
 *   2. garage exit -> the Dinner Key waterfront (marina marker);
 *   3. garage exit -> the MIA terminal and onto runway 09/27;
 *   4. Pan American Drive -> the Regatta Park dirt loop -> one full timed lap.
 * Each drive must arrive without getting stuck; wall contacts are counted. Paths come from an A* search over
 * drivable cells that keeps 2 m from walls and strongly prefers roads (so it is a road route, not a lawn cut). */
import fs from 'fs';
import { buildDesign, headingOf } from '../../dist/grove-design.mjs';
import { buildRaster, reachable, snapMarkers, S, SURFACE, ROAD_ONLY, nearest } from '../../dist/grove-raster.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';

globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data);
const R = buildRaster(data, design);
const reach = reachable(R, design.garage.exit.x, design.garage.exit.z, ROAD_ONLY);
snapMarkers(R, design.markers, reach);
const surfaceAt = (x, z) => SURFACE[R.codeAt(x, z)];

// ---- clearance (distance to the nearest solid cell, in cells) on a 2 m grid, then A*
const G = 2, gw = Math.ceil(R.W / G), gh = Math.ceil(R.H / G);
const solidG = new Uint8Array(gw * gh), costG = new Float32Array(gw * gh);
for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
  let solid = 0, road = 0, cost = 1;
  for (let dy = 0; dy < G; dy++) for (let dx = 0; dx < G; dx++) {
    const c = R.codes[Math.min(R.H - 1, y * G + dy) * R.W + Math.min(R.W - 1, x * G + dx)];
    if (SURFACE[c].solid) solid = 1;
    if (c === S.ROAD || c === S.RUNWAY) road++;
    if (c === S.GRASS || c === S.SAND) cost = Math.max(cost, 25);
    if (c === S.PAVE || c === S.DOCK) cost = Math.max(cost, 2.5);
    if (c === S.DIRT) cost = Math.max(cost, 1.5);
  }
  solidG[y * gw + x] = solid; costG[y * gw + x] = road === G * G ? 1 : cost;
}
const dist = new Float32Array(gw * gh).fill(1e9);
{ // two-pass chamfer distance transform
  for (let i = 0; i < dist.length; i++) if (solidG[i]) dist[i] = 0;
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (x) dist[i] = Math.min(dist[i], dist[i - 1] + 1); if (y) dist[i] = Math.min(dist[i], dist[i - gw] + 1); if (x && y) dist[i] = Math.min(dist[i], dist[i - gw - 1] + 1.414); if (y && x < gw - 1) dist[i] = Math.min(dist[i], dist[i - gw + 1] + 1.414); }
  for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (x < gw - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1); if (y < gh - 1) dist[i] = Math.min(dist[i], dist[i + gw] + 1); if (x < gw - 1 && y < gh - 1) dist[i] = Math.min(dist[i], dist[i + gw + 1] + 1.414); if (y < gh - 1 && x) dist[i] = Math.min(dist[i], dist[i + gw - 1] + 1.414); }
}
const toG = (x, z) => [Math.floor((x - R.x0) / G), Math.floor((z - R.z0) / G)], fromG = (gx, gz) => [R.x0 + (gx + .5) * G, R.z0 + (gz + .5) * G];
function astar(from, to) {
  // snap both ends to the nearest cell with room for a car (a marker can sit on a narrow pier)
  const roomy = ([x, z]) => { const [cx, cz] = toG(x, z); for (let r = 0; r < 40; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const i = (cz + dz) * gw + cx + dx; if (dist[i] >= 1.5) return [cx + dx, cz + dz]; } return [cx, cz]; };
  const [sx, sz] = roomy(from), [tx, tz] = roomy(to), N = gw * gh;
  const g = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  const s = sz * gw + sx, t = tz * gw + tx; g[s] = 0; push(s, 0);
  while (heap.length) {
    const [, i] = pop(); if (closed[i]) continue; closed[i] = 1; if (i === t) break;
    const x = i % gw, z = (i - x) / gw;
    for (const [dx, dz, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= gw || nz >= gh) continue;
      const j = nz * gw + nx; if (closed[j] || dist[j] < 1.5) continue;           // keep >= 3 m from walls
      const near = dist[j] < 2.5 ? 4 : dist[j] < 3.5 ? 1.6 : 1;
      const ng = g[i] + w * costG[j] * near; if (ng >= g[j]) continue;
      g[j] = ng; prev[j] = i; push(j, ng + Math.hypot(nx - tx, nz - tz));
    }
  }
  if (prev[t] < 0) return null;
  const out = []; for (let i = t; i >= 0; i = prev[i]) out.push(fromG(i % gw, Math.floor(i / gw)));
  return out.reverse();
}
const smooth = (pts, k = 3) => pts.map((p, i) => { let x = 0, z = 0, n = 0; for (let j = Math.max(0, i - k); j <= Math.min(pts.length - 1, i + k); j++) { x += pts[j][0]; z += pts[j][1]; n++; } return [x / n, z / n]; });

// ---- autopilot: pure pursuit with a curvature speed limit
const car = { wheelbase: 2.55, width: .96, length: 4.55, perf: null, mass: 1400, world: { surfaceAt } };
function drive(name, path, { start, startHeading, maxSpeed = 22, loop = false, timeout = 400, onStep } = {}) {
  const st = { ...initialVehicle({ x: start[0], z: start[1], heading: startHeading ?? headingOf(path[0], path[Math.min(5, path.length - 1)]) }), contactGrace: 0 };
  let idx = 0, t = 0, stuck = 0, wallHits = 0, touching = false, maxV = 0;
  const surfaces = {};
  const dt = 1 / 60;
  while (t < timeout) {
    // nearest path point ahead
    let best = idx, bd = Infinity;
    for (let k = idx; k < Math.min(path.length, idx + 40); k++) { const d = (path[k][0] - st.x) ** 2 + (path[k][1] - st.z) ** 2; if (d < bd) { bd = d; best = k; } }
    idx = best;
    const look = 6 + Math.abs(st.speed) * .45;
    let tgt = path.at(-1), acc = 0;
    for (let k = idx + 1; k < path.length; k++) { acc += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); if (acc >= look) { tgt = path[k]; break; } }
    const want = headingOf([st.x, st.z], tgt), err = Math.atan2(Math.sin(want - st.heading), Math.cos(want - st.heading));
    // curvature over the next 30 m sets the speed
    let turn = 0, a2 = 0;
    for (let k = idx + 1; k < path.length - 1 && a2 < 30; k++) { a2 += Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]); turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(headingOf(path[k], path[k + 1]) - headingOf(path[k - 1], path[k])), Math.cos(headingOf(path[k], path[k + 1]) - headingOf(path[k - 1], path[k]))))); }
    const vT = Math.min(maxSpeed, 6 + 22 * Math.max(0, 1 - turn * 2.2)) * (Math.abs(err) > .6 ? .5 : 1);
    const input = { steer: Math.max(-1, Math.min(1, -err * 2.2)), gas: st.speed < vT ? 1 : 0, reverse: st.speed > vT + 2 ? 1 : 0, handbrake: false };
    advanceVehicle(st, input, car, [], dt);
    t += dt; maxV = Math.max(maxV, st.speed);
    surfaces[st.surface] = (surfaces[st.surface] || 0) + dt;
    if (st.touching && !touching) wallHits++; touching = st.touching;
    stuck = Math.abs(st.speed) < .5 ? stuck + dt : 0;
    onStep?.(st, t);
    if (stuck > 6) return { name, ok: false, why: 'stuck at ' + st.x.toFixed(0) + ',' + st.z.toFixed(0) + ' (' + st.surface + ')', t, wallHits, surfaces };
    if (!loop && idx >= path.length - 3 && Math.hypot(st.x - path.at(-1)[0], st.z - path.at(-1)[1]) < 8) return { name, ok: true, t, wallHits, maxV, surfaces, state: st };
    if (loop && onStep?.done) return { name, ok: true, t, wallHits, maxV, surfaces, state: st };
  }
  return { name, ok: false, why: 'timeout', t, wallHits, surfaces };
}

const results = [], paths = {};
const G0 = design.garage.exit, garage = [G0.x, G0.z];
const marker = id => design.markers.find(m => m.id === id);
const hw = data.layout.highway;
const north = [hw[0][0] + (hw[1][0] - hw[0][0]) * .1, hw[0][1] + (hw[1][1] - hw[0][1]) * .1];
const rw = data.layout.airport.runways.find(r => r.ends.join('/') === '09/27') || data.layout.airport.runways[2];
const runwayMid = [(rw.from[0] + rw.to[0]) / 2, (rw.from[1] + rw.to[1]) / 2];
for (const [name, target] of [['garage -> I-95 north end (endless run)', north], ['garage -> Dinner Key Marina waterfront', [marker('marina').x, marker('marina').z]],
  ['garage -> MIA terminal (planes)', [marker('airport').x, marker('airport').z]], ['MIA terminal -> runway ' + rw.ends.join('/'), runwayMid]]) {
  const from = name.startsWith('MIA') ? [marker('airport').x, marker('airport').z] : garage;
  const p = astar(from, target);
  if (!p) { results.push({ name, ok: false, why: 'no path' }); continue; }
  const path = smooth(p); paths[name] = path;
  const r = drive(name, path, { start: from });   // autopilot leaves the garage already facing its route (it cannot three-point turn)
  r.length = path.length * G; results.push(r);
}
// dirt loop: from Pan American Drive through the gate, then one full lap
{
  const T = design.track, gate = [T.gate.x, T.gate.z];
  const toStart = [...T.entry];
  const lapPath = [...T.center, ...T.center.slice(0, 12)];
  const r1 = drive('Pan American Dr gate -> dirt loop', toStart, { start: gate, startHeading: T.gate.heading, maxSpeed: 14 });
  results.push(r1);
  if (r1.ok) {
    // one full lap from where the entry joins, timed on the start line (index 0)
    let started = null, lastIdx = 0, checkpoints = 0;
    const n = T.center.length;
    const step = (st, t) => {
      let bi = 0, bd = Infinity; for (let i = 0; i < n; i++) { const d = (T.center[i][0] - st.x) ** 2 + (T.center[i][1] - st.z) ** 2; if (d < bd) { bd = d; bi = i; } }
      if (Math.sqrt(bd) > T.width / 2 + 2) step.off = (step.off || 0) + 1 / 60;
      if (lastIdx > n * .8 && bi < n * .2) { if (started === null) { started = t; checkpoints = 0; } else if (checkpoints >= 3) { step.lap = t - started; step.done = true; } }
      if (started !== null && Math.floor(bi / n * 4) === checkpoints + 1) checkpoints++;
      lastIdx = bi;
    };
    const r2 = drive('Regatta Park dirt loop: full lap', [...lapPath, ...T.center], { start: [r1.state.x, r1.state.z], startHeading: r1.state.heading, maxSpeed: 20, loop: true, onStep: step });
    r2.ok = r2.ok && !!step.lap; r2.lap = step.lap; r2.offTrack = step.off || 0; r2.dirt = r2.surfaces?.dirt;
    results.push(r2);
  }
}
let fail = 0;
for (const r of results) {
  if (!r.ok) fail++;
  console.log((r.ok ? 'OK  ' : 'FAIL') + ' ' + r.name.padEnd(42), r.ok ? `${r.t.toFixed(1)} s` + (r.length ? ` · ${r.length} m` : '') + ` · top ${(r.maxV * 3.6).toFixed(0)} km/h · wall contacts ${r.wallHits}` +
    (r.lap ? ` · lap ${r.lap.toFixed(2)} s · on dirt ${r.dirt.toFixed(1)} s · off track ${r.offTrack.toFixed(1)} s` : '') +
    ' · ' + Object.entries(r.surfaces).filter(([, v]) => v > .5).map(([k, v]) => k + ' ' + v.toFixed(0) + 's').join(', ') : r.why);
}
if (process.argv[2]) fs.writeFileSync(process.argv[2] + '-paths.json', JSON.stringify(paths));
process.exitCode = fail ? 1 : 0;
