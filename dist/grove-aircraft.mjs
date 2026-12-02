/* v110.89: aircraft at Miami International. Drive to the airport, press E, pick an aircraft; it waits at the start of
 * the longest runway. Arcade flight: W / S throttle, A / D roll (and steer the nose wheel on the ground), Space pulls
 * the nose up, Shift pushes it down; a banked aircraft turns. It lifts off past its rotate speed, stalls (the nose drops)
 * below its stall speed, and a landing harder than 5 m/s, a wing on the ground, or flying into the ground, a building or
 * the water puts it back on the runway. E (on the ground and slow) takes you back to your car.
 * Shapes are drawn by hand to read as each aircraft; sizes are the published ones. No markings, roundels or lettering.
 * The Cessna is a stand-in until the exact model is picked. */
export const AIRCRAFT = {
  fa18: { name: 'F/A-18 Hornet', group: 'Military', L: 17.1, span: 12.3, H: 4.7, type: 'fighter', tails: 2, engines: 2, top: 300, rotate: 70, stall: 55, col: '#8e979f' },
  f16: { name: 'F-16', group: 'Military', L: 15.1, span: 9.96, H: 4.9, type: 'fighter', tails: 1, engines: 1, top: 300, rotate: 70, stall: 55, col: '#9aa3ab', chinIntake: true },
  f15: { name: 'F-15', group: 'Military', L: 19.4, span: 13.0, H: 5.6, type: 'fighter', tails: 2, engines: 2, top: 320, rotate: 72, stall: 56, col: '#8b949c' },
  f22: { name: 'F-22', group: 'Military', L: 18.9, span: 13.6, H: 5.1, type: 'stealth', tails: 2, engines: 2, top: 330, rotate: 72, stall: 55, col: '#7f878e' },
  f35: { name: 'F-35', group: 'Military', L: 15.7, span: 10.7, H: 4.4, type: 'stealth', tails: 2, engines: 1, top: 290, rotate: 70, stall: 56, col: '#6f767c' },
  a10: { name: 'A-10 Warthog', group: 'Military', L: 16.3, span: 17.5, H: 4.5, type: 'a10', tails: 2, engines: 2, top: 190, rotate: 55, stall: 42, col: '#6b736f' },
  b727: { name: 'Boeing 727 (private)', group: 'Civilian', L: 40.6, span: 32.9, H: 10.4, type: 'airliner', tails: 1, engines: 3, top: 250, rotate: 72, stall: 60, col: '#eef0f2', stripe: '#2c4a7a' },
  cessna: { name: 'Cessna (model to be picked)', group: 'Civilian', L: 8.3, span: 11.0, H: 2.7, type: 'cessna', tails: 1, engines: 1, top: 65, rotate: 28, stall: 24, col: '#f4f5f2', stripe: '#c3202b' }
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/* the aircraft's model, in its own frame (+z forward, y up from the ground under the wheels) */
export function buildAircraft(Geometry, s) {
  const g = new Geometry(), L = s.L, half = L / 2, airliner = s.type === 'airliner', cessna = s.type === 'cessna';
  const R = airliner ? 1.9 : cessna ? .6 : s.type === 'a10' ? .85 : .75, gearH = airliner ? 2.4 : cessna ? .9 : 1.6, cy = gearH + R;
  const poly = (pts, c) => { const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); g.polygon(pts, c, pts.map(() => n)); g.polygon([...pts].reverse(), c, pts.map(() => n.map(v => -v))); };
  // fuselage: rings from the tail to the nose
  const N = 12, ring = (z, r, ry = r, dy = 0) => Array.from({ length: N }, (_, k) => { const a = k / N * Math.PI * 2; return [Math.cos(a) * r, cy + dy + Math.sin(a) * ry, z]; });
  const prof = airliner ? [[-half, .45, .7, .5], [-half * .7, .95, .95, .1], [-half * .3, 1, 1, 0], [half * .6, 1, 1, 0], [half * .85, .8, .85, -.05], [half * .96, .4, .45, -.1], [half, .05, .05, -.1]]
    : cessna ? [[-half, .15, .3, .2], [-half * .4, .6, .7, .1], [half * .2, 1, 1.2, .15], [half * .7, .85, .9, 0], [half * .95, .45, .5, 0], [half, .2, .2, 0]]
    : [[-half, .55, .5, 0], [-half * .6, .9, .7, 0], [0, 1, .75, .05], [half * .45, .75, .7, .1], [half * .8, .35, .38, 0], [half, .03, .03, -.05]];
  const rings = prof.map(([z, w, h, dy]) => ring(z, R * w, R * h, R * dy));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) { const a = rings[i][k], b = rings[i + 1][k], c = rings[i + 1][(k + 1) % N], d = rings[i][(k + 1) % N], n = norm(cross(sub(b, a), sub(d, a)));
    g.polygon([a, d, c, b], s.col, [n, n, n, n]); }
  { const r = rings[0], n = [0, 0, -1]; g.polygon([...r].reverse(), airliner || cessna ? s.col : '#2a2d31', r.map(() => n)); }   // tail cone / exhausts
  if (s.stripe) for (const sd of [-1, 1]) g.box(sd * R * .99, cy + R * .1, 0, .02, R * .25, L * .8, s.stripe, s.stripe);
  // canopy or cockpit windows
  if (airliner) { for (let k = 0; k < 18; k++) for (const sd of [-1, 1]) g.box(sd * R * .99, cy + R * .3, -half * .6 + k * 1.6, .02, .3, .25, '#1a2330', '#1a2330'); g.box(0, cy + R * .45, half * .9, R * .9, .3, .5, '#1a2330', '#1a2330'); }
  else if (cessna) { g.box(0, cy + R * .2, half * .25, R * 1.7, R * .9, 1.6, '#3a5568', '#3a5568'); }
  else { const z0 = half * .35; for (let k = 0; k < 6; k++) { const t = k / 5, z = z0 - 2.6 * t, r = .42 * Math.sin(Math.PI * Math.min(1, t * 1.1 + .1)); if (r > .05) g.box(0, cy + R * .7, z, r * 1.3, r * .9, .5, '#2c3e4c', '#3a5a70'); } }
  // wings: one slab a side (root chord at the fuselage, tip chord at the tip), with sweep and dihedral
  const wing = (zRoot, chord, tipChord, sweep, span, y, dihedral, col, t = .12) => { for (const sd of [-1, 1]) {
    const r0 = [sd * R * .8, y, zRoot], r1 = [sd * R * .8, y, zRoot - chord], tip = sd * span / 2, t0 = [tip, y + dihedral, zRoot - sweep], t1 = [tip, y + dihedral, zRoot - sweep - tipChord];
    poly([r0, t0, t1, r1].map(p => [p[0], p[1] + t / 2, p[2]]), col); poly([r0, r1, t1, t0].map(p => [p[0], p[1] - t / 2, p[2]]), col);
    poly([[r0[0], r0[1] - t / 2, r0[2]], [t0[0], t0[1] - t / 2, t0[2]], [t0[0], t0[1] + t / 2, t0[2]], [r0[0], r0[1] + t / 2, r0[2]]], col); } };
  const fin = (x, zRoot, chord, tipChord, sweep, h, cant, col) => { const y0 = cy + R * .6, p0 = [x, y0, zRoot], p1 = [x, y0, zRoot - chord], p2 = [x + cant * h, y0 + h, zRoot - sweep - tipChord], p3 = [x + cant * h, y0 + h, zRoot - sweep]; poly([p0, p3, p2, p1], col); };
  if (airliner) {
    wing(L * .05, 7.5, 2.2, 7, s.span, cy - R * .6, .9, s.col, .3);
    fin(0, -half + 6, 5.5, 3, 4.5, 6.0, 0, s.col); wing(-half + 2.4 + 0, 3, 1.3, 2.2, 10.9, cy + R * .6 + 6, 0, s.col, .15);   // T-tail
    for (const sd of [-1, 0, 1]) { const x = sd * (R + .6), y = sd ? cy + R * .3 : cy + R * 1.2; g.beam([x, y, -half + 9], [x, y, -half + 4.5], .65, '#d9dcdf', 12); }
  } else if (cessna) {
    wing(half * .35, 1.6, 1.1, .1, s.span, cy + R * 1.2, .15, s.col, .12);   // high wing on struts
    for (const sd of [-1, 1]) g.beam([sd * R * .8, cy - R * .3, half * .2], [sd * 2.6, cy + R * 1.1, half * .1], .03, '#c9ced2', 6);
    fin(0, -half + 1.4, 1.4, .8, .9, 1.4, 0, s.col); wing(-half + 1.2, 1.0, .7, .2, 3.4, cy + R * .2, 0, s.col, .08);
    g.beam([0, cy, half + .02], [0, cy, half + .25], .12, '#2a2d31', 8); for (const sd of [-1, 1]) g.box(0, cy - .05, half + .27, .08, .1, .02, '#2a2d31'), g.box(sd * .45, cy - .02, half + .28, .9, .1, .02, '#3a3f45');   // spinner and propeller
  } else if (s.type === 'a10') {
    wing(L * .1, 3.0, 1.6, .4, s.span, cy - R * .4, .3, s.col, .25);
    wing(-half + 2.6, 1.8, 1.4, .3, 5.5, cy + R * .2, 0, s.col, .12);
    for (const sd of [-1, 1]) { fin(sd * 2.75, -half + 2.8, 1.8, 1.3, .3, 2.2, 0, s.col); g.beam([sd * 1.3, cy + R * 1.0, -half * .2], [sd * 1.3, cy + R * 1.0, -half * .55], .62, '#5b625f', 12); }
    g.beam([0, cy - R * .3, half], [0, cy - R * .3, half + 1.2], .08, '#2a2d31', 8);   // the gun
  } else {
    const stealth = s.type === 'stealth', root = L * (stealth ? .42 : .45);
    wing(L * .08, root, s.span * .18, root * .7, s.span, cy - R * .1, -.05, s.col, .14);
    wing(-half + 2.8, 2.6, 1.0, 1.6, s.span * .48, cy - R * .05, 0, s.col, .1);
    if (s.tails === 2) for (const sd of [-1, 1]) fin(sd * R * .9, -half + 3.6, 3.0, 1.4, 2.0, s.H - cy - R * .4, sd * (stealth ? .45 : .2), s.col);
    else fin(0, -half + 3.2, 3.4, 1.4, 2.6, s.H - cy - R * .4, 0, s.col);
    for (const sd of s.chinIntake ? [0] : [-1, 1]) { const x = sd * (R + .25); g.box(x, cy - R * (s.chinIntake ? 1.1 : .5), half * .2, s.chinIntake ? 1.0 : .6, .8, 2.4, '#4a5056', '#4a5056'); }
    for (let k = 0; k < s.engines; k++) { const x = s.engines === 2 ? (k ? .45 : -.45) : 0; g.beam([x, cy, -half], [x, cy, -half - .4], .45, '#2a2d31', 12); }
  }
  // landing gear: nose and main legs with wheels
  const leg = (x, z, r) => { g.beam([x, gearH + .05, z], [x, r, z], .07, '#9aa0a6', 6); g.beam([x - .12, r, z], [x + .12, r, z], r, '#16181b', 12); };
  leg(0, half * (airliner ? .8 : cessna ? .7 : .6), airliner ? .45 : cessna ? .22 : .3);
  for (const sd of [-1, 1]) leg(sd * (airliner ? 3.6 : cessna ? 1.2 : R * 1.6), airliner ? -1 : cessna ? -.2 : -half * .15, airliner ? .55 : cessna ? .25 : .38);
  return { geometry: g, gearH, cy };
}

