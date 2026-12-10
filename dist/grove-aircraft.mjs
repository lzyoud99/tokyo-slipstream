/* v110.89: aircraft at Miami International. Drive to the airport, press E, pick an aircraft; it waits at the start of
 * the longest runway. Arcade flight: W / S throttle, A / D roll (and steer the nose wheel on the ground), Space pulls
 * the nose up, Shift pushes it down; a banked aircraft turns. It lifts off past its rotate speed, stalls (the nose drops)
 * below its stall speed, and a landing harder than 5 m/s, a wing on the ground, or flying into the ground, a building or
 * the water puts it back on the runway. E (on the ground and slow) takes you back to your car.
 * Shapes are drawn by hand to read as each aircraft; sizes are the published ones. No markings, roundels or lettering.
 * The Cessna is a stand-in until the exact model is picked.
 * v110.95: the landing gear is its own geometry (gear), hung from its top so the game can fold it up after take-off;
 * fantasy aircraft (look-alikes for this private game: a bat-winged jet, a grey jet in red and blue, a flying suit, a
 * T-shaped jet) and the 727 in the requested Epstein livery (white with a dark blue cheatline). */
export const AIRCRAFT = {
  fa18: { name: 'F/A-18 Hornet', group: 'Military', L: 17.1, span: 12.3, H: 4.7, type: 'fighter', tails: 2, engines: 2, top: 300, rotate: 70, stall: 55, col: '#8e979f' },
  f16: { name: 'F-16', group: 'Military', L: 15.1, span: 9.96, H: 4.9, type: 'fighter', tails: 1, engines: 1, top: 300, rotate: 70, stall: 55, col: '#9aa3ab', chinIntake: true },
  f15: { name: 'F-15', group: 'Military', L: 19.4, span: 13.0, H: 5.6, type: 'fighter', tails: 2, engines: 2, top: 320, rotate: 72, stall: 56, col: '#8b949c' },
  f22: { name: 'F-22', group: 'Military', L: 18.9, span: 13.6, H: 5.1, type: 'stealth', tails: 2, engines: 2, top: 330, rotate: 72, stall: 55, col: '#7f878e' },
  f35: { name: 'F-35', group: 'Military', L: 15.7, span: 10.7, H: 4.4, type: 'stealth', tails: 2, engines: 1, top: 290, rotate: 70, stall: 56, col: '#6f767c' },
  a10: { name: 'A-10 Warthog', group: 'Military', L: 16.3, span: 17.5, H: 4.5, type: 'a10', tails: 2, engines: 2, top: 190, rotate: 55, stall: 42, col: '#6b736f' },
  b2: { name: 'B-2 Spirit', group: 'Military', L: 21.0, span: 52.4, H: 4.7, type: 'stealth', tails: 0, engines: 2, top: 270, rotate: 75, stall: 58, col: '#3a3d42' },   // v110.107: the Atoll Aces B-2 model (grove-aircraft-ext.mjs)
  b727: { name: 'Boeing 727 (private)', group: 'Civilian', L: 40.6, span: 32.9, H: 10.4, type: 'airliner', tails: 1, engines: 3, top: 250, rotate: 72, stall: 60, col: '#eef0f2', stripe: '#2c4a7a' },
  cessna: { name: 'Cessna 172S Skyhawk', group: 'Civilian', L: 8.3, span: 11.0, H: 2.7, type: 'cessna', tails: 1, engines: 1, top: 65, rotate: 28, stall: 24, col: '#f4f5f2', stripe: '#c3202b' },
  b727e: { name: 'Boeing 727 · Epstein jet', group: 'Civilian', L: 40.6, span: 32.9, H: 10.4, type: 'airliner', tails: 1, engines: 3, top: 250, rotate: 72, stall: 60, col: '#f4f5f6', stripe: '#1b2a4a', stripe2: '#8a9bb0' },
  batwing: { name: 'Batwing', group: 'Fantasy', L: 11.0, span: 16.0, H: 3.0, type: 'batwing', engines: 2, top: 330, rotate: 60, stall: 45, col: '#17191d' },
  starscream: { name: 'Starscream', group: 'Fantasy', L: 19.4, span: 13.0, H: 5.6, type: 'fighter', tails: 2, engines: 2, top: 340, rotate: 72, stall: 55, col: '#a7aeb5', accent: '#c3202b', accent2: '#2b4fa8' },
  ironman: { name: 'Iron Man flight', group: 'Fantasy', L: 1.9, span: .9, H: .6, type: 'suit', engines: 0, top: 200, rotate: 6, stall: 0, col: '#b3121a', accent: '#e8b030' },
  tjet: { name: 'T-Jet', group: 'Fantasy', L: 14, span: 15, H: 4, type: 'tjet', engines: 2, top: 300, rotate: 65, stall: 50, col: '#eef1f4', accent: '#1f4fa8' }
};

