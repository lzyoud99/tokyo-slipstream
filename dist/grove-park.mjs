/* v110.97: the park, a place of its own (like the F1 circuits), opened from the Modes menu.
 *  - Rollercoaster: a station, a chain lift to 31 m, the drop, a vertical loop, a banked turn and camelback hills back to
 *    the station. You ride it (first person, or C for a view from behind the train); one lap, then you are back in your car.
 *  - Minecart: a mine track on timber trestles, through timbered tunnels past the spoil heaps, with chain pulls on the climbs.
 *  - Dinosaur run: a dirt loop through a jungle. A T. rex starts behind you and runs you down; stay ahead for 75 seconds.
 * Pure track and chase maths (makeRail, rideStep, dinoStep) are used by the Node test; buildPark draws it all.
 * Units: metres, y up. Original designs for this game. */
export const DINO_TIME = 75;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* control points: closed loops. The coaster sits round (0, 0); the mine round (320, 0); the jungle loop round (-520, 0). */
export const COASTER = { name: 'Rollercoaster', station: [0, 60], lift: [55, 125], brake: 40, pts: [
  [0, 3, -30], [0, 3, 0], [0, 3, 18], [0, 8, 34], [0, 20, 52], [0, 31, 70], [0, 31.5, 78], [0, 27, 86], [0, 12, 98], [0, 4.5, 110],
  [1, 4, 122], [2.5, 9, 132], [4, 19, 131], [5, 23.5, 122], [6, 19, 113], [7.5, 9, 112], [9, 4.5, 122], [10, 4, 136],
  [18, 6, 152], [34, 9, 160], [50, 11, 152], [58, 10, 134], [55, 13, 112], [50, 17, 92], [46, 10, 74], [42, 5, 56], [40, 11, 38],
  [38, 7, 18], [34, 4, -4], [28, 4, -24], [18, 3.5, -40], [8, 3, -42]], seat: 1.05 };
export const MINE = { name: 'Minecart', station: [0, 30], lift: [30, 80], lift2: [230, 270], brake: 30, pts: [
  [320, 2, -40], [320, 2, -10], [320, 3, 20], [322, 9, 45], [326, 14, 70], [334, 13, 90], [348, 9, 104], [368, 6, 108], [386, 4, 98],
  [394, 3, 78], [390, 2.5, 56], [376, 2.5, 40], [364, 3, 30], [366, 5, 12], [378, 7, -4], [384, 8, -26], [376, 6, -48], [360, 4, -60],
  [342, 2, -60], [330, 2, -54]], seat: .9, tunnels: [[110, 170], [180, 240]] };

/* a closed Catmull-Rom rail sampled every step metres, with a parallel-transported up vector (so it rides through the loop) */
export function makeRail(pts, step = .5) {
  const n = pts.length, P = i => pts[((i % n) + n) % n], cr = (a, b, c, d, t) => a.map((_, k) => .5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t));
  const dense = []; for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) dense.push(cr(P(i - 1), P(i), P(i + 1), P(i + 2), k / 40));
  const p = [dense[0]]; let acc = 0;
  for (let i = 1; i <= dense.length; i++) { const a = dense[i - 1], b = dense[i % dense.length], d = Math.hypot(...sub(b, a)); acc += d; while (acc >= step) { acc -= step; const t = 1 - acc / d; p.push(add(a, mul(sub(b, a), t))); } }
  if (Math.hypot(...sub(p[p.length - 1], p[0])) < step * .5) p.pop();
  const m = p.length, T = p.map((q, i) => norm(sub(p[(i + 1) % m], p[(i - 1 + m) % m]))), U = [];
  let u = [0, 1, 0]; for (let i = 0; i < m; i++) { u = norm(sub(u, mul(T[i], dot(u, T[i])))); U.push(u); }
  // bank into the turns a little where the rail is near level: lean the up vector toward the inside of the curve
  for (let i = 0; i < m; i++) { if (Math.abs(T[i][1]) > .5 || U[i][1] < .8) continue; const c = sub(T[(i + 4) % m], T[(i - 4 + m) % m]), side = norm(cross(U[i], T[i])), k = Math.max(-.5, Math.min(.5, dot(c, side) * 3));
    U[i] = norm(add(U[i], mul(side, -k))); }
  const L = m * step;
  return { p, T, U, L, step, at(s) { const f = ((s % L) + L) % L / step, i = Math.floor(f) % m, j = (i + 1) % m, t = f - Math.floor(f), lerp = (a, b) => norm(add(mul(a, 1 - t), mul(b, t)));
    return { p: add(mul(p[i], 1 - t), mul(p[j], t)), T: lerp(T[i], T[j]), U: lerp(U[i], U[j]), i }; } };
}
/* one ride step: gravity along the rail, rolling and air drag, chain lifts that hold a set speed, station brakes.
 * r = { s, v, gone }. Returns 'done' once the train is back at the station after a lap. */
