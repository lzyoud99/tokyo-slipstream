import { roadPose, nearestRoad } from './playcanvas-route.mjs';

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
  return { ...pose, speed: 0, vLat: 0, yawRate: 0, rearGrip: 1, spinning: false, sliding: 0, steering: 0, wheelAngle: 0, wheelTravel: 0,
    roll: 0, pitch: 0, suspension: 0, traveled: 0, contacts: 0, touching: false };
}

/* ---------------------------------------------------------------------------------- rigid-body contact
 * 2D impulses between oriented boxes with mass and yaw inertia. Angular convention: heading h, forward
 * (sin h, cos h); a point at offset r moves with w * (r.z, -r.x); an impulse J at r changes w by
 * (r.z J.x - r.x J.z) / I. Static obstacles (trees, buildings) have infinite mass. */
const MASS = { player: 1300, sedan: 1500, hatch: 1250, suv: 2000, kei: 850, van: 2100, pickup: 2300, sport: 1400, bus: 12000, truck: 9000 };
const RESTITUTION = .12, FRICTION = .45;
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
  const lock = Math.min(.55, (.45 + (.055 - .45) * clamp(v / 75, 0, 1)) * Math.sqrt(T.steeringSensitivity) * (1 + .35 * snap));
  state.steerAngle = approach(state.steerAngle || 0, cmd * ramp * lock, 5 + 4 * steerPower * (1 + 3 * snap), dt);
  state.steering = clamp(state.steerAngle / Math.max(.001, lock), -1, 1);
  state.wheelAngle = -state.steerAngle;                       // road-wheel angle for the rig (+ = left)
  const gas = Number(input.gas || 0), reverse = Number(input.reverse || 0), handbrake = !!input.handbrake;
  const D = clamp(T.driftSensitivity ?? .5, 0, 1), S = clamp(T.spinSensitivity ?? .5, 0, 1);
  // ---- longitudinal (state.speed = speed along the car's heading)
  const drive = state.spinning ? 0 : gas && speedBefore >= 0 ? 11.8 * gas : !gas && speedBefore <= 0 ? -6.7 * reverse : 0;
  state.speed = clamp(state.speed + drive * dt, -12, 61);
  const braking = Math.max(Number(input.brake || 0), speedBefore > 0 ? reverse : speedBefore < 0 ? gas : 0);
  const resistance = .48 + Math.abs(state.speed) * .035 + braking * 21 * T.brakeForce + (handbrake ? 5.5 : 0) + (state.spinning ? 7 : 0);
  state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - resistance * dt);

  // ---- rear grip (1 = v109 handling). Drops with the handbrake, past the grip limit in hard turns, and with
  // throttle mid-corner, each scaled by the drift sensitivity; recovers smoothly.
  const mu = 1.05 * TRACTION * (1 + .9 * snap), aMax = 9.81 * mu;
  const rRaw = state.speed / WHEELBASE_FEEL * Math.tan(-state.steerAngle);
  let gripTarget = 1;
  if (D > 0) {
    if (handbrake && v > 3) gripTarget = Math.min(gripTarget, .5 - .38 * D);
    // Turning too hard: held at the grip limit at speed long enough, the rear steps out.
    const atLimit = Math.abs(v * rRaw) > aMax * 1.3 && v > 35 - 20 * D;
    state.limitTime = atLimit ? (state.limitTime || 0) + dt : Math.max(0, (state.limitTime || 0) - 2 * dt);
    const hold = (1 - D) * 3 + .25;
    if (state.limitTime > hold) gripTarget = Math.min(gripTarget, clamp(.75 - (state.limitTime - hold) * (.4 + D), .25, 1));
    // Power oversteer only above the middle of the drift slider (the default keeps the v109 feel).
    if (D > .5 && gas > .5 && Math.abs(state.steering) > .55 && v > 6 && v < 30) gripTarget = Math.min(gripTarget, 1 - (D - .5) * 1.2 * gas * Math.abs(state.steering));
  }
  if (state.impactLoose > 0) { state.impactLoose -= dt; gripTarget = Math.min(gripTarget, .25); }
  state.rearGrip = approach(state.rearGrip ?? 1, gripTarget, gripTarget < (state.rearGrip ?? 1) ? 14 : 3, dt);
  const g = state.spinning ? .05 : state.rearGrip, loose = 1 - g;

  // ---- yaw: v109 grip-limited response; when the rear is loose the car rotates further (oversteer) and
  // keeps rotating into the slide unless you counter-steer.
  const velAngle = Math.atan2(Math.sin(state.heading) * state.speed + Math.cos(state.heading) * (state.vLat || 0),
    Math.cos(state.heading) * state.speed - Math.sin(state.heading) * (state.vLat || 0));
  const speedTotal = Math.hypot(state.speed, state.vLat || 0);
  let beta = speedTotal > 1 ? Math.atan2(Math.sin(state.heading - velAngle), Math.cos(state.heading - velAngle)) : 0;
  if (state.speed < 0) beta = 0;
  const clampR = aMax / Math.max(v, 4) * (1 + 1.2 * loose);
  let r = clamp(rRaw * (1 + .7 * loose), -clampR, clampR);
  if (state.spinning) {
    state.yawRate *= Math.exp(-1.1 * dt);
    state.yawRate -= Math.sign(state.yawRate) * Math.min(Math.abs(state.yawRate), 1.2 * dt);
  } else {
    state.yawRate = approach(state.yawRate || 0, r, 9 * (1 + 2 * snap) * (1 - .75 * loose), dt);
    state.yawRate += loose * Math.sin(beta) * Math.min(speedTotal, 30) * .11 * dt;   // the rear swings out
  }
  state.heading += state.yawRate * dt;

  // ---- lateral velocity: tyres pull the velocity toward the heading; with a loose rear they slide.
  const fwx = Math.sin(state.heading), fwz = Math.cos(state.heading), sdx = fwz, sdz = -fwx;
  let vx = Math.sin(headingBefore) * speedBefore + Math.cos(headingBefore) * (state.vLat || 0);
  let vz = Math.cos(headingBefore) * speedBefore - Math.sin(headingBefore) * (state.vLat || 0);
  // longitudinal change applied above along the new heading
  let vf = vx * fwx + vz * fwz, vl = vx * sdx + vz * sdz;
  vf += state.speed - speedBefore;
  const latGrip = state.spinning ? .9 : 3 + 13 * g * g;
  const vlBefore = vl;
  vl *= Math.exp(-latGrip * dt);
  // sliding sideways scrubs speed
  if ((g < .9 || state.spinning) && Math.abs(vlBefore) > .5) vf -= Math.sign(vf) * Math.min(Math.abs(vf), Math.abs(vlBefore - vl) * .35);
  state.speed = vf; state.vLat = vl;
  // spin-out: the slide angle passes the spin limit (spin sensitivity 0 = never)
  if (!state.spinning && S > 0 && speedTotal > 6 && Math.abs(beta) > 2.1 - 1.5 * S) state.spinning = true;
  if (state.spinning && Math.hypot(vf, vl) < 2.5 && Math.abs(state.yawRate) < .8) { state.spinning = false; state.rearGrip = .6; }
  state.sliding = Math.max(Math.abs(vl) - .8, handbrake && v > 3 ? 1 : 0, state.spinning ? 3 : 0);
  state.slipAngle = beta;

  const forwardX = fwx, forwardZ = fwz;
  state.x += (fwx * vf + sdx * vl) * dt;
  state.z += (fwz * vf + sdz * vl) * dt;

  // Traffic drives like people: each car keeps its cruise speed, but brakes for whatever is in its path
  // (the player or another car) to hold a ~1.4 s gap, stops if blocked, and pulls away gently afterwards.
  // Cars knocked out of their lane are free rigid bodies: they slide and spin to a stop and stay as wrecks.
  const playerRoad = nearestRoad(state.x, state.z);
  for (const car of traffic) {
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
      obstacle(other.distance, other.dynamic ? other.roadLat : other.lane, other.length, other.width, other.dynamic ? 0 : other.speed);
    if (car.stunned > 0) { car.stunned -= dt; target = Math.min(target, car.speed); }
    const rate = target < car.speed ? 7.5 : 2.2;                       // brake firmly, accelerate gently
    car.speed += Math.max(-rate * dt, Math.min(rate * dt, target - car.speed));
    const x = car.x, z = car.z;
    car.distance += car.speed * car.direction * dt;
    trafficPose(car);
    car.wheelTravel = (car.wheelTravel || 0) + Math.hypot(car.x - x, car.z - z);
  }

  // ---- collisions as rigid bodies
  const P = { x: state.x, z: state.z, heading: state.heading, width: vehicle.width, length: vehicle.length,
    vx: fwx * vf + sdx * vl, vz: fwz * vf + sdz * vl, w: state.yawRate,
    invM: 1 / MASS.player, invI: 12 / (MASS.player * (vehicle.length ** 2 + (vehicle.width * 2) ** 2)) * (.25 + 1.5 * S) };
  let hit = false, biggest = 0;
  for (let pass = 0; pass < 3; pass++) {
    let any = false;
    for (const car of traffic) {
      const c = vehicleContact(P, car);
      if (!c) continue;
      bodyOf(car);
      const before = [car.vx, car.vz, car.w];
      const j = resolve(P, car, c);
      if (!car.dynamic && (j > 900 || Math.hypot(car.vx - before[0], car.vz - before[1]) > .8 || Math.abs(car.w) > .15)) car.dynamic = true;
      if (!car.dynamic) {   // a light bump: the car stays in its lane, slower
        car.speed = Math.max(0, car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading));
        car.stunned = 1.2;
      }
      biggest = Math.max(biggest, j); hit = any = true;
    }
    for (const o of scenery) {
      const c = vehicleContact(P, o);
      if (!c) continue;
      const j = resolve(P, { ...o, ...STATIC }, c);
      biggest = Math.max(biggest, j); hit = any = true;
    }
    if (!any) break;
  }
  // traffic knocked loose collides with other traffic and the scenery
  for (const a of traffic) {
    if (!a.dynamic) continue;
    bodyOf(a);
    for (const b of traffic) {
      if (b === a || (b.dynamic && b.index < a.index)) continue;
      const c = vehicleContact(a, b);
      if (!c) continue;
      bodyOf(b);
      const j = resolve(a, b, c);
      if (j > 600) b.dynamic = true;
      else if (!b.dynamic) { b.speed = Math.max(0, b.vx * Math.sin(b.heading) + b.vz * Math.cos(b.heading)); b.stunned = 1.5; }
    }
    for (const o of scenery) { const c = vehicleContact(a, o); if (c) resolve(a, { ...o, ...STATIC }, c); }
  }
  if (hit) {
    state.x = P.x; state.z = P.z;
    const nf = P.vx * fwx + P.vz * fwz, nl = P.vx * sdx + P.vz * sdz;
    state.speed = nf; state.vLat = nl;
    // A sharp hit loosens the rear for a moment, so the impulse's rotation carries through.
    const dw = P.w - state.yawRate;
    state.yawRate = P.w;
    if (S > 0 && Math.abs(dw) > .35) state.impactLoose = Math.min(1.2, Math.abs(dw) * .5 * (.4 + S));
    if (S > 0 && Math.abs(dw) > 2.6 - 1.8 * S) state.spinning = true;
  }
  const road = nearestRoad(state.x, state.z);
  // The waterfront is a physical boundary beyond the promenade. Steering stays free.
  if (road.lateral > 17.2 - vehicle.width) {
    const edge = roadPose(road.distance, 17.2 - vehicle.width);
    state.x = edge.x;
    state.z = edge.z;
    state.speed *= Math.exp(-12 * dt);
    state.vLat *= Math.exp(-12 * dt);
    hit = true;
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
  state.roll = approach(state.roll, clamp(lateralAcceleration * .0065, -.075, .075), 6, dt);
  state.pitch = approach(state.pitch, clamp(-longitudinalAcceleration * .0028, -.05, .05), 5, dt);
  state.suspension = approach(state.suspension, hit ? -.025 : 0, 11, dt);
}

export function advanceVehicle(state, input, vehicle, traffic, elapsed, scenery = []) {
  const steps = Math.max(1, Math.ceil(elapsed / MAX_STEP));
  const dt = elapsed / steps;
  if (dt <= 0) return;
  state.contactGrace ??= 0;
  traffic.forEach((car, i) => { car.index = i; });
  for (let i = 0; i < steps; i++) step(state, input, vehicle, traffic, scenery, dt);
}