import { fly, DATA } from './flight-model.mjs';
import { buildShaped } from './grove-aircraft-models.mjs';   // v110.100: the shaped models
for (const [id, s] of Object.entries(AIRCRAFT)) s.id = id;
for (const [id, s] of Object.entries(AIRCRAFT)) s.model ||= id === 'starscream' ? 'f15' : id === 'b727e' ? 'b727' : id;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/* the aircraft's model, in its own frame (+z forward, y up from the ground under the wheels) */
export function buildAircraft(Geometry, s) {
  const g = new Geometry(), gr = new Geometry(), L = s.L, half = L / 2, airliner = s.type === 'airliner', cessna = s.type === 'cessna';
  if (s.type === 'suit') return flyingSuit(g, gr, s);
  const shaped = buildShaped(Geometry, s); if (shaped) return shaped;
  const R = airliner ? 1.9 : cessna ? .6 : s.type === 'a10' ? .85 : s.type === 'batwing' ? .7 : .75, gearH = airliner ? 2.4 : cessna ? .9 : s.type === 'batwing' ? 1.2 : 1.6, cy = gearH + R;
  const poly = (pts, c) => { const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); g.polygon(pts, c, pts.map(() => n)); g.polygon([...pts].reverse(), c, pts.map(() => n.map(v => -v))); };
  // fuselage: rings from the tail to the nose
  const N = airliner ? 28 : 12, ring = (z, r, ry = r, dy = 0) => Array.from({ length: N }, (_, k) => { const a = k / N * Math.PI * 2; return [Math.cos(a) * r, cy + dy + Math.sin(a) * ry, z]; });
  const prof = airliner ? [[-half, .1, .14, .62], [-half * .93, .3, .36, .55], [-half * .82, .62, .68, .38], [-half * .68, .88, .92, .15], [-half * .5, 1, 1, 0], [half * .55, 1, 1, 0], [half * .75, .96, .98, -.02], [half * .88, .8, .85, -.08], [half * .96, .5, .56, -.14], [half * .995, .22, .26, -.16], [half, .06, .08, -.16]]   // v110.108: a smoother 727 (longer tail taper, round nose)
    : cessna ? [[-half, .15, .3, .2], [-half * .4, .6, .7, .1], [half * .2, 1, 1.2, .15], [half * .7, .85, .9, 0], [half * .95, .45, .5, 0], [half, .2, .2, 0]]
    : [[-half, .55, .5, 0], [-half * .6, .9, .7, 0], [0, 1, .75, .05], [half * .45, .75, .7, .1], [half * .8, .35, .38, 0], [half, .03, .03, -.05]];
  const rings = prof.map(([z, w, h, dy]) => ring(z, R * w, R * h, R * dy));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) { const a = rings[i][k], b = rings[i + 1][k], c = rings[i + 1][(k + 1) % N], d = rings[i][(k + 1) % N], n = norm(cross(sub(b, a), sub(d, a)));
    g.polygon([a, d, c, b], s.col, [n, n, n, n]); }
  { const r = rings[0], n = [0, 0, -1]; g.polygon([...r].reverse(), airliner || cessna ? s.col : '#2a2d31', r.map(() => n)); }   // tail cone / exhausts
  if (s.stripe) for (const sd of [-1, 1]) g.box(sd * R * .99, cy + R * .1, 0, .02, R * .25, L * .8, s.stripe, s.stripe);
  if (s.stripe2) for (const sd of [-1, 1]) g.box(sd * R * .995, cy - R * .12, 0, .02, R * .08, L * .78, s.stripe2, s.stripe2);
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
  } else if (s.type === 'batwing') {
    // one bat-shaped wing: the leading edge sweeps out to the tips, the trailing edge is cut in three scallops a side
    const y = cy - R * .1, t = .16, lead = [[0, half * .55], [1.2, half * .2], [3.6, -.6], [6.4, -1.6], [s.span / 2, -2.6]];
    const trail = [[s.span / 2, -2.6], [6.2, -3.4], [5.4, -2.7], [4.3, -3.8], [3.3, -3.0], [2.2, -4.2], [1.0, -3.6], [0, -half]];
    for (const sd of [-1, 1]) { const pts = [...lead, ...trail].map(([x, z]) => [sd * x, y, z]);
      for (let k = 1; k < pts.length - 1; k++) { poly([[0, y + t / 2, -1.2], pts[k].map((v, j) => j === 1 ? v + t / 2 : v), pts[k + 1].map((v, j) => j === 1 ? v + t / 2 : v)], s.col); poly([[0, y - t / 2, -1.2], pts[k + 1].map((v, j) => j === 1 ? v - t / 2 : v), pts[k].map((v, j) => j === 1 ? v - t / 2 : v)], s.col); } }
    for (const sd of [-1, 1]) { g.beam([sd * 1.3, cy, half * .1], [sd * 1.3, cy, -half * .75], .5, '#24272c', 12); g.beam([sd * 1.3, cy, -half * .75], [sd * 1.3, cy, -half * .82], .38, '#ff6a1a', 12);
      const fx = sd * 1.6, p0 = [fx, cy + .3, -half * .3], p1 = [fx, cy + .3, -half * .75], p2 = [fx * 1.25, cy + 1.6, -half * .85], p3 = [fx * 1.2, cy + 1.6, -half * .55]; poly([p0, p3, p2, p1], s.col); }
  } else if (s.type === 'tjet') {
    // the T: a wide straight bar across the front carrying five canopies, the long stem behind it with the engines
    wing(half * .7, 3.2, 3.2, 0, s.span, cy - R * .05, 0, s.col, .5);
    for (const sd of [-1, 1]) g.box(sd * (s.span / 2 - .6), cy - .3, half * .7 - 1.6, 1.2, .6, 3.4, s.accent, s.accent);
    for (let k = -2; k <= 2; k++) g.box(k * 2.6, cy + .25, half * .7 - 1.3, .9, .55, 1.4, '#2c3e4c', '#3a5a70');
    wing(-half + 2.6, 2.4, 1.2, 1.4, 6.5, cy, 0, s.col, .12); fin(0, -half + 3.0, 2.8, 1.4, 2.0, 2.6, 0, s.accent);
    for (const sd of [-1, 1]) { g.beam([sd * .9, cy, -half * .2], [sd * .9, cy, -half - .2], .5, '#d9dde1', 12); g.beam([sd * .9, cy, -half - .2], [sd * .9, cy, -half - .3], .4, '#ff8a3a', 12); }
  } else {
    const stealth = s.type === 'stealth', root = L * (stealth ? .42 : .45);
    wing(L * .08, root, s.span * .18, root * .7, s.span, cy - R * .1, -.05, s.col, .14);
    wing(-half + 2.8, 2.6, 1.0, 1.6, s.span * .48, cy - R * .05, 0, s.col, .1);
    if (s.tails === 2) for (const sd of [-1, 1]) fin(sd * R * .9, -half + 3.6, 3.0, 1.4, 2.0, s.H - cy - R * .4, sd * (stealth ? .45 : .2), s.col);
    else fin(0, -half + 3.2, 3.4, 1.4, 2.6, s.H - cy - R * .4, 0, s.col);
    for (const sd of s.chinIntake ? [0] : [-1, 1]) { const x = sd * (R + .25), c = s.accent || '#4a5056'; g.box(x, cy - R * (s.chinIntake ? 1.1 : .5), half * .2, s.chinIntake ? 1.0 : .6, .8, 2.4, c, c); }
    if (s.accent2) for (const sd of [-1, 1]) { g.box(sd * s.span * .3, cy - R * .1 + .08, -half * .25, s.span * .2, .02, 1.0, s.accent, s.accent); g.box(sd * (R * .9 + .2), cy + R * .6 + 1.2, -half + 2.6, .1, .8, 1.6, s.accent2, s.accent2); }
    for (let k = 0; k < s.engines; k++) { const x = s.engines === 2 ? (k ? .45 : -.45) : 0; g.beam([x, cy, -half], [x, cy, -half - .4], .45, '#2a2d31', 12); }
  }
  // landing gear: nose and main legs with wheels, in their own geometry measured down from the gear's top (y = gearH)
  const leg = (x, z, r) => { gr.beam([x, .05, z], [x, r - gearH, z], .07, '#9aa0a6', 6); gr.beam([x - .12, r - gearH, z], [x + .12, r - gearH, z], r, '#16181b', 12); };
  leg(0, half * (airliner ? .8 : cessna ? .7 : .6), airliner ? .45 : cessna ? .22 : .3);
  for (const sd of [-1, 1]) leg(sd * (airliner ? 3.6 : cessna ? 1.2 : s.type === 'batwing' ? 1.3 : R * 1.6), airliner ? -1 : cessna ? -.2 : -half * .15, airliner ? .55 : cessna ? .25 : .38);
  return { geometry: g, gear: gr, gearH, cy, fixedGear: cessna };
}
/* the flying suit: a figure lying along the line of flight, arms back at its sides, glowing at the palms and boots */
function flyingSuit(g, gr, s) {
  const y = .5, red = s.col, gold = s.accent, glow = '#ffe9a0';
  g.beam([0, y, .05], [0, y, .55], .19, red, 12); g.beam([0, y + .02, .55], [0, y + .02, .62], .13, gold, 10);   // torso and collar
  g.beam([0, y + .04, .62], [0, y + .06, .86], .12, red, 12); g.box(0, y - .02, .80, .16, .12, .1, gold, gold);   // helmet and faceplate
  g.box(0, y - .17, .40, .08, .06, .02, '#cfefff', '#cfefff');   // the chest lamp, facing down the line of flight
  for (const sd of [-1, 1]) {
    g.beam([sd * .24, y, .50], [sd * .30, y - .02, .10], .07, red, 8); g.beam([sd * .30, y - .02, .10], [sd * .32, y - .04, -.25], .06, gold, 8); g.beam([sd * .32, y - .04, -.25], [sd * .32, y - .04, -.30], .05, glow, 8);
    g.beam([sd * .10, y, .05], [sd * .12, y, -.45], .09, red, 8); g.beam([sd * .12, y, -.45], [sd * .13, y, -.90], .075, gold, 8); g.beam([sd * .13, y, -.90], [sd * .13, y, -.98], .07, glow, 8);
  }
  return { geometry: g, gear: gr, gearH: 0, cy: y, fixedGear: true };
}

