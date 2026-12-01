/* Ninja H2 steering and lean (node tools/grove/bike-test.mjs): the real physics with the motorcycle model. */
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const flat = { grip: 1, name: 'asphalt' }, world = { surfaceAt: () => flat };
const bike = { bike: true, wheelbase: 1.46, width: .42, length: 2.1, mass: 318, perf: null, world };
const deg = r => (r * 180 / Math.PI).toFixed(1);
let fail = 0; const out = (ok, name, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name.padEnd(46) + ' ' + info); };
// hold speed (cruise) and steer; returns the steady radius and lean
function hold(v, steer, secs = 4, brake = 0) {
  const st = { ...initialVehicle({ x: 0, z: 0, heading: 0 }), speed: v, contactGrace: 0 };
  let leanMax = 0, maxRate = 0, prev = 0;
  for (let t = 0; t < secs; t += 1 / 120) {
    const gas = !brake && st.speed < v ? 1 : 0;
    advanceVehicle(st, { steer, gas, reverse: brake, handbrake: false }, bike, [], 1 / 120);
    if (!brake && st.speed > v + .3) st.speed = v;   // cruise control for the steady-state measurement
    const l = st.lean || 0; maxRate = Math.max(maxRate, Math.abs(l - prev) * 120); prev = l; leanMax = Math.max(leanMax, Math.abs(l));
  }
  const R = Math.abs(st.speed / (st.yawRate || 1e-9));
  return { st, R, lean: st.lean || 0, leanMax, maxRate, roll: st.roll };
}
// v109 model (v110.37): car-style steering, the lean is half the cornering angle, capped at 24 degrees
// 1. parking speed and town: the front wheel turns it, it hardly leans
for (const s of [1, -1]) { const r = hold(2, s, 3); out(r.R < 5 && Math.abs(r.lean) < .05 && Math.abs(r.st.bikeBarShown) > .3, `walking pace, full ${s > 0 ? 'right' : 'left'} bar`, `radius ${r.R.toFixed(1)} m · lean ${deg(r.lean)}° · bars ${deg(r.st.bikeBarShown)}°`); }
{ const r = hold(4.5, 1, 3); out(Math.abs(r.lean) < .14 && Math.abs(r.st.bikeBarShown) > .25, '16 km/h tight turn: mostly bars, little lean', `radius ${r.R.toFixed(1)} m · lean ${deg(r.lean)}° · bars ${deg(r.st.bikeBarShown)}°`); }
// 2. town and fast sweeper: leans into the turn (same sign as the yaw), both ways the same, never past 24 degrees
const town = hold(14, 1), townL = hold(14, -1), fast = hold(40, 1), fastL = hold(40, -1);
out(Math.abs(town.lean + townL.lean) < .02 && Math.sign(town.lean) === Math.sign(town.st.yawRate) && Math.abs(town.lean) < .43, '50 km/h full lock, right and left', `radius ${town.R.toFixed(1)} / ${townL.R.toFixed(1)} m · lean ${deg(town.lean)}° / ${deg(townL.lean)}°`);
out(fast.R > town.R && Math.abs(fast.lean) <= .421 && fast.leanMax <= .43 && Math.abs(fast.lean) > .2, '144 km/h full lock: capped near 24°', `radius ${fast.R.toFixed(0)} / ${fastL.R.toFixed(0)} m · lean ${deg(fast.lean)}° (max ${deg(fast.leanMax)}°)`);
out(Math.sign(town.roll) === -Math.sign(town.lean) && Math.abs(Math.abs(town.roll) - Math.abs(town.lean)) < 1e-6, 'bike roll = lean (rider and bike together)', `roll ${deg(town.roll)}°`);
// 3. quick left-right flick at 25 m/s: passes through upright smoothly, roll rate stays within the rider's limit
{
  const st = { ...initialVehicle({ x: 0, z: 0, heading: 0 }), speed: 25, contactGrace: 0 }; let prev = 0, maxRate = 0, maxJerk = 0, prevRate = 0, crossings = 0, samples = [];
  for (let t = 0; t < 4; t += 1 / 120) {
    const steer = t < 1 ? 1 : t < 2 ? -1 : t < 3 ? 1 : 0;
    advanceVehicle(st, { steer, gas: st.speed < 25 ? .5 : 0, reverse: 0 }, bike, [], 1 / 120);
    const l = st.lean, rate = (l - prev) * 120; if (Math.sign(l) !== Math.sign(prev) && prev) crossings++;
    maxRate = Math.max(maxRate, Math.abs(rate)); maxJerk = Math.max(maxJerk, Math.abs(rate - prevRate) * 120); prev = l; prevRate = rate;
    if (Math.abs(t % .5) < 1 / 120) samples.push(deg(l));
  }
  out(crossings >= 2 && maxRate < 3.3 && maxJerk < 60 && samples.every(x => Math.abs(x) <= 24.2), 'left-right-left flicks at 90 km/h', `lean every 0.5 s: ${samples.join(' ')}° · peak roll rate ${maxRate.toFixed(2)} rad/s`);
  // 4. release: eases upright
  out(Math.abs(st.lean) < .05, 'bars released -> eases upright within 1 s', `lean ${deg(st.lean)}° after 1 s`);
}
// 5. braking hard while leaned over at 30 m/s: the bike stands up a little, nothing jumps, it slows
{
  const st = { ...initialVehicle({ x: 0, z: 0, heading: 0 }), speed: 30, contactGrace: 0 }; let leanBefore = 0, maxJump = 0, prev = 0;
  for (let t = 0; t < 3; t += 1 / 120) {
    const braking = t > 1.5 ? 1 : 0;
    advanceVehicle(st, { steer: 1, gas: braking ? 0 : (st.speed < 30 ? .6 : 0), reverse: braking }, bike, [], 1 / 120);
    if (Math.abs(t - 1.5) < 1 / 240) leanBefore = st.lean;
    maxJump = Math.max(maxJump, Math.abs(st.lean - prev)); prev = st.lean;
  }
  out(Math.abs(st.lean) <= Math.abs(leanBefore) + .01 && st.speed < 20 && maxJump < .05, 'hard braking while leaned at 108 km/h', `lean ${deg(leanBefore)}° -> ${deg(st.lean)}° · speed ${(st.speed * 3.6).toFixed(0)} km/h`);
}
// 6. the car model is unchanged for cars
{
  const car = { wheelbase: 2.55, width: .96, length: 4.55, perf: null, mass: 1400, world };
  const st = { ...initialVehicle({ x: 0, z: 0, heading: 0 }), speed: 20, contactGrace: 0 };
  for (let t = 0; t < 2; t += 1 / 120) advanceVehicle(st, { steer: 1, gas: .3 }, car, [], 1 / 120);
  out(st.lean === undefined && Math.abs(st.roll) < .08, 'cars still use the car model', `roll ${deg(st.roll)}° · yaw rate ${st.yawRate.toFixed(2)} rad/s`);
}
{ // the rider (vehicle-rider.mjs) reaches the bike's own controls, and its parts are closed and valid
  const { createRequire } = await import('module');
  globalThis.window ??= globalThis; globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
  createRequire(import.meta.url)('../../dist/vehicle-models.js');
  const { buildRider } = await import('../../dist/vehicle-rider.mjs'), VM = globalThis.VehicleModels;
  const m = buildRider(VM.riderPose('sport')), b = VM.get('ninja', '#c8d3d2', false, 2), points = m.parts.flatMap(p => p.v);
  const reach = q => Math.min(...points.map(v => Math.hypot(v[0] - q[0], v[1] - q[1], v[2] - q[2])));
  const gaps = [1, -1].flatMap(s => [reach([s * b.bar.x, b.bar.y, b.bar.z]), reach([s * b.peg.x, b.peg.y, b.peg.z])]).concat(reach([0, b.seat.y, b.seat.z]));
  out(gaps.every(g => g < .05), 'the rider reaches both bars, both pegs and the seat', gaps.map(g => (g * 100).toFixed(1)).join(', ') + ' cm');
  let open = 0, bad = 0;
  for (const p of m.parts) { const e = new Map(); for (const f of p.faces) { if (f.i.some(i => !p.v[i]?.every(Number.isFinite))) bad++; if (p.closed) f.i.forEach((a, k) => { const c = f.i[(k + 1) % f.i.length], key = Math.min(a, c) + '_' + Math.max(a, c); e.set(key, (e.get(key) || 0) + (a < c ? 1 : -1)); }); } if ([...e.values()].some(v => v)) open++; }
  out(!open && !bad, 'the rider is built from closed, valid parts', `${m.parts.length} parts`);
}
process.exitCode = fail ? 1 : 0;
