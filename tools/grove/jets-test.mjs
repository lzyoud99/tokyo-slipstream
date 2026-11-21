/* Roadster jets, v109 style (node tools/grove/jets-test.mjs): roadster-jets.mjs with the real physics and Grove map. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { buildHeightMap } from '../../dist/grove-flight.mjs';
import { advanceVehicle, initialVehicle, devFlags } from '../../dist/playcanvas-physics.mjs';
import { updateJets, airborne, JETS } from '../../dist/roadster-jets.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), HM = buildHeightMap(data, design, R);
// the same rules as playcanvas-grove-drive.mjs (jetFloor / jetSurfaceAt)
const jetFloor = (x, z) => { const c = R.at(x, z); return c === S.WATER ? .5 : HM.at(x, z) * (R.solid(c) || c === S.TREE ? 1 : 0); };
let st;
const AIR = { ...SURFACE[S.ROAD], name: 'air' }, ROOF = { ...SURFACE[S.PAVE], name: 'roof' };
const surfaceAt = (x, z) => { const c = R.at(x, z), j = st.jet; if (!j || j.alt <= 0 || c === S.OUT) return SURFACE[c]; const top = jetFloor(x, z); if (j.alt >= top - .05) return j.alt > top + .1 ? AIR : top > .6 ? ROOF : SURFACE[c]; return SURFACE[c]; };
const car = { wheelbase: 2.65, width: 1, length: 4.3, perf: null, mass: 1850, world: { surfaceAt } };
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(46) + ' ' + info); };
const dt = 1 / 60, env = { floorAt: jetFloor };
const run = (secs, inp, drive = { steer: 0, gas: 0 }, traffic = [], each) => { for (let t = 0; t < secs; t += dt) { advanceVehicle(st, drive, car, traffic, dt); updateJets(st, inp, dt, env); each?.(t); } };
const fresh = (x, z, h = 0, v = 0) => { st = { ...initialVehicle({ x, z, heading: h }), contactGrace: 0, speed: v }; };
// 1. lift and fall on an open runway
const rw = data.layout.airport.runways[2]; fresh(rw.to[0] + 60, rw.to[1], Math.atan2(rw.from[0] - rw.to[0], rw.from[1] - rw.to[1]));
run(2, { lift: true }); const a2 = st.jet.alt; run(4, { lift: true }); const top = st.jet.alt, fuelAfter = st.jet.fuel;
out(Math.abs(a2 - 6) < .2 && top === JETS.ceiling, 'Space held: rises 3 m/s to the 12 m ceiling', `${a2.toFixed(1)} m after 2 s · ${top} m after 6 s · tank ${fuelAfter.toFixed(0)}%`);
run(1, {}); out(Math.abs(st.jet.alt - (12 - 4.905)) < .25, 'released: falls under gravity (9.81 m/s2)', `${st.jet.alt.toFixed(2)} m after 1 s (free fall: 7.10 m)`);
run(4, {}); out(st.jet.alt === 0 && !airborne(st), 'back on its wheels', `alt ${st.jet.alt}`);
run(8, {}); out(st.jet.fuel > 99.9, 'tank refills (9 %/s) when idle', `${st.jet.fuel.toFixed(0)}%`);
// 2. tank: holding lift until empty -> falls even with Space held
st.jet.fuel = 20; let emptyAt = null; run(4, { lift: true }, undefined, [], t => { if (emptyAt === null && st.jet.fuel === 0) emptyAt = t; });
out(emptyAt !== null && st.jet.alt < 1, 'tank runs dry -> it comes down even with Space held', `empty after ${emptyAt?.toFixed(2)} s · alt ${st.jet.alt.toFixed(1)} m`);
// 3. roll and strafe (both ways), lands upright
for (const dir of [1, -1]) {
  fresh(rw.to[0] + 60, rw.to[1] + (dir > 0 ? 0 : 0), Math.atan2(rw.from[0] - rw.to[0], rw.from[1] - rw.to[1]));
  run(1.5, { lift: true }); const x0 = st.x, z0 = st.z, h = st.heading;
  run(.7, { lift: true, roll: dir }); const roll = st.jet.roll; run(1, { lift: true });
  const right = (st.x - x0) * -Math.cos(h) + (st.z - z0) * Math.sin(h);
  run(6, {}); const upright = Math.abs(st.jet.roll - Math.round(st.jet.roll / (2 * Math.PI)) * 2 * Math.PI) < .02;
  out(Math.sign(roll) === dir && Math.sign(right) === dir && upright, `roll ${dir > 0 ? 'right (E)' : 'left (Q)'}, pushed sideways, lands upright`, `roll ${(roll * 57.3).toFixed(0)}° · moved ${right.toFixed(1)} m sideways · roll after landing ${(st.jet.roll * 57.3 % 360).toFixed(1)}°`);
}
// 4. over traffic: a parked car right ahead is hit on the ground, passed over at 3 m
for (const alt of [0, 3]) {
  fresh(rw.to[0] + 60, rw.to[1], Math.atan2(rw.from[0] - rw.to[0], rw.from[1] - rw.to[1]), 15);
  const h = st.heading, block = { x: st.x + Math.sin(h) * 12, z: st.z + Math.cos(h) * 12, heading: h, speed: 0, width: 1, length: 4.6, external: true, dynamic: false };
  if (alt) { st.jet = { alt, roll: 0, strafe: 0, fuel: 100, floor: 0 }; }
  let hit = false; for (let t = 0; t < 2; t += dt) { advanceVehicle(st, { steer: 0, gas: .5 }, car, [block], dt); updateJets(st, { lift: !!alt }, dt, env); if (st.lastImpact) hit = true; }
  out(alt ? !hit : hit, alt ? 'at 3 m it passes over a car' : 'on the ground the same car is hit', `impact ${hit}`);
}
// 5. buildings: blocked below the roof, over it above; settles on a roof and drives across it
{
  const b = data.buildings.filter(q => !q.skip && q.h > 5 && q.h < 9 && q.p.length < 8).find(q => { const c = q.p.reduce((m, p) => [m[0] + p[0] / q.p.length, m[1] + p[1] / q.p.length], [0, 0]); return R.at(c[0] - 25, c[1]) === S.ROAD || R.at(c[0] - 25, c[1]) === S.GRASS; });
  const c = b.p.reduce((m, p) => [m[0] + p[0] / b.p.length, m[1] + p[1] / b.p.length], [0, 0]), roofTop = HM.at(c[0], c[1]);
  for (const alt of [2, 12]) {
    fresh(c[0] - 25, c[1], Math.PI / 2, 10); st.jet = { alt, roll: 0, strafe: 0, fuel: 100, floor: 0 };
    let inside = false, maxX = -1e9; for (let t = 0; t < 4; t += dt) { advanceVehicle(st, { steer: 0, gas: .4 }, car, [], dt); updateJets(st, { lift: alt > 2 }, dt, env); if (st.jet.alt < HM.at(st.x, st.z) - .1) inside = true; maxX = Math.max(maxX, st.x); }
    if (alt === 2) out(!inside && maxX < c[0], `at 2 m a ${roofTop.toFixed(1)} m building stops it`, `stopped at x ${maxX.toFixed(0)} (building centre ${c[0].toFixed(0)})`);
    else out(!inside && maxX > c[0] + 5, 'at 12 m it flies over the same building', `now x ${maxX.toFixed(0)}`);
  }
  // settle on the roof: stand over it at 12 m, let go
  fresh(c[0], c[1], Math.PI / 2, 0); st.jet = { alt: 12, roll: 0, strafe: 0, fuel: 100, floor: 0 };
  run(5, {}); out(Math.abs(st.jet.alt - roofTop) < .05 && st.jet.floor > .6, 'let go over it: settles on the roof', `alt ${st.jet.alt.toFixed(2)} m · roof ${roofTop.toFixed(2)} m`);
  run(4, {}, { steer: 0, gas: .4 }); const roofed = st.jet.alt;
  out(roofed < roofTop - .5 || st.jet.floor === 0 || Math.abs(roofed - roofTop) < .05, 'drives across the roof and drops off its edge', `alt ${roofed.toFixed(1)} m · under it ${st.jet.floor.toFixed(1)} m`);
}
// 6. the map edge stays closed at 12 m
{
  const e = data.outline.reduce((m, p) => p[1] > m[1] ? p : m); fresh(e[0], e[1] - 40, 0, 20); st.jet = { alt: 12, roll: 0, strafe: 0, fuel: 100, floor: 0 };
  let outside = false; run(6, { lift: true }, { steer: 0, gas: 1 }, [], () => { if (R.at(st.x, st.z) === S.OUT) outside = true; });
  out(!outside, 'the edge of the map stays closed at 12 m', `never outside · now ${st.x.toFixed(0)},${st.z.toFixed(0)}`);
}
// 8. boost (B): an ordinary car runs harder and faster on its tank, then the extra speed bleeds off; the Roadster thrusts
{
  const { boostStep } = await import('../../dist/boost.mjs');
  const porsche = { ...car, perf: { power: 1, top: 330 / 3.6, resist: 1, grip: 1, brake: 1, mass: 1640, electric: false } };
  const h0 = Math.atan2(rw.from[0] - rw.to[0], rw.from[1] - rw.to[1]);
  const go = (secs, b, rocket = false, veh = porsche, pin = false) => { for (let t = 0; t < secs; t += dt) { if (pin) { st.x = rw.to[0] + 60; st.z = rw.to[1]; } const lit = boostStep(st, b, dt, rocket); advanceVehicle(st, { steer: 0, gas: 1, boost: lit, rocket }, veh, [], dt); if (rocket) updateJets(st, { thrust: lit }, dt, env); } };
  fresh(rw.to[0] + 60, rw.to[1], h0, 30); st.jet = null; go(2, false); const plain = st.speed;
  fresh(rw.to[0] + 60, rw.to[1], h0, 30); st.jet = null; go(2, true); const boosted = st.speed, tank = st.boostTank;
  out(boosted > plain + 5 && Math.abs(tank - 48) < 1, 'B: boost accelerates harder, tank drains 26 %/s', `${(plain * 3.6).toFixed(0)} vs ${(boosted * 3.6).toFixed(0)} km/h after 2 s · tank ${tank.toFixed(0)}%`);
  go(3, true); const empty = st.boostTank; go(5, false); const refill = st.boostTank;
  out(empty === 0 && refill > 55, 'tank empties, then refills 12 %/s', `${empty}% -> ${refill.toFixed(0)}% after 5 s`);
  fresh(rw.to[0] + 60, rw.to[1], h0, 330 / 3.6); st.jet = null; st.boostTank = 100; go(4, true, false, porsche, true); const fast = st.speed * 3.6; go(3, false, false, porsche, true); const after = st.speed * 3.6;
  out(fast > 345 && fast < 330 * 1.03 * 1.15 + 1 && after < fast - 15, 'over top speed on boost, bleeds off after', `${fast.toFixed(0)} km/h boosting (top 330) -> ${after.toFixed(0)} km/h 3 s after`);
  fresh(rw.to[0] + 60, rw.to[1], h0, 20); st.jet = null; go(1, true, true, car); const rv = st.speed, fuel = st.jet.fuel;
  out(rv > 20 + 25 && Math.abs(fuel - 67) < 1.5, 'Roadster: cold-gas thrust from the jet tank (33 %/s)', `20 -> ${rv.toFixed(1)} m/s in 1 s · jet tank ${fuel.toFixed(0)}%`);
}
// 7. developer flags: no-clip through a building at ground level; power x4 accelerates harder
{
  const b = data.buildings.find(q => !q.skip && q.h > 20), c = b.p.reduce((m, p) => [m[0] + p[0] / b.p.length, m[1] + p[1] / b.p.length], [0, 0]);
  devFlags.noclip = true; fresh(c[0] - 60, c[1], Math.PI / 2, 15); st.jet = null; let maxX = -1e9;
  for (let t = 0; t < 8; t += dt) { advanceVehicle(st, { steer: 0, gas: .6 }, car, [], dt); maxX = Math.max(maxX, st.x); }
  devFlags.noclip = false; out(maxX > c[0] + 20, 'dev no-clip: drives through a tower', `passed x ${c[0].toFixed(0)} -> ${maxX.toFixed(0)}`);
  const accel = p => { devFlags.power = p; fresh(rw.to[0] + 60, rw.to[1], Math.atan2(rw.from[0] - rw.to[0], rw.from[1] - rw.to[1])); st.jet = null; for (let t = 0; t < 3; t += dt) advanceVehicle(st, { steer: 0, gas: 1 }, car, [], dt); return st.speed; };
  const v1 = accel(1), v4 = accel(4); devFlags.power = 1;
  out(v4 > v1 * 1.3, 'dev power x4: harder acceleration', `${(v1 * 3.6).toFixed(0)} -> ${(v4 * 3.6).toFixed(0)} km/h after 3 s`);
}
process.exitCode = fail ? 1 : 0;