/* one arcade flight step. p = { x, y (wheels above the ground), z, heading, pitch, roll, v, throttle, onGround };
 * inp = { gas, reverse, steer, up, down }; groundAt(x, z): the solid height below (ground, roofs; water counts as ground).
 * Returns null, or { crash: reason }. */
/* v110.100: three handling classes. Light aircraft are gentle and stable, airliners slow to pitch and roll and bank only
 * moderately, jets are quick. With the levelling assist (on unless p.assist === false) letting go of pitch brings the nose
 * back toward level and letting go of roll levels the wings; with it off the aircraft holds its attitude (trim) apart from
 * a little natural stability. */
export const FLIGHT = {
  light: { pitch: .55, roll: 1.3, rollMax: 1.0, level: 1.1, hold: .12, rollBack: 1.6, throttle: .5, sink: 3.0 },
  airliner: { pitch: .32, roll: .75, rollMax: .6, level: .8, hold: .1, rollBack: 1.0, throttle: .3, sink: 2.6 },
  jet: { pitch: .95, roll: 2.6, rollMax: 1.4, level: .6, hold: .05, rollBack: 1.4, throttle: .8, sink: 3.6 },
  suit: { pitch: 1.2, roll: 2.8, rollMax: 1.3, level: 1.0, hold: .2, rollBack: 2.2, throttle: 1, sink: 6 } };
