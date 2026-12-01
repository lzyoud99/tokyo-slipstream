/* v110.73: taking a running car from its driver. Pure rules for the Node tests; grove-phase2.mjs moves the people.
 *
 *  The driver comes out, and the seat is clear after TAKEOVER.clear seconds: from then on you can get in and drive off (the
 *  engine never stopped). There is no fight and no ignition challenge; those belong to parked cars with the engine off.
 *  Pressing the button early is remembered, and gets you in when the seat clears if you are still at the car.
 *  The driver gets up by himself. If you take the car, he runs away. If you leave, he goes back and drives on; until he is in
 *  the seat you can come back and try again. */
export const TAKEOVER = { clear: .7, down: .35, up: 1.5, giveUp: 9, fleeFor: 12 };

export function makeTakeover() { return { t: 0, want: false, entered: false, leaving: false, back: 0, after: 0 }; }

export const seatClear = T => T.t >= TAKEOVER.clear && !T.entered;

/* what the driver is doing: out (of the door), down, watch (from beside the car), flee or return */
export function driverDoes(T) {
  if (T.t < TAKEOVER.down) return 'out';
  if (T.t < TAKEOVER.up) return 'down';
  return T.entered ? 'flee' : T.leaving ? 'return' : 'watch';
}

/* the player presses the button at the car: true when it was used */
export function pressTakeover(T, { atDoor }) {
  if (!atDoor || T.entered) return false;
  T.want = true;
  return true;
}

/* one frame. near: still by the car. atDoor: close enough to get in. driverBack: the driver has reached the seat again.
 * Returns 'enter' (put the player in the car), 'left' (they walked away: the activity fails), 'again' (they came back and
 * pressed the button), 'driverIn' (the driver has the car again: over), 'done' (the driver has run off: over) or null. */
export function stepTakeover(T, dt, { near = true, atDoor = false, driverBack = false } = {}) {
  T.t += dt;
  if (T.entered) { T.after += dt; return T.after > TAKEOVER.fleeFor ? 'done' : null; }
  if (T.want && !atDoor && !near) T.want = false;                       // walked off after pressing it
  if (T.leaving && T.want && atDoor) { T.leaving = false; T.back = 0; return 'again'; }
  if (T.want && atDoor && seatClear(T)) { T.entered = true; T.want = false; return 'enter'; }
  if (!near && !T.leaving) { T.leaving = true; T.back = 0; return 'left'; }
  if (T.leaving && T.t >= TAKEOVER.up) {
    T.back += dt;
    if (driverBack || T.back > TAKEOVER.giveUp) return 'driverIn';
  }
  return null;
}
