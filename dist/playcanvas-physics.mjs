import { roadPose, nearestRoad, laneCenters } from './playcanvas-route.mjs';

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const MAX_STEP = 1 / 120;
/* v109 handling, ported from game.js handling() so the steering feel, sensitivity, ramp-up, brake force
 * and body roll/pitch match the tuned legacy game. Tuning is shared with the legacy page through the same
 * localStorage key ('tokyo-slipstream-tuning': steeringSensitivity 10 = stock, steerRamp -3 = stock
 * "instant", brakeForce 1 = stock). Unlike v109, heading is free: no clamp to the road and no hands-off
 * pull back to the road direction, so the car can turn around, U-turn and leave the road. */
const WHEELBASE_FEEL = 2.6;          // v109 handling wheelbase (feel), m
const TRACTION = 1;                  // v109 c.traction/10.65 for the 911 (clamped .75..1.3)
// Claude: developer switches (dev-menu.mjs): drive through things, engine power multiplier
export const devFlags = { noclip: false, power: 1 };
// Weather grip (v109 WEATHERS: rain .78, storm .64, fog .88, snow .5), set by the pages from the weather selector.
export const weatherFlags = { grip: 1 };
export const handlingTuning = (() => {
  // driftSensitivity / spinSensitivity: 0 = never, .5 = default (realistic), 1 = very loose.
  const t = { steeringSensitivity: 10, steerRamp: -3, brakeForce: 1, driftSensitivity: .5, spinSensitivity: .5 };
  try {
    const saved = JSON.parse(localStorage.getItem('tokyo-slipstream-tuning') || '{}');
    for (const k of Object.keys(t)) if (Number.isFinite(saved[k])) t[k] = saved[k];
  } catch {}
  return t;
})();
export function saveHandlingTuning() {
  try {
    const saved = JSON.parse(localStorage.getItem('tokyo-slipstream-tuning') || '{}');
    localStorage.setItem('tokyo-slipstream-tuning', JSON.stringify({ ...saved, ...handlingTuning, geometryVersion: 2 }));
  } catch {}
}

export function initialVehicle(pose) {
  return { ...pose, damage: 0, alignment: 0, impacts: [], speed: 0, vLat: 0, yawRate: 0, rearGrip: 1, spinning: false, sliding: 0, steering: 0, wheelAngle: 0, wheelTravel: 0,
    roll: 0, pitch: 0, suspension: 0, traveled: 0, contacts: 0, touching: false };
}

/* ---------------------------------------------------------------------------------- rigid-body contact
 * 2D impulses between oriented boxes with mass and yaw inertia. Angular convention: heading h, forward
 * (sin h, cos h); a point at offset r moves with w * (r.z, -r.x); an impulse J at r changes w by
 * (r.z J.x - r.x J.z) / I. Static obstacles (trees, buildings) have infinite mass. */
const MASS = { player: 1300, sedan: 1500, hatch: 1250, suv: 2000, kei: 850, van: 2100, pickup: 2300, sport: 1400, bus: 12000, truck: 9000 };
const RESTITUTION = .12, FRICTION = .45;
const lastContact = [0, 0];
function support(body, nx, nz) {
  const fx = Math.sin(body.heading), fz = Math.cos(body.heading), sx = fz, sz = -fx;
  const a = Math.sign(fx * nx + fz * nz) * body.length / 2, b = Math.sign(sx * nx + sz * nz) * body.width;
  return [fx * a + sx * b, fz * a + sz * b];
}
// a, b: { x, z, heading, width (half), length, vx, vz, w, invM, invI }. n from b to a. Returns impulse size.
function resolve(a, b, contact) {
  const { nx, nz, overlap } = contact;
  const sa = support(a, -nx, -nz), sb = support(b, nx, nz);
  const cx = (a.x + sa[0] + b.x + sb[0]) / 2, cz = (a.z + sa[1] + b.z + sb[1]) / 2;
  lastContact[0] = cx; lastContact[1] = cz;
  const rax = cx - a.x, raz = cz - a.z, rbx = cx - b.x, rbz = cz - b.z;
  const va = [a.vx + a.w * raz, a.vz - a.w * rax], vb = [b.vx + b.w * rbz, b.vz - b.w * rbx];
  const rvx = va[0] - vb[0], rvz = va[1] - vb[1], vn = rvx * nx + rvz * nz;
  const total = a.invM + b.invM || 1;
  // positional correction shared by inverse mass
  a.x += nx * (overlap + .002) * a.invM / total; a.z += nz * (overlap + .002) * a.invM / total;
  b.x -= nx * (overlap + .002) * b.invM / total; b.z -= nz * (overlap + .002) * b.invM / total;
  if (vn >= 0) return 0;
  const crA = raz * nx - rax * nz, crB = rbz * nx - rbx * nz;
  const k = a.invM + b.invM + crA * crA * a.invI + crB * crB * b.invI;
  const j = -(1 + RESTITUTION) * vn / k;
  // friction along the tangent, limited by the normal impulse
  const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz;
  const ctA = raz * tx - rax * tz, ctB = rbz * tx - rbx * tz;
  const jt = Math.max(-FRICTION * j, Math.min(FRICTION * j, -vt / (a.invM + b.invM + ctA * ctA * a.invI + ctB * ctB * b.invI)));
  const Jx = nx * j + tx * jt, Jz = nz * j + tz * jt;
  a.vx += Jx * a.invM; a.vz += Jz * a.invM; a.w += (raz * Jx - rax * Jz) * a.invI;
  b.vx -= Jx * b.invM; b.vz -= Jz * b.invM; b.w -= (rbz * Jx - rbx * Jz) * b.invI;
  return j;
}
function bodyOf(car) {
  const m = car.mass ??= MASS[car.style?.type] || 1500;
  const L = car.length, W = car.width * 2;
  if (!car.dynamic) { car.vx = Math.sin(car.heading) * car.speed; car.vz = Math.cos(car.heading) * car.speed; car.w = 0; }
  car.invM = 1 / m; car.invI = 12 / (m * (L * L + W * W));
  return car;
}
const STATIC = { vx: 0, vz: 0, w: 0, invM: 0, invI: 0 };

// Return the shortest world-space translation that separates oriented rectangles.
export function vehicleContact(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z;
  const aLength = a.length * .5, bLength = b.length * .5;
  const radius = Math.hypot(a.width, aLength) + Math.hypot(b.width, bLength);
  if (dx * dx + dz * dz >= radius * radius) return null;
  const afx = Math.sin(a.heading), afz = Math.cos(a.heading);
  const bfx = Math.sin(b.heading), bfz = Math.cos(b.heading);
  let overlap = Infinity, nx = 0, nz = 0;
  for (const [x, z] of [[afx, afz], [afz, -afx], [bfx, bfz], [bfz, -bfx]]) {
    const projected = dx * x + dz * z;
    const reach = aLength * Math.abs(afx * x + afz * z) + a.width * Math.abs(afz * x - afx * z) +
      bLength * Math.abs(bfx * x + bfz * z) + b.width * Math.abs(bfz * x - bfx * z);
    const depth = reach - Math.abs(projected);
    if (depth <= 0) return null;
    if (depth < overlap) {
      overlap = depth;
      nx = x * Math.sign(projected || 1);
      nz = z * Math.sign(projected || 1);
    }
  }
  return { overlap, nx, nz };
}