export const flightClass = s => s.type === 'cessna' ? 'light' : s.type === 'airliner' ? 'airliner' : s.type === 'suit' ? 'suit' : 'jet';
/* world: either groundAt(x, z) (flat tests) or { ground(x, z): the terrain, top(x, z): how tall whatever stands there is
 * (buildings; 0 for open ground), rough(x, z): rolling resistance (1 on the runway, more on grass) }.
 * Returns null, { crash }, { hit } (taxied into something: stopped) or { landed: { sink, speed, roll } } on touchdown. */
export function planeStep(p, s, inp, dt, world) {
  const W = typeof world === 'function' ? { ground: world, top: () => 0, rough: () => 1 } : world;
  const d = DATA[s.id]; if (d) return fly(p, s, d, inp, dt, W);   // v110.101: the rigid-body model (flight-model.mjs); only the flying suit keeps this arcade step
  const C = FLIGHT[flightClass(s)], assist = p.assist !== false;
  const g = 9.81, T = 4 + s.top * .03, k = T / (s.top * s.top);   // full thrust about 1.3 g for a fighter, 0.6 g for the Cessna
  p.throttle = Math.max(0, Math.min(1, p.throttle + ((inp.gas || 0) - (inp.reverse || 0)) * dt * C.throttle));
  const ground = W.ground(p.x, p.z);
  if (p.onGround) {
    const brake = (inp.reverse || 0) * (p.throttle < .05 ? 6 : 0), rough = W.rough(p.x, p.z);
    p.v += (p.throttle * T - k * p.v * p.v - .4 * rough - brake * Math.sign(p.v)) * dt; if (p.v < 0) p.v = 0;
    p.heading += -(inp.steer || 0) * .5 * Math.min(1, p.v / 8) / (1 + p.v / 25) * dt;
    p.roll = 0; const want = p.v > s.rotate ? (inp.up ? .18 : 0) : 0; p.pitch += (want - p.pitch) * Math.min(1, dt * 2);
    // taxiing: the nose and the wing tips stop at buildings, walls and parked aircraft taller than they clear
    const f = [Math.sin(p.heading), Math.cos(p.heading)], r = [Math.cos(p.heading), -Math.sin(p.heading)], ahead = p.v * dt + .3;
    const probes = [[0, s.L / 2 + ahead, .4], [s.span / 2, ahead, s.H * .3], [-s.span / 2, ahead, s.H * .3]];
    if (probes.some(([a, b, clear]) => W.top(p.x + r[0] * a + f[0] * b, p.z + r[1] * a + f[1] * b) > clear)) { const hit = p.v; p.v = 0; p.y = ground; return { hit: hit > 12 ? 'crash' : 'bump', speed: hit }; }
    if (p.v > s.rotate && inp.up) { p.onGround = false; }
    p.y = ground;
  } else {
    // roll from A / D (the stick), pitch from Space / Shift; a bank turns the aircraft; below the stall speed the nose drops
    const steer = inp.steer || 0, pin = (inp.up ? 1 : 0) - (inp.down ? 1 : 0) + (inp.pitch || 0);
    p.roll += (-steer * C.roll - (steer ? 0 : p.roll * (assist ? C.rollBack : .3))) * dt; p.roll = Math.max(-C.rollMax, Math.min(C.rollMax, p.roll));
    const stall = s.stall > 0 && p.v < s.stall;
    const settle = pin ? 0 : -p.pitch * (assist ? C.level : C.hold);
    p.pitch += (Math.max(-1, Math.min(1, pin)) * C.pitch * Math.cos(p.roll) + settle - (stall ? .6 : 0)) * dt; p.pitch = Math.max(-1.2, Math.min(1.1, p.pitch));
    p.heading += g * Math.tan(p.roll) / Math.max(20, Math.min(p.v, 55)) * dt;   // arcade: turns stay quick at high speed
    p.v += (p.throttle * T - k * p.v * p.v - g * Math.sin(p.pitch)) * dt; p.v = Math.max(0, p.v);
    const climb = p.v * Math.sin(p.pitch) - (stall ? (s.stall - p.v) * .5 : 0);
    p.y += climb * dt; p.sink = -climb;
    const top = W.top(p.x, p.z);
    if (p.y <= ground + top) {
      // roofs, walls and trees are not somewhere to land: anything standing over 1 m is a crash
      if (top > 1) return { crash: 'a building' };
      if (climb < -C.sink * 1.8 || Math.abs(p.roll) > .35 || p.pitch < -.2) return { crash: climb < -C.sink * 1.8 ? 'a hard landing' : 'a wing on the ground' };
      const landed = { sink: -climb, speed: p.v, roll: p.roll };
      p.y = ground; p.onGround = true; p.pitch = 0; p.roll = 0;
      const f = [Math.sin(p.heading), Math.cos(p.heading)]; p.x += f[0] * p.v * dt; p.z += f[1] * p.v * dt;
      return { landed };
    }
  }
  const f = [Math.sin(p.heading) * Math.cos(p.pitch), Math.cos(p.heading) * Math.cos(p.pitch)];
  p.x += f[0] * p.v * dt; p.z += f[1] * p.v * dt;
  if (!p.onGround && p.y < W.ground(p.x, p.z) + W.top(p.x, p.z) - .3) return { crash: W.top(p.x, p.z) > 1 ? 'a building' : 'the ground' };
  return null;
}
