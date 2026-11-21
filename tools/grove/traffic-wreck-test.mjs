/* Traffic round wrecks and a stopped player (node tools/grove/traffic-wreck-test.mjs): dist/grove-traffic.mjs. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, S } from '../../dist/grove-raster.mjs';
import { buildRoadGraph, makeTraffic, poseOn, boxesOverlap, lanesOf } from '../../dist/grove-traffic.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), graph = buildRoadGraph(data, R);
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(58) + ' ' + info); };
// straight-ish two-way streets long enough to see the whole manoeuvre
const straight = e => { const a = e.pts[0], b = e.pts.at(-1); return Math.hypot(b[0] - a[0], b[1] - a[1]) > e.L * .97; };
const edges = graph.edges.filter(e => !e.oneway && !e.dead && e.L > 120 && straight(e) && lanesOf(e).length === 1).slice(0, 6);
function scenario(e, { oncoming = false, player = false } = {}) {
  const tr = makeTraffic(graph), lane = lanesOf(e)[0];
  const car = { length: 4.6, width: .95, edge: e, dir: 1, s: 20, speed: 0, cruise: 8, laneIx: 0, external: true, stopped: 0, next: null };
  tr.pose(car); car.heading = car.targetHeading;
  const p = poseOn(e, 55, 1, lane);
  const wreck = { length: 4.6, width: .95, x: p.x, z: p.z, heading: p.heading + .3, dynamic: true, wrecked: true, vx: 0, vz: 0, w: 0, speed: 0, edge: e, dir: 1, s: 55 };
  const cars = player ? [car] : [car, wreck];
  if (oncoming) { const o = { length: 4.6, width: .95, edge: e, dir: -1, s: e.L - 100, speed: 0, cruise: 0, laneIx: 0, external: true, stopped: 0, next: null, hold: true }; tr.pose(o); o.heading = o.targetHeading; cars.push(o); }
  tr.setFleet(cars);
  const pl = player ? { x: p.x, z: p.z, heading: p.heading, speed: 0 } : null;
  let passedAt = null, hit = false, waitedOncoming = 0, maxLat = 0;
  for (let i = 0; i < 60 * 30; i++) {
    const t = i / 60;
    if (oncoming && t > 12) { const o = cars[2]; o.cruise = 8; }   // the oncoming car arrives and goes past after 12 s
    if (oncoming) { const o = cars[2]; if (t <= 12) { o.speed = 0; o.cruise = 0; } }
    tr.update(cars, 1 / 60, t, pl);
    if (car.edge === e) maxLat = Math.max(maxLat, Math.abs((car.lat ?? lane) - lane));
    if (!player && boxesOverlap(car, wreck)) hit = true;
    if (player && boxesOverlap(car, { ...pl, width: 1, length: 4.6 })) hit = true;
    if (oncoming && t < 12 && car.edge === e && car.s > 55) waitedOncoming = 1;   // went past the wreck while the other lane was taken
    if (passedAt === null && (car.edge !== e || car.s > 55 + 8)) passedAt = t;
    if (passedAt !== null && t > passedAt + 6) break;
  }
  return { passedAt, hit, waitedOncoming, maxLat, backInLane: car.edge !== e || Math.abs((car.lat ?? lane) - lane) < .3 };
}
{ const rs = edges.map(e => scenario(e)), ok = rs.filter(r => r.passedAt !== null && r.passedAt < 20 && !r.hit && r.backInLane).length;
  out(ok === rs.length && rs.length >= 3, 'a car behind a wreck waits, pulls round it, rejoins its lane', `${ok}/${rs.length} streets · past after ${rs.map(r => r.passedAt?.toFixed(1)).join(' / ')} s · max offset ${Math.max(...rs.map(r => r.maxLat)).toFixed(1)} m · contacts ${rs.filter(r => r.hit).length}`); }
{ const r = scenario(edges[0], { oncoming: true });
  out(r.waitedOncoming === 0 && r.passedAt !== null && r.passedAt > 12 && !r.hit, 'oncoming car in the other lane: waits until it has gone', `passed at ${r.passedAt?.toFixed(1)} s (oncoming clears at ~12 s) · contacts ${r.hit ? 1 : 0}`); }
{ const rs = edges.slice(0, 3).map(e => scenario(e, { player: true })), ok = rs.filter(r => r.passedAt !== null && !r.hit).length;
  out(ok === rs.length, 'a stopped player car in the lane: traffic goes round it', `${ok}/${rs.length} · past after ${rs.map(r => r.passedAt?.toFixed(1)).join(' / ')} s`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
