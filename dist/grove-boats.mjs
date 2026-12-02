/* v110.88: boats at Dinner Key Marina. Drive (or walk) to the marina, press E, pick a boat; E again brings you back to
 * your car at the marina. Boats run on the bay's water (the raster's water cells) with their own handling: thrust and
 * hull drag up to a top speed, planing (the bow lifts, then levels), slip in a turn, and land and docks are solid.
 * Fishing: stop the boat and press Space to cast; when a fish bites, press Space again to land it.
 * Shapes are drawn by hand to read as each type of boat; sizes are the published ones. No badges or lettering.
 * The Viking and the Everglades are stand-ins until the exact models are picked. */
export const BOATS = {
  regulator41: { name: 'Regulator 41', group: 'Regulator', L: 12.5, B: 3.9, type: 'cc', engines: 3, top: 23, hull: '#f4f5f2', trim: '#2f3c4a' },
  regulator37: { name: 'Regulator 37', group: 'Regulator', L: 11.4, B: 3.6, type: 'cc', engines: 3, top: 22, hull: '#f4f5f2', trim: '#2f3c4a' },
  regulator28: { name: 'Regulator 28', group: 'Regulator', L: 8.8, B: 2.9, type: 'cc', engines: 2, top: 20, hull: '#f4f5f2', trim: '#2f3c4a' },
  valhalla46: { name: 'Valhalla V-46', group: 'Valhalla', L: 14.0, B: 4.0, type: 'cc', engines: 4, top: 26, hull: '#3a4651', trim: '#d9dcdf' },
  valhalla33: { name: 'Valhalla V-33', group: 'Valhalla', L: 10.2, B: 3.2, type: 'cc', engines: 2, top: 24, hull: '#3a4651', trim: '#d9dcdf' },
  bay29: { name: 'Bay Boat 29', group: 'Other motorboats', L: 8.8, B: 2.8, type: 'bay', engines: 1, top: 19, hull: '#e9eef0', trim: '#4f6f86' },
  hcb65: { name: 'HCB 65 Estrella', group: 'Other motorboats', L: 19.8, B: 5.5, type: 'cc', engines: 5, top: 24, hull: '#f4f5f2', trim: '#20262c', hardtop: true },
  viking: { name: 'Viking sportfish (model to be picked)', group: 'Other motorboats', L: 18.3, B: 5.4, type: 'sportfish', engines: 0, top: 18, hull: '#f4f5f2', trim: '#1c2a3a' },
  everglades: { name: 'Everglades (model to be picked)', group: 'Other motorboats', L: 10.4, B: 3.3, type: 'cc', engines: 2, top: 21, hull: '#eef0ee', trim: '#5a6b77' },
  speedboat: { name: 'Offshore speedboat', group: 'Other motorboats', L: 11.6, B: 2.6, type: 'cigarette', engines: 2, top: 33, hull: '#c3202b', trim: '#111315' },
  zodiac24: { name: 'Zodiac Open 24 (coach boat)', group: 'Coach boat', L: 7.3, B: 2.8, type: 'rib', engines: 1, top: 18, hull: '#d6dade', trim: '#2a2d31' },
  c420: { name: 'C420', group: 'Sailboats', L: 4.2, B: 1.7, type: 'sail', mast: 6.3, top: 6.5, hull: '#f4f5f2', trim: '#3a6fb0' },
  laser: { name: 'Laser', group: 'Sailboats', L: 4.2, B: 1.4, type: 'sail', mast: 6.4, top: 6, hull: '#f4f5f2', trim: '#c3202b', single: true },
  melges24: { name: 'Melges 24', group: 'Sailboats', L: 7.3, B: 2.5, type: 'sail', mast: 9.6, top: 8.5, hull: '#2a2d31', trim: '#f2f2ee' }
};
export const WATER_Y = -.32;

