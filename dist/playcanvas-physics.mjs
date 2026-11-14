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
  const t = { steeringSensitivity: 10, steerRamp: -3, brakeForce: 1 };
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
  return { ...pose, speed: 0, steering: 0, wheelAngle: 0, wheelTravel: 0,
    roll: 0, pitch: 0, suspension: 0, traveled: 0, contacts: 0, touching: false };
}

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

function step(state, input, vehicle, traffic, obstacles, dt) {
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
  const gas = Number(input.gas || 0), reverse = Number(input.reverse || 0);
  const drive = gas && speedBefore >= 0 ? 11.8 * gas : !gas && speedBefore <= 0 ? -6.7 * reverse : 0;
  state.speed = clamp(state.speed + drive * dt, -12, 61);
  const braking = Math.max(Number(input.brake || 0), speedBefore > 0 ? reverse : speedBefore < 0 ? gas : 0);
  const resistance = .48 + Math.abs(state.speed) * .035 + braking * 21 * T.brakeForce;
  state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - resistance * dt);

  // Grip-limited yaw with the v109 response; signed speed so reversing steers the right way.
  const mu = 1.05 * TRACTION * (1 + .9 * snap), aMax = 9.81 * mu;
  let r = state.speed / WHEELBASE_FEEL * Math.tan(-state.steerAngle);
  r = clamp(r, -aMax / Math.max(v, 4), aMax / Math.max(v, 4));
  state.yawRate = approach(state.yawRate || 0, r, 9 * (1 + 2 * snap), dt);
  const turn = state.yawRate * dt;
  state.heading += turn;
  const forwardX = Math.sin(state.heading), forwardZ = Math.cos(state.heading);
  const beforeX = state.x, beforeZ = state.z;
  state.x += forwardX * state.speed * dt;
  state.z += forwardZ * state.speed * dt;

  // Traffic drives like people: each car keeps its cruise speed, but brakes for whatever is in its path
  // (the player or another car) to hold a ~1.4 s gap, stops if blocked, and pulls away gently afterwards.
  const playerRoad = nearestRoad(state.x, state.z);
  for (const car of traffic) {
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
    for (const other of traffic) if (other !== car && other.direction === car.direction)
      obstacle(other.distance, other.lane, other.length, other.width, other.speed);
    if (car.stunned > 0) { car.stunned -= dt; target = Math.min(target, car.speed); }
    const rate = target < car.speed ? 7.5 : 2.2;                       // brake firmly, accelerate gently
    car.speed += Math.max(-rate * dt, Math.min(rate * dt, target - car.speed));
    const x = car.x, z = car.z;
    car.distance += car.speed * car.direction * dt;
    trafficPose(car);
    car.wheelTravel = (car.wheelTravel || 0) + Math.hypot(car.x - x, car.z - z);
  }
  const collider = { ...state, width: vehicle.width, length: vehicle.length };
  let hit = false;
  for (let pass = 0; pass < 3; pass++) {
    let corrected = false;
    for (const car of obstacles) {
      const contact = vehicleContact(collider, car);
      if (!contact) continue;
      const { nx, nz, overlap } = contact;
      collider.x += nx * (overlap + .003);
      collider.z += nz * (overlap + .003);
      const forwardNormal = forwardX * nx + forwardZ * nz;
      const otherSpeed = car.speed * (Math.sin(car.heading) * nx + Math.cos(car.heading) * nz);
      const closing = state.speed * forwardNormal - otherSpeed;
      if (closing < 0) state.speed -= closing * forwardNormal * .55;
      // A traffic car that touches you loses speed too (it doesn't keep shoving): it drops to your speed
      // along its direction, holds off for a moment, and the push is shared instead of all on you.
      if (car.cruise !== undefined) {
        const along = state.speed * (forwardX * Math.sin(car.heading) + forwardZ * Math.cos(car.heading));
        car.speed = Math.max(0, Math.min(car.speed, along * .9));
        car.stunned = 1.2;
      }
      hit = corrected = true;
    }
    if (!corrected) break;
  }
  state.x = collider.x;
  state.z = collider.z;
  const road = nearestRoad(state.x, state.z);
  // The waterfront is a physical boundary beyond the promenade. Steering stays free.
  if (road.lateral > 17.2 - vehicle.width) {
    const edge = roadPose(road.distance, 17.2 - vehicle.width);
    state.x = edge.x;
    state.z = edge.z;
    state.speed *= Math.exp(-12 * dt);
    hit = true;
  }

  if (hit && !state.touching && state.contactGrace <= 0) state.contacts++;
  state.contactGrace = hit ? .16 : Math.max(0, (state.contactGrace || 0) - dt);
  state.touching = hit;
  const traveled = (state.x - beforeX) * forwardX + (state.z - beforeZ) * forwardZ;
  state.wheelTravel += traveled;
  state.traveled += Math.abs(traveled);
  // Project the velocity change onto the car's current axes. A positive local
  // X acceleration needs positive Z roll to move the top toward negative X.
  const velocityBeforeX = Math.sin(headingBefore) * speedBefore;
  const velocityBeforeZ = Math.cos(headingBefore) * speedBefore;
  const accelerationX = (forwardX * state.speed - velocityBeforeX) / dt;
  const accelerationZ = (forwardZ * state.speed - velocityBeforeZ) / dt;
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
  const obstacles = traffic.concat(scenery);
  for (let i = 0; i < steps; i++) step(state, input, vehicle, traffic, obstacles, dt);
}