export function trafficPose(car) {
  const pose = roadPose(car.distance, car.lane);
  if (car.direction < 0) pose.heading += Math.PI;
  return Object.assign(car, pose);
}

/* Claude: motorcycle steering (Ninja H2), replacing the car's steering model for bikes.
 *  - parking speed (< 3 m/s): the bars steer directly (kinematic, up to 0.55 rad of bar);
 *  - road speed (> 9 m/s): the rider's input is a lean angle. The lean sets the turn, as a balanced turn does:
 *    yaw rate = g tan(lean) / v, so the same lean turns tightly when slow and gently in a fast sweeper;
 *  - between the two the regimes blend;
 *  - maximum lean comes from the tyres: tan(lean) <= lateral grip / g (surface and downforce included), up to 55
 *    degrees. Braking uses part of the grip (friction circle), so braking while leaned over stands the bike up a
 *    little and widens the line rather than tucking the front;
 *  - the bike tips in at a limited roll rate (quicker at low speed, slower at high speed, as the wheels' gyroscopic
 *    effect grows), passes smoothly through upright from one side to the other, and eases upright when the input
 *    is released. The bike does not slide sideways (w decays). */
/* v110.37: the Ninja H2 steers and leans as in v109 (game.js handling()). It follows the same steering as the cars
 * (speed-sensitive lock: big bar angles at parking speed, small ones at speed), so at low speed it is the front wheel
 * that turns it, not a lean. The lean is drawn from the cornering load: half the angle a real bike would need
 * (atan(lateral acceleration / g)), small corrections stay upright, capped near 24 degrees, and it follows a
 * low-passed target on a critically damped spring (no snaps, no overshoot). */
function bikeSteer(state, cmd, u, r, w, dt) {
  const latAcc = u * r, raw = Math.atan2(latAcc, 9.81);
  const slow = clamp((Math.abs(u) - 3) / 9, 0, 1) ** 1.5;                     // below ~45 km/h the bars do the turning, it stays nearly upright
  const tgt = clamp((raw - .03 * Math.tanh(raw / .03)) * .5, -.42, .42) * slow;
  state.bikeLeanTarget = (state.bikeLeanTarget || 0) + (tgt - (state.bikeLeanTarget || 0)) * (1 - Math.exp(-dt * 6));
  const wn = 5.5, n = Math.max(1, Math.ceil(dt / .01)), h = dt / n;
  let lean = state.lean || 0, vel = state.leanRate || 0;
  for (let i = 0; i < n; i++) { vel += (wn * wn * (state.bikeLeanTarget - lean) - 2 * wn * vel) * h; lean += vel * h; }
  state.lean = lean; state.leanRate = vel;
  state.bikeBar = state.steerAngle || 0; state.bikeBarShown = state.bikeBar;   // the bars show the real steering angle
  return { r, w };
}

