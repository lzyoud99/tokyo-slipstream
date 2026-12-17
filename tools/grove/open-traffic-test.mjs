/* Claude (v110.114): Open Roads traffic (node tools/grove/open-traffic-test.mjs): dist/open-traffic.mjs on the
 * generated roads, with a player driving along them. */
import { makeOpenWorld } from '../../dist/open-world.mjs';
import { makeOpenTraffic, OPEN_TRAFFIC } from '../../dist/open-traffic.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
const W = makeOpenWorld(1), T = makeOpenTraffic(W, 3);
const cars = Array.from({ length: 26 }, () => ({ width: .95, length: 4.6, x: 0, z: 0, heading: 0, speed: 0 }));

// the player drives along the roads at 25 m/s (the traffic's own route logic, on a car of its own)
const me = { width: .95, length: 4.6 }; T.place(me, W.buildEdge('h', 0, 0), 1, 30, 0); me.ow.cruise = 25;
const playerPose = () => { const p = T.worldPose(me); return { x: p.x, z: p.z, heading: p.heading, speed: 25 }; };
let jumps = 0, jumpMax = 0, offRoad = 0, wrongSide = 0, overlaps = 0, samples = 0, turns = 0, maxV = 0, bendSlow = 0, minFar = 1e9, hidden = 0;
const lastEdge = new Map(), dt = 1 / 30;
for (let k = 0; k < 120 * 30; k++) {
  // move the player
  me.ow.s += 25 * dt; if (me.ow.s >= me.ow.e.length) { const n = me.ow.dir > 0 ? me.ow.e.b : me.ow.e.a, next = W.roadsAt(n).find(r => r.key !== me.ow.e.key); T.place(me, next, next.a.i === n.i && next.a.j === n.j ? 1 : -1, 0, 0); me.ow.cruise = 25; }
  const P = playerPose();
  const before = cars.map(c => [c.wx, c.wz, c.ow, c.hidden]);
  T.step(cars, dt, P, [0, 0]);
  cars.forEach((c, i) => { const [x, z, , h] = before[i]; if (x === undefined || h || c.hidden || c.dynamic) return; const d = Math.hypot(c.wx - x, c.wz - z); if (d > c.speed * dt + .25 && d < 60) { jumps++; jumpMax = Math.max(jumpMax, d - c.speed * dt); } });
  if (k % 15) continue;
  for (const c of cars) {
    if (c.hidden || c.dynamic) { hidden += c.hidden ? 1 : 0; continue; }
    samples++;
    const e = c.ow.e, surf = W.surfaceAt(c.wx, c.wz).name;
    if (surf !== 'asphalt') { offRoad++; if (process.env.DBG) console.log('off', e.key, c.ow.lane, c.ow.s.toFixed(1), e.length.toFixed(0), surf); }
    // right of the centre line: the lateral offset from the road's own line, toward the right of travel
    const p = T.along(e, c.ow.dir, c.ow.s), rx = -Math.cos(p.heading), rz = Math.sin(p.heading), lat = (c.wx - p.x) * rx + (c.wz - p.z) * rz;
    if (lat <= .5 && e.length - c.ow.s > 12 && c.ow.s > 12) wrongSide++;   // (on the road, not inside a junction)
    if (lastEdge.has(c) && lastEdge.get(c) !== e.key) turns++; lastEdge.set(c, e.key);
    maxV = Math.max(maxV, c.speed);
    minFar = Math.min(minFar, Math.hypot(c.wx - P.x, c.wz - P.z));
    for (const q of cars) if (q !== c && !q.hidden && !q.dynamic && q.ow && Math.hypot(q.wx - c.wx, q.wz - c.wz) < 2.2 && Math.abs(Math.atan2(Math.sin(q.heading - c.heading), Math.cos(q.heading - c.heading))) < .5) { overlaps++; if (process.env.DBG) console.log('overlap', k, c.ow.e.key, c.ow.dir, c.ow.lane, c.ow.s.toFixed(1), !!c.ow.turn, c.ow.wait.toFixed(1), c.speed.toFixed(1), '|', q.ow.e.key, q.ow.dir, q.ow.lane, q.ow.s.toFixed(1), !!q.ow.turn, q.ow.wait.toFixed(1), q.speed.toFixed(1)); }
  }
}
out(samples > 26 * 200 * .7, 'cars are out on the roads (few waiting for a spot)', `${samples} car samples · ${hidden} hidden`);
out(offRoad === 0, 'every car stays on the asphalt', `${offRoad} off`);
out(wrongSide === 0, 'right-hand traffic: every car right of the centre line', `${wrongSide} wrong side`);
out(jumps === 0, 'cars move smoothly (no sideways jumps, junctions included)', `${jumps} jumps · worst ${jumpMax.toFixed(2)} m`);
out(overlaps === 0, 'no two cars in one spot going the same way', `${overlaps} overlaps`);
out(turns > 30, 'cars go through junctions onto other roads', `${turns} junctions taken`);
out(maxV < 30, 'speeds stay real (arterials up to about 105 km/h)', `fastest ${(maxV * 3.6).toFixed(0)} km/h`);
// recycled ahead: after two minutes at 25 m/s the player is 3 km on, and the traffic came along
{ const P = playerPose(), d = cars.filter(c => !c.hidden && c.ow).map(c => Math.hypot(c.wx - P.x, c.wz - P.z));
  out(d.length > 20 && Math.max(...d) <= OPEN_TRAFFIC.DROP + 40, 'traffic keeps up with the player (recycled ahead)', `${d.length} cars within ${Math.round(Math.max(...d))} m`); }
