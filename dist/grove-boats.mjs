/* v110.88: boats at Dinner Key Marina. Drive (or walk) to the marina, press E, pick a boat; E again brings you back to
 * your car at the marina. Boats run on the bay's water (the raster's water cells) with their own handling: thrust and
 * hull drag up to a top speed, planing (the bow lifts, then levels), slip in a turn, and land and docks are solid.
 * Fishing: stop the boat and press Space to cast; when a fish bites, press Space again to land it.
 * Shapes are drawn by hand to read as each type of boat; sizes are the published ones. No badges or lettering.
 * The Viking and the Everglades are stand-ins until the exact models are picked. */
import { loft } from './grove-aircraft-models.mjs';   // v110.100: rounded consoles, cowlings and cushions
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
  let eye = [0, deckY + 1.7, -half + L * .4], sailG = null, sailAt = null;
  if (spec.type === 'cc' || spec.type === 'bay') {
    /* v110.100 (QA: start with the Regulator 41): a rounded console with a low wraparound windscreen you see over from the
     * helm, electronics in the dash, a leaning post with three bolsters, a T-top (or hardtop) on bent stainless posts with a
     * radar dome, bow cushions and a bow rail, a rub rail along the sheer */
    const cz = -half + L * .5, cw = B * .4, ch = 1.15, cl = Math.min(1.8, L * .13), white = '#eef0ee', steel = '#c9ced2', glass = '#2c4050', cushion = '#d8d2c4';
    loft(g, [[0, deckY + ch * .5, cw * .4, ch * .5, 6, 8], [.18, deckY + ch * .5, cw * .5, ch * .5, 7, 8], [1, deckY + ch * .5, cw * .5, ch * .5, 7, 8]], cz + cl / 2, cz - cl / 2, white, { N: 16 });
    const top = deckY + ch, wf = cz + cl / 2 - .12, wb = wf - .42, wh = .42;
    for (const sd of [-1, 1]) {
      g.polygon([[sd * cw * .48, top, wf], [sd * cw * .44, top + wh, wb], [sd * cw * .44, top + wh * .8, wb - .55], [sd * cw * .48, top, wb - .4]], glass, Array(4).fill([sd, .2, 0]));
      g.polygon([[sd * cw * .48, top, wb - .4], [sd * cw * .44, top + wh * .8, wb - .55], [sd * cw * .44, top + wh, wb], [sd * cw * .48, top, wf]], glass, Array(4).fill([-sd, .2, 0]));
    }
    g.polygon([[-cw * .48, top, wf], [cw * .48, top, wf], [cw * .44, top + wh, wb], [-cw * .44, top + wh, wb]], glass, Array(4).fill([0, .6, .8]));
    g.polygon([[-cw * .44, top + wh, wb], [cw * .44, top + wh, wb], [cw * .48, top, wf], [-cw * .48, top, wf]], glass, Array(4).fill([0, .6, -.8]));
    g.beam([-cw * .44, top + wh, wb], [cw * .44, top + wh, wb], .02, steel, 6);
    box(0, top - .02, cz - .1, cw * .7, .05, .5, '#1d232a'); box(-cw * .15, top + .03, cz - .05, .38, .22, .03, '#0e2a3a'); box(cw * .18, top + .03, cz - .05, .38, .22, .03, '#0e2a3a');   // dash and two screens
    g.beam([0, top + .1, cz - .45], [0, top + .2, cz - .6], .03, '#2a2d31', 6); g.beam([-.2, top + .2, cz - .6], [.2, top + .2, cz - .6], .025, '#c9ced2', 6);   // the wheel
    // leaning post: base, three bolsters, a backrest; a cooler seat in front of the console
    const lz = cz - cl / 2 - .9; box(0, deckY, lz, cw * .85, .55, .6, white);
    for (const sx of [-1, 0, 1]) loft(g, [[0, deckY + .78, .22, .12, 3, 3], [.5, deckY + .8, .25, .14, 3, 3], [1, deckY + .78, .2, .12, 3, 3]], lz + .3, lz - .3, cushion, { N: 12, x: sx * cw * .3 });
    box(0, deckY + .55, lz - .32, cw * .85, .7, .1, cushion); loft(g, [[0, deckY + .25, cw * .4, .25, 5, 8], [1, deckY + .25, cw * .4, .25, 5, 8]], cz + cl / 2 + .9, cz + cl / 2 + .25, white, { N: 12 });
    if (spec.type === 'cc') {
      const tt = deckY + 2.35;
      for (const sx of [-1, 1]) for (const sz of [.4, -1.3]) { const a = [sx * cw * .5, top - .4, cz + sz * .6], m = [sx * cw * .62, deckY + 1.8, cz + sz * .75], b = [sx * cw * .6, tt, cz + sz * .7]; g.beam(a, m, .035, steel, 8); g.beam(m, b, .035, steel, 8); }
      loft(g, [[0, tt + .06, B * .3, .07, 8, 8], [.1, tt + .08, B * .33, .08, 8, 8], [.9, tt + .08, B * .33, .08, 8, 8], [1, tt + .06, B * .3, .07, 8, 8]], cz + (spec.hardtop ? 2.1 : 1.0), cz - (spec.hardtop ? 2.1 : 1.6), spec.hardtop ? spec.hull : '#2f3c4a', { N: 16 });
      g.beam([0, tt + .14, cz - .2], [0, tt + .36, cz - .2], .3, white, 14);   // radar dome
      for (let k = 0; k < 5; k++) g.beam([(k - 2) * .28, tt + .1, cz - 1.55], [(k - 2) * .34, tt + .9, cz - 1.9], .02, steel, 5);   // rocket launcher rod holders
      if (spec.hardtop) for (const sd of [-1, 1]) g.polygon([[sd * B * .3, deckY + ch, cz + 1.9], [sd * B * .3, tt, cz + 1.9], [sd * B * .3, tt, cz - 2.1], [sd * B * .3, deckY + ch, cz - 2.1]], '#24323c', [[sd, 0, 0], [sd, 0, 0], [sd, 0, 0], [sd, 0, 0]]);
    }
    // bow cushions and the forward console seat, a bow rail on stanchions, a rub rail
    loft(g, [[0, deckY + .2, B * .26, .18, 4, 8], [.7, deckY + .2, B * .2, .18, 4, 8], [1, deckY + .2, .1, .14, 3, 6]], -half + L * .78, -half + L * .93, cushion, { N: 14 });
    const sheerAt = t => sec(t), rail = [];
    for (const t of [.62, .72, .82, .9, .96]) { const q = sheerAt(t), z = -half + L * t; for (const sd of [-1, 1]) { const x = sd * Math.max(.05, q.w - .12); g.beam([x, q.sheer, z], [x, q.sheer + .55, z], .018, steel, 5); rail.push([sd, x, q.sheer + .55, z]); } }
    for (const sd of [-1, 1]) { const r = rail.filter(p => p[0] === sd); for (let k = 0; k < r.length - 1; k++) g.beam(r[k].slice(1), r[k + 1].slice(1), .02, steel, 5); }
    for (let k = 0; k < N; k++) for (const sd of [-1, 1]) { const a = rings[k][sd > 0 ? 6 : 0], b = rings[k + 1][sd > 0 ? 6 : 0]; g.beam([a[0] + sd * .02, a[1] - .06, a[2]], [b[0] + sd * .02, b[1] - .06, b[2]], .035, '#2a2d31', 5); }
    eye = [0, deckY + 1.85, lz + .1];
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
    const mz = half - L * (spec.single ? .3 : .35), mh = spec.mast, boom = L * .55;
    sailG = new Geometry(); sailAt = [0, deckY, mz];   // v110.100: mast, boom and mainsail turn together about the mast
    sailG.beam([0, 0, 0], [0, mh, 0], .045, '#c9ced2', 8); sailG.beam([0, .9, 0], [0, .9, -boom], .035, '#c9ced2', 8);
    // a cambered mainsail: three panels with the belly pushed to leeward (-x when the boom is out to +x... the part turns, so +x here)
    const sail = (G, pts, c) => { const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); G.polygon(pts, c, pts.map(() => n)); G.polygon([...pts].reverse(), c, pts.map(() => n.map(v => -v))); };
    const tack = [0, .95, -.05], head = [0, mh - .1, -.05], clew = [0, .95, -boom], belly = [-.22, mh * .42, -boom * .42];
    sail(sailG, [tack, head, belly], '#f6f6f2'); sail(sailG, [tack, belly, clew], '#f6f6f2'); sail(sailG, [belly, head, clew], '#eceee8');
    if (spec.single) sail(sailG, [[-.24, mh * .5, -boom * .2], [-.24, mh * .62, -boom * .2], [-.25, mh * .56, -boom * .3]], spec.trim);   // the class symbol, a red mark
    if (!spec.single) sail(g, [[0, deckY + .4, half - .2], [0, deckY + mh * .75, mz + .05], [0, deckY + .7, mz + .1]], '#f6f6f2');
    box(0, deckY - .02, -half + L * .32, B * .42, .03, L * .3, '#2a3036');   // the cockpit well
    g.beam([0, deckY + .25, -half + .05], [0, deckY + .32, -half + L * .38], .02, '#b88a4a', 6);   // tiller
    eye = [0, deckY + .95, -half + L * .32];
    box(0, -draft - .9, mz - .2, .04, 1.0, .35, '#2a2d31'); box(0, -draft - .4, -half + .1, .03, .6, .25, '#2a2d31');
  }
  // outboards on the transom, or an inboard's exhausts
  const n = spec.engines || 0;
  for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * .62, z = -half - .35;
    loft(g, [[0, deckY + .32, .2, .3, 3, 4], [.25, deckY + .38, .27, .44, 3, 4], [.8, deckY + .38, .26, .44, 3, 4], [1, deckY + .34, .2, .36, 3, 4]], z + .32, z - .38, '#f2f2ee', { N: 14, x });
    box(x, deckY - .45, z - .05, .2, .55, .3, '#2a2d31'); box(x, -draft * .6, z - .05, .12, .5, .22, '#2a2d31'); box(x, -draft * .6 - .3, z - .25, .04, .2, .3, '#2a2d31'); }
  return { geometry: g, free, draft, deckY, eye, sail: sailG, sailAt };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* one step of boat handling. b = { x, z, heading, u (forward m/s), v (sideways), yaw, plane, t }; input { gas, reverse, steer };
 * wet(x, z): is this point open water. Returns contact strength (0: none). */
