/* The park (node tools/grove/park-test.mjs): dist/grove-park.mjs.
 *  - the rollercoaster and the minecart each run a full lap from their station back to it, never rolling back
 *  - the coaster goes upside down through its loop, stays above the ground, and tops out at a believable speed
 *  - the T. rex catches a car that sits still, and cannot catch one holding 100 km/h for the whole run
 *  - v110.98: the Bumblebee robot packs inside the car's outline and stands about 4 m tall; walking swings its legs */
import { robotParts, transformAt } from '../../dist/grove-robot.mjs';
import { COASTER, MINE, makeRail, rideStep, dinoStep, DINO_TIME, PARK_SPAWN, jungleAt, JUNGLE } from '../../dist/grove-park.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
for (const spec of [COASTER, MINE]) {
  const rail = makeRail(spec.pts), r = { s: spec.station[0] + 12, v: 0, gone: false }; let t = 0, res = null, vmax = 0, minY = 1e9, minUp = 1, back = false, last = r.s;
  for (; t < 400 && !res; t += 1 / 60) { res = rideStep(r, rail, spec, 1 / 60); if (r.s < last) back = true; last = r.s; vmax = Math.max(vmax, r.v); const q = rail.at(r.s); minY = Math.min(minY, q.p[1]); minUp = Math.min(minUp, q.U[1]); }
  const ok = res === 'done' && !back && minY > 1 && vmax * 3.6 < 120 && (spec !== COASTER || minUp < -.5);
  out(ok, `${spec.name}: a full lap, station to station`, `${rail.L.toFixed(0)} m in ${t.toFixed(0)} s · top ${(vmax * 3.6).toFixed(0)} km/h · lowest ${minY.toFixed(1)} m${spec === COASTER ? ` · upside down (up ${minUp.toFixed(2)})` : ''}`);
}
{ const d = { x: 0, z: -45, heading: 0, v: 0, t: 0 }; let a = null, t = 0; for (; t < 90 && !a; t += 1 / 60) a = dinoStep(d, { x: 0, z: 0 }, 1 / 60);
  const e = { x: 0, z: -45, heading: 0, v: 0, t: 0 }; let b = null, z = 0; for (let k = 0; k < 90 * 60 && !b; k++) { z += 27.8 / 60; b = dinoStep(e, { x: 0, z }, 1 / 60); }
  const s = PARK_SPAWN.jungle, q = jungleAt(0);
  out(a === 'caught' && t < 10 && b === 'escaped' && Math.hypot(s.x - q[0], s.z - q[1]) < 1 && Math.hypot(s.x - JUNGLE.c[0], s.z - JUNGLE.c[1]) > 50,
    'dinosaur run: catches a parked car; 100 km/h gets away', `caught after ${t.toFixed(1)} s · ${b} after ${DINO_TIME} s`); }
{ const parts = robotParts({ base: '#f2b21a' }), at = t => parts.map(p => ({ p, q: transformAt(p, t) }));
  const packed = at(0).every(({ p, q }) => Math.abs(q.p[0]) + p[1][0] * .3 < 1.05 && q.p[1] < 1.5 && Math.abs(q.p[2]) < 2.45);
  const top = Math.max(...at(1).map(({ p, q }) => q.p[1] + p[1][1] / 2)), legs = parts.filter(p => p[0].startsWith('legU')).map(p => transformAt(p, 1, Math.PI / 2, 1).rot[0]);
  out(packed && top > 3.8 && top < 4.6 && legs[0] === -legs[1] && Math.abs(legs[0]) > 20, 'Bumblebee: packs inside the car, stands about 4 m, strides', `${parts.length} parts · ${top.toFixed(2)} m tall · legs ${legs.map(v => v.toFixed(0)).join('/')}°`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