export function rideStep(r, rail, spec, dt) {
  const q = rail.at(r.s), g = 9.81, inLift = (a) => a && r.s >= a[0] && r.s <= a[1];
  r.v += (-g * q.T[1] - .012 * g - .0012 * r.v * r.v) * dt;
  if (inLift(spec.lift) || inLift(spec.lift2)) r.v = Math.max(r.v, 4.5);
  if (r.s < spec.station[1] && !r.gone) r.v = Math.max(r.v, 2.5);              // pushed out of the station
  if (r.v < .8) r.v = .8;                                                       // never rolls back (anti-rollback dogs)
  r.s += r.v * dt;
  if (r.s > spec.station[1] + 20) r.gone = true;
  if (r.gone && r.s >= rail.L - spec.brake) r.v = Math.max(1.5, r.v - 8 * dt);  // the brake run into the station
  if (r.gone && r.s >= rail.L + spec.station[0] + 6) { r.s = rail.L + spec.station[0] + 6; return 'done'; }
  return null;
}
/* the jungle loop: a rounded dirt road */
export const JUNGLE = { c: [-520, 0], R: [150, 95], hw: 7 };
export const jungleAt = a => [JUNGLE.c[0] + Math.cos(a) * JUNGLE.R[0] * (1 + .12 * Math.sin(3 * a)), JUNGLE.c[1] + Math.sin(a) * JUNGLE.R[1] * (1 + .15 * Math.cos(2 * a))];
/* the chase: the T. rex runs straight at you, quicker over time (from 9 to 24 m/s, 86 km/h), turning at most 1.6 rad/s.
 * d = { x, z, heading, v, t }. Returns 'caught', 'escaped' or null */
export function dinoStep(d, player, dt) {
  d.t += dt; if (d.t >= DINO_TIME) return 'escaped';
  const want = Math.atan2(player.x - d.x, player.z - d.z); let dh = want - d.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  d.heading += Math.max(-1.6 * dt, Math.min(1.6 * dt, dh));
  d.v = Math.min(24, 9 + d.t * .35); d.x += Math.sin(d.heading) * d.v * dt; d.z += Math.cos(d.heading) * d.v * dt;
  return Math.hypot(player.x - d.x, player.z - d.z) < 4 ? 'caught' : null;
}
export function parkSurface(SURFACE, S) {
  const road = SURFACE[S.ROAD], grass = SURFACE[S.GRASS], dirt = SURFACE[S.DIRT] || grass, pave = SURFACE[S.PAVE], solid = { ...SURFACE[S.BARRIER], name: 'barrier' };
  const ring = Array.from({ length: 240 }, (_, k) => jungleAt(k / 240 * Math.PI * 2));
  return (x, z) => {
    if (x > -120) return Math.abs(x - 160) < 260 && Math.abs(z) < 260 ? (Math.abs(x - 160) < 40 && Math.abs(z + 110) < 40 ? road : pave) : solid;   // the plaza round both rides
    if (Math.hypot(x - JUNGLE.c[0], z - JUNGLE.c[1]) > 240) return solid;
    let best = Infinity; for (const q of ring) best = Math.min(best, (q[0] - x) ** 2 + (q[1] - z) ** 2);
    return Math.sqrt(best) < JUNGLE.hw ? dirt : grass;
  };
}
export const PARK_SPAWN = { plaza: { x: 160, z: -110, heading: 0 }, coaster: { x: -8, z: 20, heading: 0 }, mine: { x: 308, z: 0, heading: 0 }, jungle: (() => { const a = jungleAt(0), b = jungleAt(.02); return { x: a[0], z: a[1], heading: Math.atan2(b[0] - a[0], b[1] - a[1]) }; })() };

