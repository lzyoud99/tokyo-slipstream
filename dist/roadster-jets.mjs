/* Claude: the Roadster's rocket jets, as in v109 (game.js updateRocket), shared by the Grove and the Bayshore run.
 *   Space (held)  lift jets: the car rises at 3 m/s, up to 12 m; let go and it falls under gravity (v110.47; it used to
 *                 sink at a constant 2.8 m/s). It keeps
 *                 driving all the while (throttle, brakes and steering work as on the road).
 *   Q / E         (or the left/right arrows while the jets are lit or the car is up) roll the car with the turn jets,
 *                 2.4 rad/s, right round if you keep going. A banked car is pushed sideways by its jets; after release
 *                 the sideways drift fades. Back on the wheels the roll settles to upright.
 *   tank          firing jets use the shared tank (lift 14 %/s, turn jets 7 %/s, B thrust 33 %/s); it refills at 9 %/s when idle.
 * The ground under the car can be raised (env.floorAt: a roof it is over); the car rests on it and drives across it.
 * Heading convention as in the physics: forward = (sin h, cos h); the right of travel is (-cos h, sin h). */
export const JETS = { rise: 3, g: 9.81, ceiling: 12, rollRate: 2.4, strafe: 6.5, clearTraffic: 1.4 };

export function updateJets(state, inp, dt, env = {}) {
  const j = state.jet ??= { alt: 0, roll: 0, strafe: 0, fuel: 100, lift: false, turn: 0, floor: 0 };
  const floor = Math.max(0, env.floorAt ? env.floorAt(state.x, state.z, j.alt) : 0);
  const liftRequested = !!inp.lift, rolling = Math.max(-1, Math.min(1, inp.roll || 0));
  const wasUp = j.alt > j.floor + .01;
  j.lift = liftRequested && j.fuel > 0;
  const turnRequested = (j.alt > floor + .1 || liftRequested) && rolling !== 0;
  j.turn = j.fuel > 0 && turnRequested ? rolling : 0;
  if (j.turn) j.roll += j.turn * dt * JETS.rollRate;
  // v110.47 real gravity: lit, the lift jets hold a 3 m/s climb (they push at about 2.5 g to get there); cut, the car falls freely at 9.81 m/s2
  j.vy ??= 0;
  if (j.lift) j.vy = Math.min(JETS.rise, j.vy + 25 * dt); else j.vy -= JETS.g * dt;   // the jets push at ~2.5 g
  j.alt += j.vy * dt;
  if (j.alt >= JETS.ceiling) { j.alt = JETS.ceiling; j.vy = Math.min(0, j.vy); }
  if (j.alt <= floor) { if (j.vy < -2) j.landed = -j.vy; j.alt = floor; j.vy = 0; }
  j.floor = floor;
  const grounded = j.alt <= floor + .001;
  if (grounded) {
    // wheels down: the roll settles to the nearest upright
    const up = Math.round(j.roll / (Math.PI * 2)) * Math.PI * 2;
    j.roll += (up - j.roll) * Math.min(1, dt * 6);
    j.turn = 0;
  }
  // only firing jets use the tank; idle, it refills
  j.thrust = !!inp.thrust && j.fuel > 0;
  const use = (j.lift ? 14 : 0) + (j.turn ? 7 : 0) + (j.thrust ? 33 : 0);
  if (use) j.fuel = Math.max(0, j.fuel - use * dt);
  else if (!liftRequested && !turnRequested && !inp.thrust) j.fuel = Math.min(100, j.fuel + 9 * dt);
  // a banked car under power is pushed sideways; after release the drift fades
  if (grounded) j.strafe = 0;
  else {
    const push = j.lift || j.turn ? Math.sin(j.roll) * JETS.strafe : 0;
    j.strafe += (push - j.strafe) * (1 - Math.exp(-dt * 4.8));
    state.x += -Math.cos(state.heading) * j.strafe * dt; state.z += Math.sin(state.heading) * j.strafe * dt;
  }
  j.landed = wasUp && grounded;
  return j;
}

export const airborne = state => !!state.jet && state.jet.alt > state.jet.floor + .1;