/* the boat's 3D model (in the boat's own frame: +z forward, +x left as the rigs, y up from the waterline) */
export function buildBoat(Geometry, spec) {
  const g = new Geometry(), { L, B } = spec, half = L / 2, up = [0, 1, 0];
  const free = spec.type === 'cigarette' ? .55 : spec.type === 'bay' ? .55 : spec.type === 'sail' ? .35 : spec.type === 'rib' ? .45 : Math.min(1.5, .55 + L * .045);
  const draft = spec.type === 'sail' ? .15 : Math.min(.9, .25 + L * .035);
  // hull sections from the transom (t 0) to the bow (t 1): beam, sheer and the deep V
  const sec = t => {
    const w = B / 2 * (t < .62 ? 1 - .06 * (1 - t / .62) : Math.sqrt(Math.max(0, 1 - ((t - .62) / .38) ** 2))) + (t > .98 ? 0 : .02);
    const sheer = free + (t > .5 ? (t - .5) * .5 * free : 0), keel = -draft * (t > .8 ? 1 - (t - .8) * 2.2 : 1), chine = keel * .35;
    return { w, sheer, keel, chine };
  };
  const N = 16, rings = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N, z = -half + L * t, s = sec(t), w = Math.max(.02, s.w);
    rings.push([[-w, s.sheer, z], [-w * .98, s.chine + .12, z], [-w * .55, s.chine * .6 + s.keel * .4, z], [0, s.keel, z], [w * .55, s.chine * .6 + s.keel * .4, z], [w * .98, s.chine + .12, z], [w, s.sheer, z]]);
  }
  for (let k = 0; k < N; k++) for (let j = 0; j < 6; j++) { const a = rings[k][j], b = rings[k + 1][j], c = rings[k + 1][j + 1], d = rings[k][j + 1];
    const n = norm(cross(sub(b, a), sub(d, a))); g.polygon([a, d, c, b], j === 0 || j === 5 ? spec.hull : j === 2 || j === 3 ? '#1c2a3a' : spec.hull, [n, n, n, n]); }
  // transom
  { const r = rings[0], n = [0, 0, -1]; for (let j = 0; j < 6; j++) g.polygon([r[j], r[j + 1], [0, r[0][1] * .5 + r[3][1] * .5, r[0][2]]], spec.hull, [n, n, n]); }
  // deck: a flat sole a little under the sheer, and the gunwale cap
  const deckY = spec.type === 'cigarette' ? free - .05 : free - .35;
  for (let k = 0; k < N; k++) { const a = rings[k], b = rings[k + 1], w0 = a[6][0] - .12, w1 = b[6][0] - .12;
    if (w0 < .05 && w1 < .05) continue; g.polygon([[-Math.max(.02, w0), deckY, a[0][2]], [Math.max(.02, w0), deckY, a[0][2]], [Math.max(.02, w1), deckY, b[0][2]], [-Math.max(.02, w1), deckY, b[0][2]]], '#e3e5e1', [up, up, up, up]);
    for (const sd of [-1, 1]) { const p0 = a[sd > 0 ? 6 : 0], p1 = b[sd > 0 ? 6 : 0]; g.polygon([[p0[0], p0[1] + .01, p0[2]], [p1[0], p1[1] + .01, p1[2]], [p1[0] - sd * .14, p1[1] + .01, p1[2]], [p0[0] - sd * .14, p0[1] + .01, p0[2]]], spec.trim, [up, up, up, up]); } }
  const box = (x, y, z, w, h, d, c, top) => g.box(x, y, z, w, h, d, c, top || c);
  if (spec.type === 'cc' || spec.type === 'bay') {
    // centre console with its windscreen, leaning post, and (not on a bay boat) a T-top on four posts or a hardtop
    const cz = -half + L * .5, cw = B * .38, ch = 1.05;
    box(0, deckY, cz, cw, ch, 1.0, '#eef0ee'); box(0, deckY + ch, cz + .25, cw, .32, .06, '#5f7684');
    box(0, deckY, cz - 1.0, cw * .8, .9, .4, '#e3e5e1');
    if (spec.type === 'cc') { const top = deckY + 2.3; for (const sx of [-1, 1]) for (const sz of [-.9, .7]) g.beam([sx * cw * .55, deckY + ch, cz + sz], [sx * cw * .6, top, cz + sz * .8], .03, '#c9ced2', 8);
      box(0, top, cz - .1, B * .62, spec.hardtop ? .18 : .08, spec.hardtop ? 4.2 : 2.6, spec.hardtop ? spec.hull : spec.trim);
      if (spec.hardtop) for (const sd of [-1, 1]) g.polygon([[sd * B * .3, deckY + ch, cz + 1.9], [sd * B * .3, top, cz + 1.9], [sd * B * .3, top, cz - 2.1], [sd * B * .3, deckY + ch, cz - 2.1]], '#24323c', [[sd, 0, 0], [sd, 0, 0], [sd, 0, 0], [sd, 0, 0]]); }
    box(0, deckY, -half + L * .82, B * .5, .4, L * .12, '#eef0ee');   // bow seating
  }
  if (spec.type === 'rib') {
    for (const sd of [-1, 1]) g.beam([sd * (B / 2 - .2), free - .05, -half + .2], [sd * (B / 2 - .25), free - .05, half - 1.3], .28, '#2a2d31', 12);
    box(0, deckY, 0, .8, 1.0, .9, '#eef0ee'); box(0, deckY + 1.0, .3, .8, .28, .05, '#5f7684');
  }
  if (spec.type === 'cigarette') {
    box(0, deckY, -half + L * .42, B * .7, .45, L * .3, spec.trim); box(0, deckY + .45, -half + L * .55, B * .66, .25, .06, '#24323c');
    for (const sd of [-1, 1]) box(sd * B * .44, free - .2, 0, .04, .12, L * .9, '#f2f2ee');
  }
  if (spec.type === 'sportfish') {
    // saloon, flybridge with its helm, tuna tower and outriggers
    box(0, deckY, -half + L * .55, B * .82, 2.0, L * .42, spec.hull); for (const sd of [-1, 1]) box(sd * B * .41, deckY + 1.0, -half + L * .55, .03, .8, L * .36, '#1d2a35');
    box(0, deckY + 2.0, -half + L * .52, B * .72, .9, L * .28, spec.hull); box(0, deckY + 2.9, -half + L * .55, B * .7, .1, L * .3, spec.trim);
    for (const sx of [-1, 1]) for (const sz of [-.8, .8]) g.beam([sx * .8, deckY + 3.0, -half + L * .55 + sz], [sx * .5, deckY + 6.0, -half + L * .55 + sz * .6], .04, '#c9ced2', 8);
    box(0, deckY + 6.0, -half + L * .55, 1.2, .08, 1.2, spec.trim);
    for (const sd of [-1, 1]) g.beam([sd * B * .35, deckY + 2.9, -half + L * .5], [sd * (B * .35 + 4), deckY + 6.5, -half + L * .3], .03, '#c9ced2', 6);
  }
  if (spec.type === 'sail') {
    // mast, boom, mainsail and (two-handed boats) a jib; a centreboard and rudder under the water
    const mz = half - L * (spec.single ? .3 : .35), mh = spec.mast;
    g.beam([0, deckY, mz], [0, deckY + mh, mz], .045, '#c9ced2', 8); g.beam([0, deckY + .9, mz], [0, deckY + .9, mz - L * .55], .035, '#c9ced2', 8);
    const sail = (pts, c) => { const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); g.polygon(pts, c, pts.map(() => n)); g.polygon([...pts].reverse(), c, pts.map(() => n.map(v => -v))); };
    sail([[0, deckY + .95, mz - .05], [0, deckY + mh - .1, mz - .05], [0, deckY + .95, mz - L * .55]], '#f6f6f2');
    if (!spec.single) sail([[0, deckY + .4, half - .2], [0, deckY + mh * .75, mz + .05], [0, deckY + .7, mz + .1]], '#f6f6f2');
    box(0, -draft - .9, mz - .2, .04, 1.0, .35, '#2a2d31'); box(0, -draft - .4, -half + .1, .03, .6, .25, '#2a2d31');
  }
  // outboards on the transom, or an inboard's exhausts
  const n = spec.engines || 0;
  for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * .62, z = -half - .35;
    box(x, deckY - .1, z, .48, .85, .62, '#f2f2ee', '#f6f6f2'); box(x, deckY - .7, z - .05, .2, .6, .26, '#2a2d31'); box(x, -draft * .6, z - .05, .12, .5, .2, '#2a2d31'); }
  return { geometry: g, free, draft, deckY };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* one step of boat handling. b = { x, z, heading, u (forward m/s), v (sideways), yaw, plane, t }; input { gas, reverse, steer };
 * wet(x, z): is this point open water. Returns contact strength (0: none). */