function step(state, input, vehicle, traffic, scenery, dt) {
  const speedBefore = state.speed;
  const headingBefore = state.heading;
  const T = handlingTuning, v = Math.abs(state.speed);
  // Steering ramp-up: how gradually steering builds while a key is held (v109 steerHold / steerRamp).
  const cmd = clamp(input.steer || 0, -1, 1);
  if (cmd) state.steerHold = Math.sign(state.steerHold || 0) === Math.sign(cmd) ? state.steerHold + Math.sign(cmd) * dt : Math.sign(cmd) * dt;
  else state.steerHold = 0;
  const rampT = Math.max(0, T.steerRamp) * .9, ramp = rampT < .02 ? 1 : .35 + .65 * Math.min(1, Math.abs(state.steerHold) / rampT);
  const steerPower = Math.pow(T.steeringSensitivity, 1.3);
  const s0 = Math.max(0, -T.steerRamp), snap = Math.min(1, s0) + Math.max(0, s0 - 1) * .6;
  // Speed-sensitive lock: generous at parking speed, small at highway speed (capped at 1.2 rad).
  // v109 capped this at 1.2 rad, which with free heading would spin the car on the spot at parking speed;
  // 0.55 rad (about a 4.2 m turning radius) only differs below ~22 km/h, where grip doesn't limit the turn.
  // v110.39: full lock at parking speed (about 35 degrees on a car; less on long trucks, vehicle.lockMax), tapering to a
  // small, controllable angle at speed; letting go returns the wheels progressively (self-aligning grows with speed)
  const L0 = vehicle.lockMax || .6;
  const lockCurve = Math.max(.45 + (.055 - .45) * clamp(v / 75, 0, 1), L0 - (L0 - .45) * clamp(v / 8, 0, 1));   // full lock below ~30 km/h, the v109 curve above
  const lock = Math.min(L0 * 1.1, lockCurve * Math.sqrt(T.steeringSensitivity) * (1 + .35 * snap));
  const steerRate = (5 + 4 * steerPower * (1 + 3 * snap)) * (cmd ? 1 : clamp(.35 + v / 12, .35, 1));   // released: a slow return when parking, the full rate above ~28 km/h
  state.steerAngle = approach(state.steerAngle || 0, cmd * ramp * lock, steerRate, dt);
  state.steering = clamp(state.steerAngle / Math.max(.001, lock), -1, 1);
  state.wheelAngle = -state.steerAngle;                       // road-wheel angle for the rig (+ = left)
  const gas = Number(input.gas || 0), reverse = Number(input.reverse || 0), handbrake = !!input.handbrake;
  const D = clamp(T.driftSensitivity ?? .5, 0, 1), S = clamp(T.spinSensitivity ?? .5, 0, 1);
  /* ---- Tyre model (single-track "bicycle" model). Body frame: u forward, w lateral toward +side
   * (the side a positive yaw rate turns to), r = d(heading)/dt. Each axle's tyres produce a lateral force
   * that grows with slip angle and saturates at mu * load (tanh). The rear has more grip and stiffness than
   * the front, so at the limit the nose runs wide (a stable track car): it never oversteers on its own.
   * Below the limit the car follows the v109 steering exactly (same lock, sensitivity and ramp-up).
   * Handbrake: the rear wheels lock. A locked tyre slides, so its force points against its sliding
   * direction: it brakes the car (about 0.5 g, it stops if held) and it has no sideways grip of its own, so
   * in a turn the rear comes round. Held, the engine can't drive the locked rear wheels.
   * Throttle in a slide spins the rear wheels and keeps the rear light (drift sustain, scaled by the drift
   * sensitivity); lift off and it grips. Spin sensitivity sets how much a stability aid limits rotation. */
  const m = 1300, Iz = 1650, a = 1.305, b = 1.202, Lw = a + b, gN = 9.81, Lw_ = Lw;
  // Aerodynamic downforce: a GT3 car's grip grows with the square of speed (about +35% at 200 km/h).
  const vAbs = Math.hypot(state.speed, state.vLat || 0), aero = 1 + Math.min(.6, .35 * (vAbs / 55.6) ** 2);
  // Surface under the car (previous step): asphalt 1, concrete sidewalk / promenade .9, grass .55.
  const surf = state.surfaceGrip ?? 1;
  const PF = vehicle.perf || null;                                 // per-car v109 stats (null: the Rennsport tune)
  const mu = 1.05 * TRACTION * (PF ? PF.grip : 1) * (1 + .9 * snap) * weatherFlags.grip * (state.suspGrip ?? 1) * (state.damageGrip ?? 1), aMax = gN * mu * aero * surf;   // v109 grip (incl. its snappy settings)
  // Longitudinal weight transfer (from last step's acceleration): braking loads the front, unloads the rear.
  const transfer = clamp(-(state.longAccel || 0) * .45 / Lw_ / gN * .5, -.12, .15);   // tyres and springs soak up half
  const frontLoad = Math.max(.85, 1 + transfer / .48), rearLoad = Math.max(.85, 1 - transfer / .52);
  let u = state.speed, w = state.vLat || 0, r = state.yawRate || 0;
  const delta = -state.steerAngle + (state.alignment || 0);           // front road-wheel angle, + toward +side (bent steering pulls)
  // Power-limited acceleration (~400 kW / 1300 kg): 1.2 g off the line, falling off with speed.
  let drive = handbrake ? 0 : gas && speedBefore >= 0 ? Math.min(11.8 * (PF ? PF.grip * Math.min(1, PF.power ** .6) : 1) * Math.sqrt(devFlags.power), 360 * (PF ? PF.power : 1) * devFlags.power / Math.max(Math.abs(speedBefore), 1)) * gas * Math.min(1, .45 + .55 * surf) * (state.enginePower ?? (1 - .35 * (state.damage || 0))) : !gas && speedBefore <= 0 ? -6.7 * reverse : 0;
  /* Boost (v109 overboost, B): +20% engine power and a push of its own (5.5 m/s2 times the grip; the Roadster's
   * cold-gas thrust is 35 m/s2), up to 15% over the car's top speed. The page decides whether it is lit (tank). */
  const topBase = (PF ? PF.top * 1.03 : 80) * (devFlags.power > 1 ? 1 + .25 * Math.log2(devFlags.power) : 1);
  const boosting = !!input.boost && gas > 0 && !handbrake && speedBefore >= 0 && (state.enginePower ?? 1) > 0;
  state.boosting = boosting;
  if (boosting) {
    const ceiling = topBase * 1.15, limiter = clamp((ceiling - speedBefore) / 3, 0, 1);
    drive = drive * (PF && PF.electric ? 1 : 1.2) + (input.rocket ? 35 : 5.5 * Math.min(1, surf)) * gas * limiter;
  }
  const braking = Math.max(Number(input.brake || 0), speedBefore > 0 ? reverse : speedBefore < 0 ? gas : 0);
  const fade = clamp((Math.abs(u) - 1.2) / 2.5, 0, 1);               // tyre model fades in above walking pace
  // v110.43 per-axle grip (relative to the four-wheel average already in aMax)
  const axleF = clamp((state.gripFront ?? surf) / Math.max(.05, surf), .3, 1.8), axleR = clamp((state.gripRear ?? surf) / Math.max(.05, surf), .3, 1.8);
  // v110.43 bike wheelies and stoppies: hard throttle at low speed lifts the front (the H2's wheelie control cuts power
  // near the balance point); hard braking at speed lifts the rear. The lifted wheel has no grip to steer or hold a line.
  if (vehicle.bike) {
    const aL = state.longAccel || 0; let tgt = 0;
    // v110.84: the front only comes up under boost (the owner: "only wheelie when boosting")
    if (boosting && gas > .8 && u > .5 && u < 30) tgt = clamp(Math.max(aL - 6, 3) / 6, 0, .55);
    else if (braking > .5 && u > 8 && aL < -8.5) tgt = -clamp((-aL - 8.5) / 8, 0, .28);
    const wl = state.wheelie || 0, rate = Math.abs(tgt) > Math.abs(wl) && Math.sign(tgt || wl) === Math.sign(wl || tgt) ? 1.1 : 2;
    state.wheelie = wl + clamp(tgt - wl, -rate * dt, rate * dt);
    if (state.wheelie > .45) drive *= .7;
  } else state.wheelie = 0;
  const lift01 = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
  const frontContact = 1 - lift01((state.wheelie - .12) / .2), rearContact = 1 - lift01((-state.wheelie - .08) / .15);
  // v109 steering: the yaw rate the driver asks for, limited by grip (understeer at the limit).
  let rTarget = clamp(u / WHEELBASE_FEEL * Math.tan(delta), -aMax / Math.max(Math.abs(u), 4), aMax / Math.max(Math.abs(u), 4));
  // stability aid (spin sensitivity 0 = always catches the slide, 1 = off)
  const betaNow = Math.abs(u) > 2 ? Math.atan2(w, Math.abs(u)) : 0, betaMax = .3 + 2.6 * S;
  if (Math.abs(betaNow) > betaMax) rTarget += Math.sign(betaNow) * (Math.abs(betaNow) - betaMax) * 8 * (1 - S);
  // rear tyre: real lateral grip with more capacity than the front needs (stable), or locked by the handbrake
  const vRy = w - b * r, alphaR = Math.atan2(vRy, Math.max(Math.abs(u), .5));
  let FxR = 0, FyR = 0, slideR = 0;
  if (handbrake && Math.hypot(u, vRy) > .3) {
    const sp = Math.hypot(u, vRy), k = 1.0 * surf * rearLoad * m * gN * a / Lw;   // locked tyre: sliding friction (~0.5 g of braking)
    FxR = -k * u / sp; FyR = -k * vRy / sp; slideR = 1;
    if (Math.abs(alphaR) > .12) state.drifting = true;                // the rear has come round: a drift
  } else {
    // A drift (started by the handbrake or a hit) is kept going by throttle, which spins the rear wheels;
    // lifting off or catching the slide ends it. Normal cornering never starts one (stiff, grippy rear).
    if (state.drifting && (Math.abs(alphaR) < .07 || !gas)) state.driftEnd = (state.driftEnd || 0) + dt; else state.driftEnd = 0;
    if (state.driftEnd > .25) state.drifting = false;
    // drivetrain: rear drive holds a drift on the throttle; all-wheel drive less so; front drive cannot (it pushes wide)
    const dt2 = vehicle.drive === 'awd' ? .55 : vehicle.drive === 'fwd' ? 0 : 1;
    const sustain = state.drifting ? gas * D * 1.4 * dt2 * clamp((Math.abs(alphaR) - .05) / .1, 0, 1) : 0;
    // loose surfaces (the Regatta Park dirt loop): the rear lets go earlier and slides more progressively
    const capR = 1.3 * aMax * rearLoad * m * a / Lw * Math.max(.15, 1 - sustain) * (1 - .22 * (state.surfaceLoose || 0)) * axleR * rearContact;
    FyR = -capR * Math.tanh(alphaR / (.06 + .05 * (state.surfaceLoose || 0)));
    slideR = state.drifting || Math.abs(betaNow) > .2 ? clamp((Math.abs(alphaR) - .06) / .12, 0, 1) : 0;
  }
  // front tyre: the lateral force that gives the requested yaw, within the front's grip
  const capF = 1.05 * aMax * frontLoad * m * b / Lw * (vehicle.drive === 'fwd' ? 1 - .22 * gas : 1) * axleF * frontContact;   // front drive: power understeer
  const MzNeed = Iz * (rTarget - r) * 9 * (1 + 2 * snap) * .5;
  const FyF = clamp((MzNeed + b * FyR) / a, -capF, capF);
  if (fade > 0) {
    u += ((m * drive + FxR) / m + w * r) * dt * fade + (1 - fade) * drive * dt;
    w += ((FyF + FyR) / m - u * r) * dt * fade;
    r += ((a * FyF - b * FyR) / Iz) * dt * fade;
  } else u += drive * dt;
  // walking pace: kinematic steering (no slip), as in v109
  const rKin = u / WHEELBASE_FEEL * Math.tan(delta * frontContact);   // a lifted front wheel does not steer
  if (fade < 1) { r = r * fade + rKin * (1 - fade); w *= fade; }
  // brakes, rolling resistance and drag on speed along the car (v109 values)
  // Brakes limited by tyre grip (ABS): ~1.5 g on slicks, more with downforce; the brake slider scales the
  // pedal and the tyre limit. Engine braking when you lift off. Aero drag grows with speed squared.
  // v110.43 hills: gravity along the car's heading (state.grade = rise per metre; the page sets it). Rolling resistance
  // below holds a car at rest on grades under ~5%, as a parked car would
  u -= 9.81 * (state.grade || 0) * dt;
  const brakeDecel = (PF ? PF.brake : 1) * Math.min(21 * T.brakeForce, gN * 1.5 * aero * surf * weatherFlags.grip * Math.min(1.25, Math.max(.6, T.brakeForce)));
  const engineBrake = !gas && !handbrake && Math.abs(u) > 3 ? 1.1 * Math.min(1, Math.abs(u) / 20) : 0;
  const offRoad = state.surfaceDrag ?? (surf < .7 ? 2.2 : 0);          // grass drags (open world: per surface)
  const resistance = .48 + (Math.abs(u) * .035 + u * u * .00035) * (PF ? PF.resist : 1) + braking * brakeDecel + engineBrake + offRoad;
  u = Math.sign(u) * Math.max(0, Math.abs(u) - resistance * dt);
  // split surfaces (v110.43): more drag on one side (two wheels on grass) yaws the car toward it; braking with one side
  // on low grip yaws it toward the grippy side. +r turns toward the car's left (+x)
  if (!vehicle.bike && fade > 0) {
    const gl = state.gripLeft ?? surf, gr = state.gripRight ?? surf;
    const dA = ((state.dragLeft || 0) - (state.dragRight || 0)) + braking * brakeDecel * (gl - gr) / Math.max(.1, gl + gr);
    r += .35 * dA * dt * Math.sign(u) * fade;
  }
  if (handbrake && Math.abs(u) < .4 && Math.abs(w) < .4) { u = 0; w = 0; r *= .8; }   // held: the car stops
  // over the normal top speed (after boost) the extra bleeds off through drag instead of snapping back
  if (u > topBase && !boosting) u = Math.max(topBase, u - (2.5 + (u - topBase) * .6) * dt);
  u = clamp(u, -12, topBase * (boosting || u > topBase ? 1.15 : 1));
  if (vehicle.bike) ({ r, w } = bikeSteer(state, cmd, u, r, w, dt));
  state.longAccel = (u - speedBefore) / dt;
  state.speed = u; state.vLat = w; state.yawRate = r;
  // Visual steering follows the car's actual motion, not the key: the front wheels point along the front
  // axle's velocity (lateral velocity + a x yaw rate), which is the real turn angle and gives countersteer in a
  // slide. Below walking pace (no meaningful motion) they follow the steering input as when parking.
  {
    const a = (vehicle.wheelbase || 2.5) * .52, moving = clamp((Math.abs(u) - 1) / 3, 0, 1);
    const actual = Math.abs(u) > .3 ? -Math.atan2(w + a * r, Math.abs(u)) * Math.sign(u) : 0;   // steerAngle sign (+steer gives -yaw)
    state.wheelTurn = vehicle.bike ? clamp(state.bikeBarShown || 0, -.55, .55) : clamp(state.steerAngle * (1 - moving) + actual * moving, -.55, .55);
    state.wheelAngle = -state.wheelTurn;                      // road-wheel angle for the rig (+ = left)
  }
  // Sequential 6-speed: gear and rpm for the dash and the engine sound (shift points from the v109 car).
  {
    const gs = PF ? Math.max(.6, PF.top * 3.6 / 300) : 1, tops = [80, 120, 156, 190, 225, 290].map(t => t * gs), kmh = Math.abs(u) * 3.6;
    let g = 0; while (g < 5 && kmh > tops[g] * .97) g++;
    const lo = g ? tops[g - 1] * .97 : 0;
    state.gear = u < -.5 ? -1 : kmh < 1 && !gas ? 0 : g + 1;
    state.rpm = Math.round(state.gear <= 0 ? 1200 + gas * 2500 : 3800 + Math.min(1, (kmh - lo * .9) / (tops[g] - lo * .9)) * 5300);
  }
  // Locked rear wheels stop turning (the wheel visuals read this).
  state.rearTravel = (state.rearTravel || 0) + (handbrake ? 0 : u * dt);
  state.heading += r * dt;
  const fwx = Math.sin(state.heading), fwz = Math.cos(state.heading), sdx = fwz, sdz = -fwx;
  const vf = u, vl = w;
  const beta = Math.abs(u) > 2 ? Math.atan2(w, Math.abs(u)) : 0;
  state.slipAngle = beta;
  state.spinning = Math.abs(beta) > 1.1 && Math.hypot(u, w) > 4;
  // smoke and skid marks only for a real slide (not normal cornering)
  state.sliding = Math.hypot(u, w) > 3 ? Math.max(slideR * 2, handbrake ? 1.5 : 0, state.spinning ? 3 : 0) : 0;
  const forwardX = fwx, forwardZ = fwz;
  const x0 = state.x, z0 = state.z;
  state.x += (fwx * vf + sdx * vl) * dt;
  state.z += (fwz * vf + sdz * vl) * dt;

  // Traffic drives like people: each car keeps its cruise speed, but brakes for whatever is in its path
  // (the player or another car) to hold a ~1.4 s gap, stops if blocked, and pulls away gently afterwards.
  // Cars knocked out of their lane are free rigid bodies: they slide and spin to a stop and stay as wrecks.
  // Claude: open-world maps (vehicle.world) have no Bayshore route; their traffic is driven by the map (car.external).
  const playerRoad = vehicle.world ? null : nearestRoad(state.x, state.z);
  for (const car of traffic) {
    if (car.external) continue;
    if (car.dynamic && car.recover) {
      // Recovering after a crash: drive slowly back into a lane of its own direction (turning around if it
      // ended up facing the wrong way), then rejoin normal traffic.
      const x = car.x, z = car.z, rd = nearestRoad(car.x, car.z);
      const roadHeading = roadPose(rd.distance).heading + (car.direction < 0 ? Math.PI : 0);
      const tp = roadPose(rd.distance + car.direction * 14, car.laneTarget);
      const err = Math.atan2(Math.sin(Math.atan2(tp.x - car.x, tp.z - car.z) - car.heading), Math.cos(Math.atan2(tp.x - car.x, tp.z - car.z) - car.heading));
      const want = Math.min(car.cruise ?? 12, 10) * clamp(1 - Math.abs(err) / 2.2, .3, 1);
      car.speed += clamp(want - car.speed, -6 * dt, 2.2 * dt);
      car.heading += clamp(err * 2.2, -car.speed / 5, car.speed / 5) * dt;
      car.vx = Math.sin(car.heading) * car.speed; car.vz = Math.cos(car.heading) * car.speed; car.w = 0;
      car.x += car.vx * dt; car.z += car.vz * dt;
      car.distance = rd.distance; car.roadLat = rd.lateral; car.sliding = 0;
      car.wheelTravel = (car.wheelTravel || 0) + Math.hypot(car.x - x, car.z - z);
      const headingErr = Math.atan2(Math.sin(car.heading - roadHeading), Math.cos(car.heading - roadHeading));
      if (Math.abs(headingErr) < .08 && Math.abs(rd.lateral - car.laneTarget) < .3) {
        Object.assign(car, { dynamic: false, recover: false, lane: car.laneTarget, distance: rd.distance, stoppedFor: 0 });
      }
      continue;
    }
    if (car.dynamic) {
      const x = car.x, z = car.z;
      const f = [Math.sin(car.heading), Math.cos(car.heading)], sd = [f[1], -f[0]];
      let cf = car.vx * f[0] + car.vz * f[1], cl = car.vx * sd[0] + car.vz * sd[1];
      cf -= Math.sign(cf) * Math.min(Math.abs(cf), 4.5 * dt);           // driver brakes, tyres roll
      cl -= Math.sign(cl) * Math.min(Math.abs(cl), 8 * dt);             // sideways: tyres scrub
      car.vx = f[0] * cf + sd[0] * cl; car.vz = f[1] * cf + sd[1] * cl;
      car.w -= Math.sign(car.w) * Math.min(Math.abs(car.w), .9 * dt); car.w *= Math.exp(-.35 * dt);   // sliding tyres let it keep spinning
      car.x += car.vx * dt; car.z += car.vz * dt; car.heading += car.w * dt;
      car.speed = Math.max(0, cf);
      car.sliding = Math.abs(cl) > 1 || Math.abs(car.w) > .6 ? 1 : 0;
      const rd = nearestRoad(car.x, car.z); car.distance = rd.distance; car.roadLat = rd.lateral;
      car.wheelTravel = (car.wheelTravel || 0) + Math.max(0, (car.x - x) * f[0] + (car.z - z) * f[1]);
      // At rest for a moment: the driver collects themselves and drives back into a lane of their direction.
      car.stoppedFor = Math.hypot(car.vx, car.vz) < .6 && Math.abs(car.w) < .15 ? (car.stoppedFor || 0) + dt : 0;
      if (car.stoppedFor > 1.5) {
        const lanes = laneCenters.filter(l => Math.sign(l) === Math.sign(car.lane || car.direction));
        car.laneTarget = lanes.reduce((best, l) => Math.abs(l - rd.lateral) < Math.abs(best - rd.lateral) ? l : best, lanes[0]);
        car.recover = true; car.speed = 0; car.stunned = 0;
      }
      continue;
    }
    car.cruise ??= car.speed;
    const half = car.length / 2;
    let target = car.cruise;
    // Measured along the road (distance and lane), so curves don't hide what is ahead.
    const obstacle = (odist, olat, olen, owidth, ospeedAlong) => {
      const ahead = (odist - car.distance) * car.direction, side = Math.abs(olat - car.lane);
      if (ahead <= 0 || ahead > 70 || side > car.width + owidth + .4) return;
      const gap = ahead - half - olen / 2;
      const safe = Math.max(0, ospeedAlong) + (gap - 3) / 1.4;      // close the gap to 3 m over ~1.4 s
      target = Math.min(target, Math.max(0, safe));
    };
    const pAlong = state.speed * Math.cos(state.heading - roadPose(playerRoad.distance).heading - (car.direction < 0 ? Math.PI : 0));
    obstacle(playerRoad.distance, playerRoad.lateral, vehicle.length, vehicle.width, pAlong);
    for (const other of traffic) if (other !== car && (other.dynamic || other.direction === car.direction))
      obstacle(other.distance, other.dynamic ? other.roadLat : other.lane, other.length, other.width, other.dynamic && !other.recover ? 0 : other.speed);
    if (car.stunned > 0) { car.stunned -= dt; target = Math.min(target, car.speed); }
    // Stuck behind something (a wreck, a stopped player) for 1.5 s: change into the free adjacent lane of
    // this direction, smoothly over ~2.5 s, if nothing is near in that lane.
    if (car.laneTo === undefined || car.laneTo === null) {
      car.blocked = target < car.cruise * .5 ? (car.blocked || 0) + dt : 0;
      if (car.blocked > 1.5) {
        const mine = laneCenters.filter(l => Math.sign(l) === Math.sign(car.lane) && Math.abs(l - car.lane) > 1);
        for (const l of mine) {
          const clear = traffic.every(o => o === car || Math.abs((o.dynamic ? o.roadLat : o.lane) - l) > 1.6 ||
            ((o.distance - car.distance) * car.direction < -12 || (o.distance - car.distance) * car.direction > 25)) &&
            !(Math.abs(playerRoad.lateral - l) < 1.9 && Math.abs(playerRoad.distance - car.distance) < 14);
          if (clear) { car.laneFrom = car.lane; car.laneTo = l; car.laneT = 0; car.laneLen = Math.max(5, car.speed * 2.5); car.blocked = 0; break; }
        }
      }
    } else {
      car.laneT += Math.max(car.speed, 2) * dt / car.laneLen;          // progress with distance driven
      const k = Math.min(1, car.laneT), e = k * k * (3 - 2 * k);
      car.lane = car.laneFrom + (car.laneTo - car.laneFrom) * e;
      if (k >= 1) { car.lane = car.laneTo; car.laneTo = null; }
      target = Math.max(target, 2);                                    // crawl out around the obstacle
    }
    const rate = target < car.speed ? 7.5 : 2.2;                       // brake firmly, accelerate gently
    car.braking = target < car.speed - .15;
    car.speed += Math.max(-rate * dt, Math.min(rate * dt, target - car.speed));
    const x = car.x, z = car.z;
    car.distance += car.speed * car.direction * dt;
    trafficPose(car);
    // during a lane change the body points along its actual path
    if (car.laneTo !== null && car.laneTo !== undefined && Math.hypot(car.x - x, car.z - z) > 1e-4) car.heading = Math.atan2(car.x - x, car.z - z);
    car.wheelTravel = (car.wheelTravel || 0) + Math.hypot(car.x - x, car.z - z);
  }

  const P0 = { x: x0, z: z0, heading: headingBefore };
  // ---- collisions as rigid bodies
  const P = { x: state.x, z: state.z, heading: state.heading, width: vehicle.width, length: vehicle.length,
    vx: fwx * vf + sdx * vl, vz: fwz * vf + sdz * vl, w: state.yawRate,
    invM: 1 / (vehicle.mass || MASS.player), invI: 12 / ((vehicle.mass || MASS.player) * (vehicle.length ** 2 + (vehicle.width * 2) ** 2)) * (.25 + 1.5 * S) };
  let hit = false, biggest = 0;
  for (let pass = 0; pass < 3; pass++) {
    let any = false;
    for (const car of (state.jet?.alt || 0) > 1.4 || devFlags.noclip ? [] : traffic) {     // over traffic on the jets (or no-clip)
      const c = vehicleContact(P, car);
      if (!c) continue;
      bodyOf(car);
      if (vehicle.plow) {
        /* RaptorTrax plows through traffic (v109 softTrafficHit): the car it hits is shoved aside and spun out,
         * the RaptorTrax loses ~6% of its speed per car and is not deflected or damaged. */
        const lat = (car.x - P.x) * sdx + (car.z - P.z) * sdz, sd = Math.abs(lat) > .05 ? Math.sign(lat) : (car.index % 2 ? 1 : -1);
        const closing = Math.abs(vf - (car.vx * fwx + car.vz * fwz)), hard = Math.min(1, closing / 33);
        car.x -= c.nx * (c.overlap + .05); car.z -= c.nz * (c.overlap + .05);
        const side = (4 + hard * 5) * sd, fwd = Math.max(vf * .7, car.vx * fwx + car.vz * fwz);
        car.vx = fwx * fwd + sdx * side; car.vz = fwz * fwd + sdz * side;
        car.w = sd * (2.5 + hard * 7) * .6;
        car.dynamic = true; car.recover = false; car.stoppedFor = 0;
        if (state.traveled - (car.plowedAt ?? -1e9) > 6) { P.vx *= .94; P.vz *= .94; car.plowedAt = state.traveled; biggest = Math.max(biggest, 4000 + 9000 * hard); }
        hit = any = true;
        continue;
      }
      const before = [car.vx, car.vz, car.w], push = -(P.vx * c.nx + P.vz * c.nz), pull = car.vx * c.nx + car.vz * c.nz;   // v110.73: who was moving into whom
      const j = resolve(P, car, c);
      if (car.recover && j > 300) { car.recover = false; car.stoppedFor = 0; }
      if (!car.dynamic && (j > 900 || Math.hypot(car.vx - before[0], car.vz - before[1]) > .8 || Math.abs(car.w) > .15)) car.dynamic = true;
      if (!car.dynamic) {   // a light bump: the car stays in its lane, slower
        car.speed = Math.max(0, car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading));
        car.stunned = 1.2;
      }
      if (j > 1500) (state.impacts ??= []).push({ x: lastContact[0], z: lastContact[1], j });
      if (j > 1500) (state.trafficHits ??= []).push({ car, x: lastContact[0], z: lastContact[1], j, push, pull });   // v110.43: traffic takes damage too
      biggest = Math.max(biggest, j); hit = any = true;
    }
    for (const o of scenery) {
      const c = vehicleContact(P, o);
      if (!c) continue;
      const j = resolve(P, { ...o, ...STATIC }, c);
      if (j > 1500) (state.impacts ??= []).push({ x: lastContact[0], z: lastContact[1], j });
      biggest = Math.max(biggest, j); hit = any = true;
    }
    if (!any) break;
  }
  // traffic knocked loose collides with other traffic and the scenery
  for (const a of traffic) {
    if (!a.dynamic || a.external) continue;
    bodyOf(a);
    for (const b of traffic) {
      if (b === a || (b.dynamic && b.index < a.index)) continue;
      const c = vehicleContact(a, b);
      if (!c) continue;
      bodyOf(b);
      const j = resolve(a, b, c);
      if (j > 300) { a.recover = false; a.stoppedFor = 0; if (b.recover) { b.recover = false; b.stoppedFor = 0; } }
      if (j > 600) b.dynamic = true;
      if (j > 2500) { (state.trafficHits ??= []).push({ car: a, x: lastContact[0], z: lastContact[1], j: j * .7 }, { car: b, x: lastContact[0], z: lastContact[1], j: j * .7 }); }
      else if (!b.dynamic) { b.speed = Math.max(0, b.vx * Math.sin(b.heading) + b.vz * Math.cos(b.heading)); b.stunned = 1.5; }
    }
    for (const o of scenery) { const c = vehicleContact(a, o); if (c) resolve(a, { ...o, ...STATIC }, c); }
  }
  if (hit) {
    if (biggest > 0) state.lastImpact = biggest;   // for the impact sound
    state.x = P.x; state.z = P.z;
    const nf = P.vx * fwx + P.vz * fwz, nl = P.vx * sdx + P.vz * sdz;
    state.speed = nf; state.vLat = nl;
    // A hit that kicks the car sideways or spins it puts it into a slide (the tyres then catch it or not).
    if (Math.abs(P.w - state.yawRate) > .4 || Math.abs(nl) > 2.5) state.drifting = true;
    state.yawRate = P.w;
  }
  if (vehicle.world) { if (worldContact(state, vehicle, P0, dt)) hit = true; }
  else {
    const road = nearestRoad(state.x, state.z);
    // Surface for the next step: road, kerb, sidewalk / promenade concrete, lawn (bay side 10.6-14 m).
    {
      const lat = road.lateral, al = Math.abs(lat);
      state.surfaceGrip = al < 8.2 ? 1 : al < 10.6 ? .9 : lat > 0 && al < 14 ? .55 : lat > 0 ? .9 : .55;
      // Crossing a kerb (8.2-8.41 m): a jolt through the suspension and a little speed.
      const onKerb = al > 8.15 && al < 8.5;
      if (onKerb && !state.onKerb && Math.hypot(state.speed, state.vLat) > 3) {
        state.kerbKick = .05; state.speed *= .985; state.vLat *= .9;
      }
      state.onKerb = onKerb;
    }
    // The waterfront is a physical boundary beyond the promenade. Steering stays free.
    if (road.lateral > 17.2 - vehicle.width) {
      const edge = roadPose(road.distance, 17.2 - vehicle.width);
      state.x = edge.x;
      state.z = edge.z;
      state.speed *= Math.exp(-12 * dt);
      state.vLat *= Math.exp(-12 * dt);
      hit = true;
    }

}
  if (hit && !state.touching && state.contactGrace <= 0) state.contacts++;
  state.contactGrace = hit ? .16 : Math.max(0, (state.contactGrace || 0) - dt);
  state.touching = hit;
  const traveled = state.speed * dt;   // wheels roll with the speed along the car (they slide sideways)
  state.wheelTravel += traveled;
  state.traveled += Math.abs(traveled);
  // Project the velocity change onto the car's current axes. A positive local
  // X acceleration needs positive Z roll to move the top toward negative X.
  const velocityBeforeX = Math.sin(headingBefore) * speedBefore + Math.cos(headingBefore) * (state.vLatBefore || 0);
  const velocityBeforeZ = Math.cos(headingBefore) * speedBefore - Math.sin(headingBefore) * (state.vLatBefore || 0);
  const accelerationX = (forwardX * state.speed + forwardZ * state.vLat - velocityBeforeX) / dt;
  const accelerationZ = (forwardZ * state.speed - forwardX * state.vLat - velocityBeforeZ) / dt;
  state.vLatBefore = state.vLat;
  // v109 body motion: roll from cornering load (capped 0.075 rad), pitch from braking/acceleration (0.05).
  const lateralAcceleration = accelerationX * forwardZ - accelerationZ * forwardX;      // Codex's projection (sign verified)
  const longitudinalAcceleration = accelerationX * forwardX + accelerationZ * forwardZ;
  // Roll only once the car is actually turning: speed x yaw rate (v109's load), not the instantaneous
  // lateral acceleration, which jumps the moment the front tyres load up. Contacts use the full value.
  const rollLoad = hit ? lateralAcceleration : state.speed * state.yawRate;
  if (vehicle.bike) state.roll = -(state.lean || 0);   // the lean (bikeSteer) is the roll: bike and rider lean together
  else state.roll = approach(state.roll, clamp(rollLoad * .0065, -.075, .075), 6, dt);
  state.pitch = approach(state.pitch, clamp(-longitudinalAcceleration * .0028, -.05, .05), 5, dt);
  state.kerbKick = Math.max(0, (state.kerbKick || 0) - dt * .4);
  state.suspension = approach(state.suspension, (hit ? -.025 : 0) + (state.kerbKick > .035 ? .04 : 0) - (state.surfaceGrip < .7 ? .01 * Math.sin(state.traveled * 4) : 0), 11, dt);
}

