import { roadPose, nearestRoad } from './playcanvas-route.mjs';

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const MAX_STEP = 1 / 120;
const STEERING_LOCK = .58;
const TIRE_GRIP = 10.5;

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
  const response = input.steerResponse ?? 1;
  state.steering = approach(state.steering, input.steer, 9 * response, dt);
  state.wheelAngle = approach(state.wheelAngle, -state.steering * STEERING_LOCK, 12 * response, dt);
  const gas = Number(input.gas || 0), reverse = Number(input.reverse || 0);
  const drive = gas && speedBefore >= 0 ? 11.8 * gas : !gas && speedBefore <= 0 ? -6.7 * reverse : 0;
  state.speed = clamp(state.speed + drive * dt, -12, 61);
  const braking = Math.max(Number(input.brake || 0), speedBefore > 0 ? reverse : speedBefore < 0 ? gas : 0);
  const resistance = .48 + Math.abs(state.speed) * .035 + braking * 21;
  state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - resistance * dt);

  const yawRate = state.speed * Math.tan(state.wheelAngle) / vehicle.wheelbase;
  const gripLimit = TIRE_GRIP * (input.turnStrength ?? 1) / Math.max(Math.abs(state.speed), 1);
  const turn = clamp(yawRate, -gripLimit, gripLimit) * dt;
  state.heading += turn;
  const forwardX = Math.sin(state.heading), forwardZ = Math.cos(state.heading);
  const beforeX = state.x, beforeZ = state.z;
  state.x += forwardX * state.speed * dt;
  state.z += forwardZ * state.speed * dt;

  for (const car of traffic) {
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
      if (closing < 0) state.speed -= closing * forwardNormal;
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
  const lateralAcceleration = accelerationX * forwardZ - accelerationZ * forwardX;
  const longitudinalAcceleration = accelerationX * forwardX + accelerationZ * forwardZ;
  state.roll = approach(state.roll, clamp(lateralAcceleration * .009, -.115, .115), 7, dt);
  state.pitch = approach(state.pitch, clamp(-longitudinalAcceleration * .005, -.075, .11), 8, dt);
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