export function boatStep(b, spec, inp, dt, wet) {
  const top = spec.top, sail = spec.type === 'sail', A = sail ? 1.2 : top * .32, k = (A - .12 * top) / (top * top);   // drag balances full thrust at the top speed
  const thrust = (inp.gas || 0) * A - (inp.reverse || 0) * A * (b.u > .5 ? 1.2 : .45);
  b.u += (thrust - k * b.u * Math.abs(b.u) - .12 * b.u) * dt;
  const grip = Math.min(1, Math.abs(b.u) / 5), turn = -(inp.steer || 0) * (sail ? .45 : .62) * grip * Math.sign(b.u || 1) * (1 - .45 * Math.min(1, Math.abs(b.u) / top));
  b.yaw += (turn - b.yaw) * Math.min(1, dt * 3);
  b.v += (-b.u * b.yaw * .22 - b.v * 1.6) * dt;
  b.plane += ((Math.abs(b.u) > top * .35 ? 1 : Math.abs(b.u) / (top * .35)) - b.plane) * Math.min(1, dt * 1.5);
  const h = b.heading + b.yaw * dt, f = [Math.sin(h), Math.cos(h)], r = [-Math.cos(h), Math.sin(h)];
  const nx = b.x + (f[0] * b.u + r[0] * b.v) * dt, nz = b.z + (f[1] * b.u + r[1] * b.v) * dt;
  // the hull's corners and its bow must stay in open water
  const half = spec.L / 2, hw = spec.B / 2, pts = [[half, 0], [half * .6, hw], [half * .6, -hw], [-half, hw * .9], [-half, -hw * .9]];
  const ok = pts.every(([a, s]) => wet(nx + f[0] * a + r[0] * s, nz + f[1] * a + r[1] * s));
  b.t += dt;
  if (!ok) { const hit = Math.abs(b.u); b.u *= -.25; b.v *= -.3; return hit; }
  b.x = nx; b.z = nz; b.heading = h; return 0;
}

