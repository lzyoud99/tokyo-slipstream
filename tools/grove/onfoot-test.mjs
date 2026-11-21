/* Phase 2 logic (node tools/grove/onfoot-test.mjs): walking and running, walls and cars, jumps, hills, routes along the
 * streets, and the police (pursuit, busted, losing them). dist/grove-onfoot.mjs, dist/grove-police.mjs. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, SURFACE, S } from '../../dist/grove-raster.mjs';
import { buildRoadGraph } from '../../dist/grove-traffic.mjs';
import { buildTerrain } from '../../dist/grove-terrain.mjs';
import { stepPerson, routeOn, routeLength, PERSON } from '../../dist/grove-onfoot.mjs';
import { makePolice, POLICE } from '../../dist/grove-police.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), T = buildTerrain(R), graph = buildRoadGraph(data, R);
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(56) + ' ' + info); };
const solid = (x, z) => !!SURFACE[R.at(x, z)]?.solid;
const env = { solid, groundAt: (x, z) => T.at(x, z), cars: [] };
const E = design.garage.exit;
const person = () => ({ x: E.x, z: E.z, heading: E.heading });
const walk = (p, inp, secs, e = env) => { for (let i = 0; i < secs * 60; i++) stepPerson(p, inp, 1 / 60, e); return p; };
// 1. walk and run speeds, turning to face the way you go
{ const a = walk(person(), { fwd: 1, yaw: E.heading }, 2), b = walk(person(), { fwd: 1, run: true, yaw: E.heading }, 2);
  out(Math.abs(a.speed - PERSON.walk) < .05 && Math.abs(b.speed - PERSON.run) < .1, 'walk and sprint match the configured pace', `walk ${a.speed.toFixed(2)} · run ${b.speed.toFixed(2)} m/s`); }
// 2. into a building: stopped at the wall, never inside; sliding along it when walking at an angle
{ const b = data.buildings.find(q => !q.skip && !q.part && q.h > 10), c = b.p.reduce((m, p) => [m[0] + p[0] / b.p.length, m[1] + p[1] / b.p.length], [0, 0]);
  let sx = c[0] - 60; while (sx < c[0] && solid(sx, c[1])) sx += 1;
  const p = { x: sx, z: c[1], heading: Math.PI / 2 }; let inside = false; for (let i = 0; i < 60 * 30; i++) { stepPerson(p, { fwd: 1, run: true, yaw: Math.PI / 2 }, 1 / 60, env); if (solid(p.x, p.z)) inside = true; }
  out(!inside && p.speed < .5, 'running into a building: stops at the wall', `ended ${(c[0] - p.x).toFixed(1)} m from the centre, inside ${inside}`); }
// 3. a parked car is solid to walk into
{ const p = { x: 0, z: 0, heading: 0 }, car = { x: 0, z: 6, heading: 0, width: .95, length: 4.6 }, e = { solid: () => false, groundAt: () => 0, cars: [car] };
  walk(p, { fwd: 1, yaw: 0 }, 6, e); out(p.z < 6 - 2.3 - PERSON.radius + .05 && p.z > 2.5, 'walks up to a car and stops at its side', `stopped ${(6 - 2.3 - p.z).toFixed(2)} m from the bumper`); }
// 4. a jump goes up and lands
{ const p = { x: 0, z: 0, heading: 0 }, e = { solid: () => false, groundAt: () => 0 }; let top = 0; for (let i = 0; i < 90; i++) { stepPerson(p, { jump: i < 3 }, 1 / 60, e); top = Math.max(top, p.y); }
  out(top > .7 && top < 1.1 && p.y === 0, 'jumps about 0.9 m and lands', `peak ${top.toFixed(2)} m`); }
// 5. on the hills: feet on the ground all the way up Via Abitare Way
{ const lo = [107, -576], hi = [375, -363], h = Math.atan2(hi[0] - lo[0], hi[1] - lo[1]), p = { x: lo[0], z: lo[1], heading: h }; let worst = 0;
  const e = { solid: () => false, groundAt: (x, z) => T.at(x, z) };
  for (let i = 0; i < 60 * 40; i++) { stepPerson(p, { fwd: 1, run: true, yaw: h }, 1 / 60, e); if (p.vy === 0) worst = Math.max(worst, Math.abs(p.y - T.at(p.x, p.z))); }
  out(worst < .01 && T.at(p.x, p.z) - T.at(...lo) > 5, 'runs up the ridge with its feet on the ground', `climbed ${(T.at(p.x, p.z) - T.at(...lo)).toFixed(1)} m · off the ground at most ${(worst * 100).toFixed(1)} cm`); }
// 6. a waypoint route follows the streets: connected, longer than the straight line, ends at the target
{ const a = [E.x, E.z], b = [design.track.gate.x, design.track.gate.z], r = routeOn(graph, a, b), L = routeLength(r), crow = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let offRoad = 0; for (let i = 2; i < r.length - 1; i++) { const c = R.at(r[i][0], r[i][1]); if (c !== S.ROAD && c !== S.PAVE && c !== S.KERB && c !== S.DIRT) offRoad++; }
  out(r && L >= crow && L < crow * 4 && offRoad / r.length < .05, 'waypoint route from the garage to the dirt loop', `${r.length} points · ${L.toFixed(0)} m by road vs ${crow.toFixed(0)} m straight · ${offRoad} off-street`); }
// 7. the police: a stolen car brings a unit after the dispatch delay; it reaches a stopped target and busts it
const spawnAt = (near, minD, maxD) => { for (let k = 0; k < 200; k++) { const e = graph.edges[(k * 37) % graph.edges.length], m = e.pts[Math.floor(e.pts.length / 2)], d = Math.hypot(m[0] - near.x, m[1] - near.z);
  if (d >= minD && d <= maxD) return { x: m[0], z: m[1], heading: Math.atan2(near.x - m[0], near.z - m[1]) }; } return null; };
{ const P = makePolice(), tgt = { x: E.x, z: E.z, speed: 0, onFoot: true }; P.crime('steal');
  let t = 0, closest = 1e9, first = null; for (; t < 120 && !P.busted; t += 1 / 30) { P.update(1 / 30, tgt, { solid, spawnAt }, () => ({ width: .95, length: 4.8 })); if (P.units.length && first === null) first = t; for (const u of P.units) closest = Math.min(closest, Math.hypot(u.x - tgt.x, u.z - tgt.z)); }
  out(P.busted && P.wanted === 0 && first >= POLICE.dispatch[1] - .1, 'one star: dispatch delay, a unit comes, reaches you on foot, busted', `first unit after ${first?.toFixed(1)} s · busted after ${t.toFixed(1)} s · closest ${closest.toFixed(1)} m`); }
// 8. you cannot outrun them: three stars, a 50 m/s straight-line run in the open; they keep up and the heat builds
{ const P = makePolice(), tgt = { x: 0, z: 0, speed: 50, heading: 0 }; P.crime('steal'); P.crime('wreck'); P.crime('ramPolice');
  const open = { solid: () => false, spawnAt: (n, a, b) => ({ x: n.x + (a + b) / 2 * .6, z: n.z + (a + b) / 2 * .8, heading: Math.PI }) };
  let t = 0, lost = 0, gap = []; const ev = [];
  for (; t < 120; t += 1 / 30) { tgt.z += 50 / 30; P.update(1 / 30, tgt, open, () => ({ width: .95, length: 4.8 })); for (const e of P.events.splice(0)) { ev.push(e); if (e.kind === 'lost-star' || e.kind === 'escaped') lost++; }
    if (t > 30) gap.push(Math.min(...P.units.filter(u => !u.leaving).map(u => Math.hypot(u.x - tgt.x, u.z - tgt.z)))); }
  const worst = Math.max(...gap);
  out(!lost && P.wanted >= 4 && worst < POLICE.sight[5], 'three stars at 180 km/h in the open: never lose them, the stars climb', `${P.wanted} stars after ${t.toFixed(0)} s · nearest unit at most ${worst.toFixed(0)} m behind · ${lost} stars lost`); }
// 9. losing them: out of their sight (behind buildings), the stars drop one by one and the units leave
{ const P = makePolice(), tgt = { x: E.x, z: E.z, speed: 0, onFoot: true }; P.crime('steal'); P.crime('wreck');
  let t = 0; const events = [];
  for (; t < 400 && P.wanted > 0; t += 1 / 30) { if (P.spotted && tgt.x === E.x) { tgt.x += 3000; tgt.z += 3000; }
    P.update(1 / 30, tgt, { solid: (x, z) => solid(x, z) || Math.hypot(x - tgt.x, z - tgt.z) < 300 && Math.hypot(x - tgt.x, z - tgt.z) > 290, spawnAt: (n, a, b) => tgt.x === E.x ? spawnAt(n, a, b) : null }, () => ({ width: .95, length: 4.8 })); events.push(...P.events.splice(0)); }
  out(P.wanted === 0 && events.some(e => e.kind === 'escaped') && t > POLICE.loseTime[1] + POLICE.loseTime[2], 'two stars, out of sight: stars drop, escaped', `clear after ${t.toFixed(0)} s · ${events.filter(e => e.kind !== 'unit').map(e => e.kind).join(', ')}`); }
// 10. v110.48 walking physics: down a 12% slope and off a 0.15 m kerb the feet stay on the ground (full control, no
// jump pose); uphill is slower than on the flat; you do not walk through a person
{ const flat = { solid: () => false, cars: [] };
  const down = { ...flat, groundAt: (x, z) => -z * .12 + (z > 6 ? -.15 : 0) }; const p = { x: 0, z: 0, heading: 0 }; let airFrames = 0;
  for (let t = 0; t < 5; t += 1 / 60) { stepPerson(p, { fwd: 1, run: false, yaw: 0 }, 1 / 60, down); if (!p.grounded) airFrames++; }
  const up = { ...flat, groundAt: (x, z) => z * .12 }, q = { x: 0, z: 0, heading: 0 }, f = { x: 0, z: 0, heading: 0 };
  for (let t = 0; t < 3; t += 1 / 60) { stepPerson(q, { fwd: 1, run: true, yaw: 0 }, 1 / 60, up); stepPerson(f, { fwd: 1, run: true, yaw: 0 }, 1 / 60, { ...flat, groundAt: () => 0 }); }
  const r = { x: 0, z: 0, heading: 0 }; let closest = 9; for (let t = 0; t < 3; t += 1 / 60) { stepPerson(r, { fwd: 1, run: true, yaw: 0 }, 1 / 60, { ...flat, groundAt: () => 0, people: [{ x: 0, z: 3 }] }); closest = Math.min(closest, Math.hypot(r.x, r.z - 3)); }
  out(airFrames === 0 && q.z < f.z * .92 && closest > .55, 'walking: grounded downhill and off kerbs, slower uphill, bump into people', `${airFrames} airborne frames walking down · uphill ${q.z.toFixed(1)} m vs flat ${f.z.toFixed(1)} m in 3 s · nearest to the person ${closest.toFixed(2)} m`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