/* ------------------------------------------------------------------ drawing */
export function buildPark(app, { pc, Geometry, attach, material }) {
  const device = app.graphicsDevice, root = new pc.Entity('Park'); app.root.addChild(root); root.enabled = false;
  const up = [0, 1, 0], mesh = (g, gloss = .2, name = 'Park') => attach(app, name, [[g.mesh(device), material(gloss)]], root);
  // ground: plaza and the jungle clearing
  { const g = new Geometry(); g.polygon([[-120, 0, -260], [-120, 0, 260], [420, 0, 260], [420, 0, -260]], '#8f9396', [up, up, up, up]); g.polygon([[-780, 0, -250], [-780, 0, 250], [-120, 0, 250], [-120, 0, -250]], '#4e7a3c', [up, up, up, up]);
    g.polygon([[120, .01, -150], [120, .01, -70], [200, .01, -70], [200, .01, -150]], '#3a3d40', [up, up, up, up]);
    mesh(g, .05, 'Park ground').render.receiveShadows = true; }
  // the jungle road, trees and a fence of tall ferns round the clearing
  { const g = new Geometry(), n = 240;
    for (let k = 0; k < n; k++) { const a = jungleAt(k / n * Math.PI * 2), b = jungleAt((k + 1) / n * Math.PI * 2), h = Math.atan2(b[0] - a[0], b[1] - a[1]), l = [-Math.cos(h) * JUNGLE.hw, Math.sin(h) * JUNGLE.hw];
      g.polygon([[a[0] + l[0], .02, a[1] + l[1]], [b[0] + l[0], .02, b[1] + l[1]], [b[0] - l[0], .02, b[1] - l[1]], [a[0] - l[0], .02, a[1] - l[1]]], '#8a6a46', [up, up, up, up]); }
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const clear = (x, z) => { for (let k = 0; k < 120; k++) { const q = jungleAt(k / 120 * Math.PI * 2); if (Math.hypot(q[0] - x, q[1] - z) < JUNGLE.hw + 6) return false; } return true; };
    for (let i = 0; i < 420; i++) { const a = rnd() * Math.PI * 2, r = rnd() * 235, x = JUNGLE.c[0] + Math.cos(a) * r, z = JUNGLE.c[1] + Math.sin(a) * r; if (!clear(x, z)) continue;
      const h = 6 + rnd() * 10; g.beam([x, 0, z], [x, h, z], .35, '#5a4430', 6); g.beam([x, h - 2, z], [x, h + 3.5, z], 3 + rnd() * 2.5, rnd() > .5 ? '#2f6a2c' : '#3d7d34', 7); }
    mesh(g, .05, 'Jungle'); }
  // a rail as a mesh: two running rails, ties, a spine, and supports down to the ground where the rail is upright
  const drawRail = (rail, o) => { const g = new Geometry(), m = rail.p.length;
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, si = norm(cross(rail.T[i], rail.U[i])), sj = norm(cross(rail.T[j], rail.U[j]));
      for (const sd of [-1, 1]) g.beam(add(rail.p[i], mul(si, sd * o.gauge / 2)), add(rail.p[j], mul(sj, sd * o.gauge / 2)), o.rail, o.railCol, 5);
      if (o.spine) g.beam(add(rail.p[i], mul(rail.U[i], -.45)), add(rail.p[j], mul(rail.U[j], -.45)), .22, o.spineCol, 6);
      if (i % o.tieEvery === 0) g.beam(add(add(rail.p[i], mul(si, -o.gauge / 2 - .15)), mul(rail.U[i], -.08)), add(add(rail.p[i], mul(si, o.gauge / 2 + .15)), mul(rail.U[i], -.08)), o.tie, o.tieCol, 4);
      if (i % o.postEvery === 0 && rail.U[i][1] > .5 && rail.p[i][1] > 1.5) { const base = add(rail.p[i], mul(rail.U[i], -.5)); g.beam(base, [base[0], 0, base[2]], o.post, o.postCol, 6); } }
    return mesh(g, .3, o.name); };
  const coaster = makeRail(COASTER.pts), mine = makeRail(MINE.pts);
  drawRail(coaster, { name: 'Coaster track', gauge: 1.1, rail: .08, railCol: '#d23a3a', spine: true, spineCol: '#c43030', tieEvery: 3, tie: .07, tieCol: '#9aa3aa', postEvery: 12, post: .35, postCol: '#e6e2d6' });
  drawRail(mine, { name: 'Mine track', gauge: .9, rail: .05, railCol: '#5b5f63', spine: false, tieEvery: 2, tie: .1, tieCol: '#6b4a2c', postEvery: 8, post: .3, postCol: '#7a5634' });
  // the coaster station and the mine's timbered tunnels, its quarry pit and spoil heaps
  { const g = new Geometry(), st = COASTER.station;
    for (const s of [st[0] + 4, (st[0] + st[1]) / 2, st[1] - 4]) { const q = coaster.at(s).p; for (const sd of [-1, 1]) g.beam([q[0] + sd * 3, 0, q[2]], [q[0] + sd * 3, 7, q[2]], .25, '#e6e2d6', 6); }
    const a = coaster.at(st[0]).p, b = coaster.at(st[1]).p; g.box((a[0] + b[0]) / 2, 7, (a[2] + b[2]) / 2, 8, .4, Math.abs(b[2] - a[2]) + 4, '#2b4fa8'); g.box((a[0] + b[0]) / 2 - 2.6, 0, (a[2] + b[2]) / 2, 2.4, 2.1, Math.abs(b[2] - a[2]), '#bfb8a8');
    for (const [s0, s1] of MINE.tunnels) for (let s = s0; s < s1; s += 3) { const q = mine.at(s), si = norm(cross(q.T, [0, 1, 0])), p = q.p;
      for (const sd of [-1, 1]) g.beam(add(p, mul(si, sd * 1.6)), add(add(p, mul(si, sd * 1.6)), [0, 3.2, 0]), .14, '#6b4a2c', 4);
      g.beam(add(add(p, mul(si, -1.7)), [0, 3.2, 0]), add(add(p, mul(si, 1.7)), [0, 3.2, 0]), .16, '#6b4a2c', 4);
      const n = mine.at(s + 3).p; for (const sd of [-1, 1]) g.polygon([add(p, mul(si, sd * 1.75)), add(n, mul(si, sd * 1.75)), add(add(n, mul(si, sd * 1.75)), [0, 3.4, 0]), add(add(p, mul(si, sd * 1.75)), [0, 3.4, 0])], '#4a3b2e', [mul(si, -sd), mul(si, -sd), mul(si, -sd), mul(si, -sd)]);
      g.polygon([add(add(p, mul(si, -1.75)), [0, 3.4, 0]), add(add(p, mul(si, 1.75)), [0, 3.4, 0]), add(add(n, mul(si, 1.75)), [0, 3.4, 0]), add(add(n, mul(si, -1.75)), [0, 3.4, 0])], '#3d3127', [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]]); }
    for (const [x, z, r, h] of [[372, 70, 26, 8], [300, 80, 18, 6], [410, -20, 22, 9]]) g.beam([x, 0, z], [x, h, z], r, '#8a7a66', 8);
    mesh(g, .15, 'Park buildings'); }
  // trains: three coaster cars, two mine carts
  const car = (col, w, l, h, seatCol) => { const g = new Geometry(); g.box(0, .2, 0, w, h, l, col); g.box(0, .2 + h, -.25, w * .9, .5, .3, seatCol); for (const sd of [-1, 1]) for (const z of [-l / 2 + .3, l / 2 - .3]) g.beam([sd * w / 2, .2, z], [sd * (w / 2 + .1), .2, z], .14, '#1b1e22', 8); return g.mesh(device); };
  const train = (n, gm, name) => Array.from({ length: n }, (_, i) => { const e = attach(app, name + ' ' + i, [[gm, material(.4)]], root); return e; });
  const coasterCars = train(3, car('#e8b020', 1.5, 2.4, .55, '#c3202b'), 'Coaster car'), mineCars = train(2, car('#6b5236', 1.2, 1.8, .7, '#4a3b2e'), 'Mine cart');
  // the T. rex: body and tail, a head with jaws, little arms; the legs are their own entities so they can stride
  const dino = new pc.Entity('T. rex'); root.addChild(dino); dino.enabled = false;
  { const g = new Geometry(), skin = '#5d6b3c', belly = '#8a8f5a';
    g.beam([0, 3.6, -1.2], [0, 4.0, 1.6], 1.15, skin, 10); g.beam([0, 3.5, -1.2], [0, 2.9, -6.5], .8, skin, 8); g.beam([0, 2.9, -6.5], [0, 2.6, -9.5], .3, skin, 6);
    g.beam([0, 4.0, 1.6], [0, 4.8, 2.9], .6, skin, 8); g.beam([0, 5.0, 2.8], [0, 5.0, 4.6], .55, skin, 8); g.beam([0, 4.45, 3.0], [0, 4.4, 4.4], .4, belly, 8);
    for (const sd of [-1, 1]) { g.box(sd * .32, 5.1, 3.9, .1, .12, .12, '#e8c23a'); g.beam([sd * .5, 3.6, 1.4], [sd * .6, 3.2, 2.0], .1, skin, 5); for (let k = 0; k < 6; k++) g.box(sd * .38, 4.62, 3.3 + k * .2, .05, .12, .05, '#f2efe4'); }
    attach(app, 'T. rex body', [[g.mesh(device), material(.25)]], dino); }
  const legs = [-1, 1].map(sd => { const hip = new pc.Entity('T. rex leg'); dino.addChild(hip); hip.setLocalPosition(sd * .75, 3.4, -.4);
    const g = new Geometry(), skin = '#55633a'; g.beam([0, 0, 0], [0, -1.6, .5], .55, skin, 8); g.beam([0, -1.6, .5], [0, -3.1, -.2], .3, skin, 6); g.box(0, -3.4, .1, .5, .3, 1.0, '#3d4528');
    attach(app, 'T. rex leg mesh', [[g.mesh(device), material(.25)]], hip); return hip; });
  // place a train along a rail: each car's frame from the rail's tangent and up
  const m4 = new pc.Mat4(), qt = new pc.Quat();
  const poseCars = (cars, rail, s, gap) => cars.forEach((e, i) => { const q = rail.at(s - i * gap), X = norm(cross(q.U, q.T));
    m4.set([X[0], X[1], X[2], 0, q.U[0], q.U[1], q.U[2], 0, q.T[0], q.T[1], q.T[2], 0, 0, 0, 0, 1]); qt.setFromMat4(m4); e.setPosition(q.p[0], q.p[1], q.p[2]); e.setRotation(qt); });
  return { root, coaster, mine, coasterCars, mineCars, dino, legs, poseCars, setVisible(v) { root.enabled = v; } };
}