// a car brakes for a stopped player in its lane
{ const c = { width: .95, length: 4.6 }, e = W.buildEdge('v', 2, 1); T.place(c, e, 1, 40, 0); c.speed = 20;
  const lane = T.worldPose(c), aheadPose = (() => { const q = { width: .95, length: 4.6 }; T.place(q, e, 1, 120, 0); return T.worldPose(q); })();
  const P = { x: aheadPose.x, z: aheadPose.z, heading: aheadPose.heading, speed: 0 };
  for (let k = 0; k < 30 * 20; k++) T.step([c], dt, P, [0, 0]);
  const gap = Math.hypot(c.wx - P.x, c.wz - P.z);
  out(c.speed < .5 && gap > 5 && gap < 14, 'brakes for a stopped car (you) in its lane', `stopped ${gap.toFixed(1)} m behind · ${(c.speed * 3.6).toFixed(1)} km/h · started ${lane.x.toFixed(0)}`); }
// slower in a bend than on a straight (same road class)
{ const roads = W.edgesIn(-2000, -2000, 2000, 2000).filter(e => !e.art); let worst = null;
  for (const e of roads) for (let k = 10; k < e.pts.length - 30; k += 5) { const h1 = Math.atan2(e.pts[k + 1][0] - e.pts[k][0], e.pts[k + 1][1] - e.pts[k][1]), h2 = Math.atan2(e.pts[k + 16][0] - e.pts[k + 15][0], e.pts[k + 16][1] - e.pts[k + 15][1]), b = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))); if (!worst || b > worst.b) worst = { e, s: e.S[k], b }; }
  const c = { width: .95, length: 4.6 }; T.place(c, worst.e, 1, Math.max(0, worst.s - 60), 0); c.ow.cruise = 25; c.speed = 25; let v = 25;
  const far = { x: 1e6, z: 1e6, heading: 0, speed: 0 }; for (let k = 0; k < 30 * 4; k++) { T.step([c], dt, far, [0, 0]); v = Math.min(v, c.speed); }
  const kappa = worst.b / 45, vBend = Math.sqrt(3.2 / kappa);
  out(v < 25 - 2 && Math.abs(v - vBend) < 2.5, 'slows for the tightest bend nearby (3.2 m/s² sideways)', `${(25 * 3.6).toFixed(0)} → ${(v * 3.6).toFixed(0)} km/h (bend ${(worst.b * 57.3).toFixed(0)}° over 45 m, comfortable ${(vBend * 3.6).toFixed(0)})`); }
// a knocked car slides to a stop and stays put while you are near
{ const c = { width: .95, length: 4.6 }; T.place(c, W.buildEdge('h', 0, 0), 1, 100, 0); T.step([c], dt, { x: 0, z: 0, heading: 0, speed: 0 }, [0, 0]);
  Object.assign(c, { dynamic: true, vx: 8, vz: 3, w: 1.5 }); const x0 = c.x;
  for (let k = 0; k < 30 * 6; k++) T.step([c], dt, { x: c.x, z: c.z + 30, heading: 0, speed: 0 }, [0, 0]);
  out(c.dynamic && Math.hypot(c.vx, c.vz) < .05 && c.x > x0, 'a knocked car slides to a stop and stays a wreck nearby', `slid ${(c.x - x0).toFixed(1)} m`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