/* one arcade flight step. p = { x, y (wheels above the ground), z, heading, pitch, roll, v, throttle, onGround };
 * inp = { gas, reverse, steer, up, down }; groundAt(x, z): the solid height below (ground, roofs; water counts as ground).
 * Returns null, or { crash: reason }. */
export function planeStep(p, s, inp, dt, groundAt) {
  const g = 9.81, T = 4 + s.top * .03, k = T / (s.top * s.top);   // full thrust about 1.3 g for a fighter, 0.6 g for the Cessna
  p.throttle = Math.max(0, Math.min(1, p.throttle + ((inp.gas || 0) - (inp.reverse || 0)) * dt * .6));
  const ground = groundAt(p.x, p.z, !p.onGround);
  if (p.onGround) {
    const brake = (inp.reverse || 0) * (p.throttle < .05 ? 6 : 0);
    p.v += (p.throttle * T - k * p.v * p.v - .4 - brake * Math.sign(p.v)) * dt; if (p.v < 0) p.v = 0;
    p.heading += -(inp.steer || 0) * .5 * Math.min(1, p.v / 8) / (1 + p.v / 25) * dt;
    p.roll = 0; const want = p.v > s.rotate ? (inp.up ? .18 : 0) : 0; p.pitch += (want - p.pitch) * Math.min(1, dt * 2);
    if (p.v > s.rotate && inp.up) { p.onGround = false; }
    p.y = ground;
  } else {
    // roll from A / D, pitch from Space / Shift; a bank turns the aircraft; below the stall speed the nose drops
    p.roll += (-(inp.steer || 0) * 1.6 - p.roll * (inp.steer ? 0 : 1.2)) * dt; p.roll = Math.max(-1.3, Math.min(1.3, p.roll));
    const stall = p.v < s.stall;
    p.pitch += (((inp.up ? 1 : 0) - (inp.down ? 1 : 0)) * .7 * Math.cos(p.roll) - (stall ? .6 : 0)) * dt; p.pitch = Math.max(-1.2, Math.min(1.1, p.pitch));
    p.heading += g * Math.tan(p.roll) / Math.max(20, Math.min(p.v, 55)) * dt;   // arcade: turns stay quick at high speed
    p.v += (p.throttle * T - k * p.v * p.v - g * Math.sin(p.pitch)) * dt; p.v = Math.max(0, p.v);
    const climb = p.v * Math.sin(p.pitch) - (stall ? (s.stall - p.v) * .5 : 0);
    p.y += climb * dt;
    if (p.y <= ground) {
      if (climb < -5 || Math.abs(p.roll) > .35 || p.pitch < -.2) return { crash: climb < -5 ? 'a hard landing' : 'a wing on the ground' };
      p.y = ground; p.onGround = true; p.pitch = 0; p.roll = 0;
    }
  }
  const f = [Math.sin(p.heading) * Math.cos(p.pitch), Math.cos(p.heading) * Math.cos(p.pitch)];
  p.x += f[0] * p.v * dt; p.z += f[1] * p.v * dt;
  if (!p.onGround && p.y < groundAt(p.x, p.z, true) - .3) return { crash: 'the ground' };
  return null;
}