/* v110.100: sailing. The wind blows from WIND.from (radians, the same sense as a heading) at WIND.speed m/s. A sailboat has no
 * throttle: W sheets the sail in, S eases it out (b.sheet 0 = tight, 1 = fully out). How hard the sail drives depends on
 * the angle to the wind (nothing inside the no-go zone, NO_GO either side of the wind: "in irons", the boat stalls and
 * drifts back) and on how close the sheet is to the right trim for that angle. Tacking is turning the bow through the
 * wind: keep some speed up and it carries you across. sailState() gives the point of sail and the trim advice for the HUD. */
export const WIND = { from: Math.PI * .75, speed: 6.5 }, NO_GO = 38 * Math.PI / 180;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
/* the angle between the bow and where the wind comes from: 0 head to wind, PI dead downwind; side: +1 wind over the right */
export function windAngle(heading, from = WIND.from) { const d = wrapA(from - heading); return { a: Math.abs(d), side: Math.sign(d) || 1 }; }
export const sheetFor = a => Math.max(0, Math.min(1, (a - NO_GO) / (Math.PI * .95 - NO_GO)));
export function sailDrive(a, sheet) {
  if (a < NO_GO) return 0;
  const point = a < Math.PI / 2 ? Math.min(1, (a - NO_GO) / (Math.PI / 2 - NO_GO) * 1.15) : 1 - .3 * (a - Math.PI / 2) / (Math.PI / 2);
  const trim = Math.max(0, 1 - Math.abs(sheet - sheetFor(a)) * 2.4);
  return point * trim;
}
export function sailState(b, wind = WIND) {
  const { a, side } = windAngle(b.heading, wind.from), deg = a * 180 / Math.PI, want = sheetFor(a), off = (b.sheet ?? .5) - want;
  const point = a < NO_GO ? 'In irons: too close to the wind' : deg < 60 ? 'Close-hauled' : deg < 110 ? 'Beam reach' : deg < 155 ? 'Broad reach' : 'Running downwind';
  const trim = a < NO_GO ? 'bear away (turn off the wind)' : Math.abs(off) < .12 ? 'trimmed well' : off > 0 ? 'sheet in (W)' : 'ease out (S)';
  return { a, deg, side, point, trim, drive: sailDrive(a, b.sheet ?? .5), irons: a < NO_GO, tack: side > 0 ? 'starboard tack' : 'port tack' };
}
export function boatStep(b, spec, inp, dt, wet, wind = WIND) {
  const top = spec.top, sail = spec.type === 'sail', A = sail ? 1.2 : top * .32, k = (A - .12 * top) / (top * top);   // drag balances full thrust at the top speed
  let thrust;
  if (sail) {
    b.sheet = Math.max(0, Math.min(1, (b.sheet ?? .5) + ((inp.reverse || 0) - (inp.gas || 0)) * dt * .45));
    const { a } = windAngle(b.heading, wind.from), drive = sailDrive(a, b.sheet) * wind.speed / 6.5;
    thrust = drive * A * 1.1 - (a < NO_GO ? .1 : 0);       // in irons the wind pushes the boat back
    b.heel = drive * Math.min(1, Math.abs(b.u) / 3 + .4) * windAngle(b.heading, wind.from).side;
  } else thrust = (inp.gas || 0) * A - (inp.reverse || 0) * A * (b.u > .5 ? 1.2 : .45);
  b.u += (thrust - k * b.u * Math.abs(b.u) - .12 * b.u) * dt;
  const grip = sail ? Math.min(1, .35 + Math.abs(b.u) / 3) : Math.min(1, Math.abs(b.u) / 5), turn = -(inp.steer || 0) * (sail ? .45 : .62) * grip * Math.sign(b.u || 1) * (1 - .45 * Math.min(1, Math.abs(b.u) / top));
  b.yaw += (turn - b.yaw) * Math.min(1, dt * 3);
  b.v += (-b.u * b.yaw * .22 - b.v * 1.6) * dt;
  b.plane += ((sail ? 0 : Math.abs(b.u) > top * .35 ? 1 : Math.abs(b.u) / (top * .35)) - b.plane) * Math.min(1, dt * 1.5);   // v110.100: sailboats never plane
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
