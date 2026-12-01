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
{ // v110.71: the fork and bars turn with the wheel, and the rider's hands stay on them
  const VM = globalThis.VehicleModels, { buildRider, riderBones, riderJoints, qTurn } = await import('../../dist/vehicle-rider.mjs'), { realScale, scaleModel } = await import('../../dist/vehicle-real.mjs');
  const raw = VM.get('ninja', '#c8d3d2', false, 2), bike = scaleModel(raw, realScale('ninja', raw)), kinds = k => bike.parts.filter(p => p.steer === k);
  out(kinds('upper').length >= 7 && kinds('lower').length >= 5 && raw.fork && bike.parts.filter(p => p.material === 'rubber' && !p.steer).length >= 2, 'fork, bars, sliders and fender are marked to turn', `${kinds('upper').length} upper and ${kinds('lower').length} lower parts`);
  const pose = VM.riderPose('sport'), J = riderJoints(pose), parts = buildRider(pose).parts, names = new Set(parts.map(p => p.bone)), A = raw.fork.axle, L = Math.hypot(raw.fork.top[1] - A[1], raw.fork.top[2] - A[2]), u = [0, (raw.fork.top[1] - A[1]) / L, (raw.fork.top[2] - A[2]) / L];
  const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), move = (b, p) => qTurn(b.q, p.map((v, i) => v - b.pivot[i])).map((v, i) => v + b.to[i]);
  const bars = t => p => qTurn([...u.map(v => v * Math.sin(t / 2)), Math.cos(t / 2)], p.map((v, i) => v - A[i])).map((v, i) => v + A[i]);
  const still = riderBones(J), moved = Math.max(...Object.values(still.bones).map(b => dist(b.to, b.pivot) + Math.hypot(b.q[0], b.q[1], b.q[2])));
  out(['torso', 'head', 'legs', 'upper1', 'upper-1', 'lower1', 'lower-1'].every(n => names.has(n) && still.bones[n]) && parts.every(p => p.bone) && moved < .03, 'every rider part has a bone, and riding straight keeps the usual pose', `at most ${moved.toFixed(4)} off it`);
  let miss = 0, elbow = 0, tip = 0, jump = 0, hands = 0, n = 0;
  for (const lean of [-.42, 0, .42]) for (const tuck of [0, .5, 1]) { let last = null; for (let t = -.5; t <= .5001; t += .01) {
    const r = riderBones(J, { hand: bars(t), tuck, lean, steer: t }); n++; miss = Math.max(miss, r.miss); tip = Math.max(tip, r.tip);
    for (const s of [-1, 1]) { elbow = Math.max(elbow, dist(move(r.bones['upper' + s], J.arms[s].E), r.bones['lower' + s].to)); hands = Math.max(hands, dist(move(r.bones['lower' + s], J.arms[s].G), bars(t)(J.arms[s].G))); }
    const now = [move(r.bones.torso, J.neck), r.bones['lower1'].to, r.bones['lower-1'].to].flat(); if (last) jump = Math.max(jump, ...[0, 3, 6].map(k => dist(now.slice(k, k + 3), last.slice(k, k + 3)))); last = now;
  } }
  out(hands < .002 && miss < .002 && elbow < .002, 'hands stay on the bars and elbows stay joined, lock to lock', `${n} poses: hands within ${(hands * 1000).toFixed(2)} mm, elbows within ${(elbow * 1000).toFixed(2)} mm`);
  out(tip < .3 && jump < .05, 'the rider leans no further than needed, without jumps', `torso tipped at most ${deg(tip)}°, at most ${(jump * 100).toFixed(1)} cm for each 0.6° of bars`);
}
process.exitCode = fail ? 1 : 0;