/* fishing: a small timed game. f = { state: 'idle' | 'cast' | 'bite', t, wait }. Returns a message, or null */
const FISH = [['Mangrove snapper', 1, 4], ['Spanish mackerel', 1.5, 5], ['Bonefish', 2, 8], ['Snook', 3, 14], ['Permit', 6, 18], ['Tarpon', 20, 60], ['Sailfish', 18, 45], ['Barracuda', 4, 16]];
export function fishPress(f, rnd = Math.random) {
  if (f.state === 'idle') { f.state = 'cast'; f.t = 0; f.wait = 2 + rnd() * 6; return 'Line out · wait for a bite'; }
  if (f.state === 'bite') { const [name, a, b] = FISH[Math.floor(rnd() * FISH.length)], lb = a + rnd() * (b - a); f.state = 'idle'; f.last = { name, lb }; return `${name} · ${lb.toFixed(1)} lb`; }
  if (f.state === 'cast') { f.state = 'idle'; return 'Reeled in too early'; }
  return null;
}
export function fishTick(f, dt) {
  if (f.state === 'cast') { f.t += dt; if (f.t > f.wait) { f.state = 'bite'; f.t = 0; return 'Fish on! Press Space'; } }
  else if (f.state === 'bite') { f.t += dt; if (f.t > 1.6) { f.state = 'idle'; return 'It got away'; } }
  return null;
}