/* Claude: open-world surface and walls. vehicle.world = { surfaceAt(x, z) -> { grip, solid, drag, loose, name } }.
 * The four tyre contact patches set the grip (their average) and the surface drag; the body outline (corners and
 * side midpoints) must stay off solid cells (buildings, water, barriers, the map edge). A blocked move slides
 * along the wall on whichever axis is free and loses the velocity into the wall (no bounce). */
const outlineCache = new Map();
function outlinePoints(B, L) {
  const key = B.toFixed(3) + ',' + L.toFixed(3);
  if (!outlineCache.has(key)) {
    const pts = [], side = (ax, az, bx, bz) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .4)); for (let i = 0; i < n; i++) pts.push([ax + (bx - ax) * i / n, az + (bz - az) * i / n]); };
    side(B, L, -B, L); side(-B, L, -B, -L); side(-B, -L, B, -L); side(B, -L, B, L);
    outlineCache.set(key, pts);
  }
  return outlineCache.get(key);
}
function worldContact(state, vehicle, prev, dt) {
  const W = vehicle.world, L = vehicle.length / 2, B = vehicle.width;    // width is the half width
  // the body outline sampled every <= 0.4 m, so a thin wall (a 0.5 m divider) cannot slip between two samples
  const pts = outlinePoints(B, L);
  const blocked = (x, z, h) => {
    const fx = Math.sin(h), fz = Math.cos(h);
    for (const [lx, lz] of pts) { const s = W.surfaceAt(x + fz * lx + fx * lz, z - fx * lx + fz * lz); if (s.solid && !(devFlags.noclip && s.name !== 'outside')) return true; }
    // v110.47: thin solids (posts, trunks, fences, sign panels) as exact shapes against the car's real rectangle
    if (W.obstacle && !devFlags.noclip && W.obstacle(x, z, h, B, L)) return true;
    return false;
  };
  // swept test: a fast sideways step can carry the outline across a thin wall within one physics step
  let hitPose = null;                                       // where along the sweep the outline first met a solid
  const sweptBlocked = () => {
    const n = Math.ceil(Math.hypot(state.x - prev.x, state.z - prev.z) / .25);
    for (let i = 1; i < n; i++) { const t = i / n, x = prev.x + (state.x - prev.x) * t, z = prev.z + (state.z - prev.z) * t, h = prev.heading + (state.heading - prev.heading) * t;
      if (blocked(x, z, h)) { hitPose = { x, z, h }; return true; } }
    if (blocked(state.x, state.z, state.heading)) { hitPose = { x: state.x, z: state.z, h: state.heading }; return true; }
    return false;
  };
  let hit = false;
  if (sweptBlocked()) {
    hit = true;
    const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    let vx = fx * state.speed + fz * state.vLat, vz = fz * state.speed - fx * state.vLat;
    // v110.39: slide along the wall at any angle. The contact normal is the mean direction from the car's centre to
    // the outline points that are inside a solid; only the velocity into the wall is removed, and the car carries on
    // along the tangent (a glancing scrape keeps its speed instead of snagging on a diagonal wall).
    let nx = 0, nz = 0, obHit = null;
    { const HP = hitPose || { x: state.x, z: state.z, h: state.heading };
      const hx = Math.sin(HP.h), hz = Math.cos(HP.h), sol = (x, z) => { const sf = W.surfaceAt(x, z); return sf.solid && !(devFlags.noclip && sf.name !== 'outside') && !(W.obstacle && sf.name === 'post') ? 1 : 0; };   // posts: their exact normal (obstacle) instead
      // the wall's own normal, where the sweep met it: the solidity gradient around each outline point touching it
      for (const [lx, lz] of pts) { const px = HP.x + hz * lx + hx * lz, pz = HP.z - hx * lx + hz * lz; if (!sol(px, pz)) continue;
        for (const d of [.5, 1.2]) { nx += sol(px + d, pz) - sol(px - d, pz); nz += sol(px, pz + d) - sol(px, pz - d); } }
      // a thin solid's own contact normal (grove-colliders box(): from the car into it)
      const ob = W.obstacle && !devFlags.noclip ? W.obstacle(HP.x, HP.z, HP.h, B, L) : null; if (ob) { nx += ob.nx * 4; nz += ob.nz * 4; obHit = { ...ob, hx: HP.x, hz: HP.z }; }
      if (Math.hypot(nx, nz) < 1e-6) for (const [lx, lz] of pts) { const wx = hz * lx + hx * lz, wz = -hx * lx + hz * lz; if (sol(HP.x + wx, HP.z + wz)) { nx += wx; nz += wz; } } }
    const nl = Math.hypot(nx, nz), vn = nl > 1e-6 ? (vx * nx + vz * nz) / nl : 0;
    let slid = false;
    if (nl > 1e-6 && vn > 0) {
      nx /= nl; nz /= nl;
      const tx = vx - vn * nx, tz = vz - vn * nz;
      // walls are 1 m raster staircases: a slide along a diagonal one may catch a step corner, so try a small push off
      // the wall (2 to 25 cm) as well, with the heading as it is or already turned along the wall
      let want = Math.atan2(tx, tz); if (Math.abs(Math.atan2(Math.sin(want - state.heading), Math.cos(want - state.heading))) > Math.PI / 2) want += Math.PI;
      const eTan = Math.atan2(Math.sin(want - state.heading), Math.cos(want - state.heading)), hTry = Math.abs(eTan) < .6 ? [state.heading, state.heading + eTan * .5] : [state.heading];
      search: for (const push of [.02, .12, .25]) for (const k of [1, .5]) for (const hh of hTry) {
        const px = prev.x + tx * dt * k - nx * push, pz = prev.z + tz * dt * k - nz * push;
        if (!blocked(px, pz, hh)) { state.x = px; state.z = pz; vx = tx; vz = tz; if (hh !== state.heading) { state.heading = hh; state.yawRate *= .5; } slid = true; break search; }
      }
    }
    if (slid) {
      // the wall pushes the corner that touches it: a glancing contact turns the car parallel to the wall (the
      // heading follows the tangent), so a scrape stays a scrape instead of the tyres steering it back into the wall
      const tl = Math.hypot(vx, vz);
      if (tl > 2) {
        let want = Math.atan2(vx, vz); const e0 = Math.atan2(Math.sin(want - state.heading), Math.cos(want - state.heading));
        if (Math.abs(e0) > Math.PI / 2) want += Math.PI;                                    // reversing along the wall
        const e = Math.atan2(Math.sin(want - state.heading), Math.cos(want - state.heading));
        if (Math.abs(e) < .6) { const turn = e * Math.min(1, dt * 14); if (!blocked(state.x, state.z, state.heading + turn)) { state.heading += turn; state.yawRate *= .5; } }
      }
    }
    else if (obHit && nl > 1e-6) {
      // v110.47 (QA) a post or a trunk caught on the corner: the car stays where it was (out of it) but keeps its motion
      // along the contact (a corner clip glances off instead of stopping dead), and the off-centre blow turns it
      state.x = prev.x; state.z = prev.z;
      const n0x = nx / nl, n0z = nz / nl, vn0 = Math.max(0, vx * n0x + vz * n0z);
      vx = (vx - vn0 * n0x) * .85; vz = (vz - vn0 * n0z) * .85;
    }
    else if (!blocked(state.x, prev.z, state.heading)) { state.z = prev.z; vz = 0; }
    else if (!blocked(prev.x, state.z, state.heading)) { state.x = prev.x; vx = 0; }
    else {
      state.x = prev.x; state.z = prev.z; vx *= .2; vz *= .2;
      if (blocked(state.x, state.z, state.heading)) { state.heading = prev.heading; state.yawRate = 0; }
      if (blocked(state.x, state.z, state.heading)) {
        // still wedged (spawned or spun into a wall): step out towards the most open direction
        for (let r = .25; r <= 3; r += .25) {
          let done = false;
          for (let k = 0; k < 8 && !done; k++) { const a = k * Math.PI / 4, x = prev.x + Math.sin(a) * r, z = prev.z + Math.cos(a) * r;
            if (!blocked(x, z, state.heading)) { state.x = x; state.z = z; done = true; } }
          if (done) break;
        }
      }
    }
    if (obHit) {
      // the off-centre blow: the velocity change (dvx, dvz) acting at the touching point turns the car about its centre
      // (a box's moment of inertia, per unit mass, (len^2 + width^2) / 12); a direct hit through the centre does not
      const dvx = vx - (fx * state.speed + fz * state.vLat), dvz = vz - (fz * state.speed - fx * state.vLat), rx0 = obHit.cx - obHit.hx, rz0 = obHit.cz - obHit.hz;
      const I = ((2 * L) ** 2 + (2 * B) ** 2) / 12, dw = (rz0 * dvx - rx0 * dvz) / I;
      state.yawRate = (state.yawRate || 0) + clamp(dw * .6, -2.5, 2.5);
    }
    const impact = Math.hypot(fx * state.speed + fz * state.vLat - vx, fz * state.speed - fx * state.vLat - vz);
    const fx2 = Math.sin(state.heading), fz2 = Math.cos(state.heading);
    // scraping along the wall: friction grows with how squarely the car meets it (a 4-degree brush keeps most of its
    // speed, a square hit loses it)
    const vAll = Math.hypot(fx * state.speed + fz * state.vLat, fz * state.speed - fx * state.vLat) || 1;
    const scrub = Math.exp(-(.35 + 5 * clamp(Math.max(0, vn) / vAll, 0, 1)) * dt);
    state.speed = (vx * fx2 + vz * fz2) * scrub; state.vLat = (vx * fz2 - vz * fx2) * scrub;
    state.yawRate *= Math.exp(-8 * dt);
    if (impact > 2) state.lastImpact = Math.max(state.lastImpact || 0, impact * 1300 * .8);
    if (impact > 6) (state.impacts ??= []).push({ x: state.x + fx * L, z: state.z + fz * L, j: impact * 1300 });
  }
  // tyres: average grip of the four contact patches
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading), wb = (vehicle.wheelbase || 2.5) / 2, tw = B * .8;
  let grip = 0, drag = 0, loose = 0, names = {};
  const wg = [], wd = [];                                         // v110.43: per wheel (FL, FR, RL, RR; +x is the car's left)
  for (const [lx, lz] of [[tw, wb], [-tw, wb], [tw, -wb], [-tw, -wb]]) {
    const s = W.surfaceAt(state.x + fz * lx + fx * lz, state.z - fx * lx + fz * lz);
    const g = s.solid ? 1 : s.grip; wg.push(g); wd.push(s.drag || 0);
    grip += g / 4; drag += (s.drag || 0) / 4; loose += (s.loose ? 1 : 0) / 4; names[s.name] = (names[s.name] || 0) + 1;
  }
  state.surfaceGrip = grip; state.surfaceDrag = drag; state.surfaceLoose = loose;
  // per axle and per side: a front on grass understeers, a rear on grass slides, two wheels on grass pull that way
  state.gripFront = (wg[0] + wg[1]) / 2; state.gripRear = (wg[2] + wg[3]) / 2;
  state.gripLeft = (wg[0] + wg[2]) / 2; state.gripRight = (wg[1] + wg[3]) / 2; state.dragLeft = (wd[0] + wd[2]) / 2; state.dragRight = (wd[1] + wd[3]) / 2;
  state.surface = Object.entries(names).sort((a, b) => b[1] - a[1])[0][0];
  // ruts and bumps on loose ground
  state.kerbKick = Math.max(state.kerbKick || 0, loose > .5 && Math.abs(state.speed) > 6 && Math.sin(state.traveled * 2.3) > .97 ? .045 : 0);
  return hit;
}

export function advanceVehicle(state, input, vehicle, traffic, elapsed, scenery = []) {
  const steps = Math.max(1, Math.ceil(elapsed / MAX_STEP));
  const dt = elapsed / steps;
  if (dt <= 0) return;
  state.contactGrace ??= 0;
  traffic.forEach((car, i) => { car.index = i; });
  for (let i = 0; i < steps; i++) step(state, input, vehicle, traffic, scenery, dt);
}
