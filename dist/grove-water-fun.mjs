/* v110.96: dolphins and car-towed wakeboarding (pure: no engine imports, so the Node tests can run them).
 *  - Dolphins: a pod of three swims beside a moving boat now and then, leaping in turn (dolphinPose).
 *  - Wakeboarding: beside open water, E hooks a wakeboarder to the car on an 18 m rope; drive along the shore and the rider
 *    is towed over the water out to the side (towTarget). E again lets go: you ride on as the rider, gliding and steering
 *    with A / D, Space hops, until the board slows and sinks or runs onto the shore (wakeStep). */
export const ROPE = 18;
export const WAKEBOARD = { name: 'Wakeboarder', L: 1.6, B: .6, type: 'board', top: 20 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const polyOf = g => (pts, c) => { const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); g.polygon(pts, c, pts.map(() => n)); g.polygon([...pts].reverse(), c, pts.map(() => n.map(v => -v))); };

/* a bottlenose dolphin, 2.6 m, nose along +z, its middle at the origin */
export function buildDolphin(Geometry) {
  const g = new Geometry(), poly = polyOf(g), grey = '#6f7d88', belly = '#c9d2d8';
  g.beam([0, 0, -1.0], [0, .02, -.2], .2, grey, 12); g.beam([0, .02, -.2], [0, .02, .6], .3, grey, 12); g.beam([0, .02, .6], [0, -.02, 1.0], .22, grey, 12);
  g.beam([0, -.05, .95], [0, -.07, 1.32], .07, grey, 10); g.beam([0, -.12, -.4], [0, -.12, .75], .2, belly, 10);
  poly([[0, .28, .25], [0, .66, -.15], [0, .30, -.35]], grey);                                        // dorsal fin
  for (const s of [-1, 1]) { poly([[s * .22, -.12, .55], [s * .62, -.3, .2], [s * .24, -.16, .3]], grey); poly([[0, 0, -1.0], [s * .55, .02, -1.38], [s * .2, .02, -1.12]], grey); }   // flippers, flukes
  return g;
}
/* where dolphin i of the pod is at time t, relative to a boat of length L: x to the side, z ahead, y above the water,
 * pitch (nose up positive). Each leaps in turn: out of the water for about a third of its cycle. */
export function dolphinPose(t, i, L) {
  const side = i % 2 ? 1 : -1, ph = t * 2.1 + i * 2.1, s = Math.sin(ph);
  return { x: side * (2.6 + i * .9), z: L / 2 + 2 + i * 1.6 + Math.sin(t * .4 + i) * .8, y: s * 1.1 - .35, pitch: Math.cos(ph) * .7 };
}

/* the wakeboarder: board, legs, a crouched body and arms out to the rope's handle, nose along +z */
export function buildWakeboarder(Geometry) {
  const g = new Geometry(), suit = '#16181b', skin = '#c99a76', board = '#ff7a1a';
  g.box(0, 0, 0, .44, .05, 1.42, board, board);
  for (const s of [-1, 1]) { g.beam([s * .08, .05, s * .32], [s * .12, .5, s * .1], .07, suit, 8); g.beam([s * .12, .5, s * .1], [s * .08, .92, -.02], .08, suit, 8); }
  g.beam([0, .92, -.02], [0, 1.42, .12], .16, suit, 10); g.beam([0, 1.46, .14], [0, 1.66, .18], .11, skin, 10);
  for (const s of [-1, 1]) { g.beam([s * .16, 1.36, .12], [s * .14, 1.12, .42], .05, suit, 8); g.beam([s * .14, 1.12, .42], [s * .05, 1.0, .62], .045, skin, 8); }
  g.beam([-.2, 1.0, .64], [.2, 1.0, .64], .02, '#e8b020', 6);   // the handle
  return g;
}

/* where the towed rider wants to be: behind the car and out to the water side (side: +1 the car's left, -1 its right) */
export function towTarget(car, side, rope = ROPE) {
  const f = [Math.sin(car.heading), Math.cos(car.heading)], r = [Math.cos(car.heading), -Math.sin(car.heading)];
  return [car.x - f[0] * rope * .75 + r[0] * side * rope * .62, car.z - f[1] * rope * .75 + r[1] * side * rope * .62];
}
/* after the rope is let go: glide, steer, slow down. w = { x, z, heading, u, t, hop }. Returns null, 'shore' or 'sink' */
export function wakeStep(w, inp, dt, wet) {
  w.u = Math.max(0, w.u - (.35 + .006 * w.u * w.u) * dt);
  w.heading += -(inp.steer || 0) * 1.1 * Math.min(1, w.u / 4) * dt;
  if (inp.hop && !(w.hop > 0) && w.u > 3) w.hopV = 3.2;
  if (w.hopV !== undefined) { w.hop = (w.hop || 0) + w.hopV * dt; w.hopV -= 9.81 * dt; if (w.hop <= 0) { w.hop = 0; w.hopV = undefined; } }
  const nx = w.x + Math.sin(w.heading) * w.u * dt, nz = w.z + Math.cos(w.heading) * w.u * dt; w.t += dt;
  if (!wet(nx, nz)) return 'shore';
  w.x = nx; w.z = nz;
  return w.u < .8 ? 'sink' : null;
}
