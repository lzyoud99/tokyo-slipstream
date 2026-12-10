/* v110.100: the aircraft rebuilt as shaped geometry (QA: "slab wings, stepped canopy blocks, boxy intakes and protruding
 * 727 windows"; the F/A-18, F-15, F-22 and F-35 "look nearly interchangeable").
 *  - fuselages are lofted through super-ellipse cross-sections (round, boxy or chined), smooth-shaded, closed at both ends
 *  - wings, tails and strakes are airfoil-section surfaces through planform stations, so cranked, cropped-delta and
 *    diamond wings and canted twin tails come out as their real outlines; tips are closed
 *  - canopies are bubbles lofted onto the spine; intakes are ducts with dark faces; windows are flush decals
 *  - every face is oriented outward (normals checked in tools/grove/aircraft-test.mjs)
 * Model frame: +z forward, y up from the ground under the wheels, symmetric in x. Sizes from published dimensions.
 * The Cessna is the 172S Skyhawk (8.28 m long, 11.0 m span, 2.72 m tall; high wing on struts, fixed tricycle gear). */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, se = (v, n) => Math.sign(v) * Math.abs(v) ** (2 / n);
const RAD = Math.PI / 180;
/* the front face of polygon(pts) is the one cross(pts[last] - pts[0], pts[1] - pts[0]) points out of (playcanvas-world) */
function face(g, pts, col, out, nrms) {
  const n = cross(sub(pts[pts.length - 1], pts[0]), sub(pts[1], pts[0]));
  if (dot(n, out) < 0) { pts = [...pts].reverse(); if (nrms) nrms = [...nrms].reverse(); }
  const fn = norm(out); g.polygon(pts, col, nrms || pts.map(() => fn));
}
/* a loft through sections [t (0 nose .. 1 tail), yc, hw, hh, nTop, nBottom] over z0 (nose) .. z1 (tail) */
export function loft(g, secs, z0, z1, col, { N = 20, steps = 3, x = 0, capTail = col, capNose = col, decal = null } = {}) {
  const S = []; for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < steps; k++) { const t = k / steps, e = t * t * (3 - 2 * t), a = secs[i], b = secs[i + 1]; S.push(a.map((v, j) => lerp(v, b[j], j === 0 ? t : e))); }
  S.push(secs[secs.length - 1]);
  const rings = S.map(([t, yc, hw, hh, nt, nb]) => { const z = lerp(z0, z1, t); return Array.from({ length: N }, (_, k) => { const a = k / N * Math.PI * 2, s = Math.sin(a); return [x + se(Math.cos(a), s >= 0 ? nt : nb) * hw, yc + se(s, s >= 0 ? nt : nb) * hh, z]; }); });
  const cen = S.map(([t, yc]) => [x, yc, lerp(z0, z1, t)]);
  const fn = []; for (let i = 0; i < rings.length - 1; i++) { fn[i] = []; for (let k = 0; k < N; k++) { const a = rings[i][k], b = rings[i + 1][k], c = rings[i + 1][(k + 1) % N], d = rings[i][(k + 1) % N];
    let n = norm(cross(sub(c, a), sub(d, b))); const m = mul(add(add(a, b), add(c, d)), .25), o = sub(m, mul(add(cen[i], cen[i + 1]), .5)); if (dot(n, o) < 0) n = mul(n, -1); fn[i][k] = n; } }
  const vn = (i, k) => { let s = [0, 0, 0]; for (const ii of [i - 1, i]) for (const kk of [k - 1, k]) if (fn[ii]) s = add(s, fn[ii][(kk + N) % N]); return norm(s); };
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < N; k++) { const k2 = (k + 1) % N;
    face(g, [rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]], col, fn[i][k], [vn(i, k), vn(i + 1, k), vn(i + 1, k2), vn(i, k2)]); }
  if (capNose) face(g, rings[0], capNose, [0, 0, z0 > z1 ? 1 : -1]);
  if (capTail) face(g, rings[rings.length - 1], capTail, [0, 0, z0 > z1 ? -1 : 1]);
  return { rings, S, at(t) { const i = Math.min(S.length - 2, S.findIndex((s, j) => S[j + 1] && S[j + 1][0] >= t)); const a = S[Math.max(0, i)], b = S[Math.max(0, i) + 1] || a, u = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0; return a.map((v, j) => lerp(v, b[j], u)); } };
}
/* an airfoil surface through stations { p: leading-edge point, c: chord, t: thickness / chord, up: thickness axis }.
 * The chord runs toward -z. Mirrored to the other side unless one = true. */
const FOIL = [1, .75, .5, .3, .15, .06, .02, 0];
const half = (x, t) => 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
export function surface(g, st, col, { one = false } = {}) {
  for (const sd of one ? [1] : [1, -1]) {
    const S = st.map(s => ({ ...s, p: [s.p[0] * sd, s.p[1], s.p[2]], up: [s.up[0] * sd, s.up[1], s.up[2]] }));
    const loop = s => { const pts = []; for (const x of FOIL) pts.push([x, 1]); for (const x of [...FOIL].reverse().slice(1)) pts.push([x, -1]);
      return pts.map(([x, side]) => add(add(s.p, [0, 0, -x * s.c]), mul(s.up, side * half(x, s.t) * s.c))).map((p, i) => ({ p, side: pts[i][1], x: pts[i][0] })); };
    const L = S.map(loop), M = L[0].length;
    for (let i = 0; i < L.length - 1; i++) for (let k = 0; k < M - 1; k++) { const a = L[i][k], b = L[i + 1][k], c = L[i + 1][k + 1], d = L[i][k + 1];
      const side = a.x + d.x < .02 ? sub(add(a.p, d.p), add(S[i].p, S[i].p)) : mul(S[i].up, a.side + d.side);
      const o = Math.hypot(...side) < 1e-6 ? [0, 0, 1] : side; face(g, [a.p, b.p, c.p, d.p], col, norm(o)); }
    for (const i of [0, L.length - 1]) { const ring = L[i].map(q => q.p), span = sub(S[i === 0 ? 1 : L.length - 2].p, S[i].p); face(g, ring.slice(0, M - 1), col, mul(span, -1)); }
  }
}
/* a flush decal: a polygon a hair off the surface, facing out */
const decal = (g, pts, col, out) => face(g, pts.map(p => add(p, mul(norm(out), .012))), col, out);
/* a wheel (or a pair) on its axle along x, and the leg up to the attachment */
function wheel(gr, x, z, r, w, top, gearH, twin = false) {
  gr.beam([x, top - gearH, z], [x, r - gearH, z], Math.max(.05, r * .2), '#9aa0a6', 8);
  for (const o of twin ? [-w * .7, w * .7] : [0]) { gr.beam([x + o - w / 2, r - gearH, z], [x + o + w / 2, r - gearH, z], r, '#16181b', 14); gr.beam([x + o - w / 2 - .01, r - gearH, z], [x + o + w / 2 + .01, r - gearH, z], r * .55, '#b9bec3', 10); }
}
const GLASS = '#22313d';

/* ---------------------------------------------------------------------------------------------------------------- */
export function buildShaped(Geometry, s) {
  const g = new Geometry(), gr = new Geometry(), L = s.L, z0 = L / 2, z1 = -L / 2, Z = t => lerp(z0, z1, t), col = s.col, dark = '#1b1f24', accent = s.accent || col;
  const H = [0, 1, 0];   // the thickness axis of a wing (fins use their own, canted outward)
  const canopy = (t0, t1, yc, hw, hh, tint = GLASS) => loft(g, [[0, yc - hh * .6, hw * .3, hh * .25, 2.2, 2], [.25, yc, hw * .92, hh * .9, 2.2, 2], [.55, yc, hw, hh, 2.2, 2], [1, yc - hh * .55, hw * .55, hh * .3, 2.2, 2]], Z(t0), Z(t1), tint, { N: 16 });
  const intake = (t0, t1, x, yc, hw, hh, n, nb = n, lip = col) => { for (const sd of x ? [1, -1] : [0]) { loft(g, [[0, yc, hw, hh, n, nb], [.5, yc, hw * .95, hh * .92, n, nb], [1, yc, hw * .5, hh * .5, n, nb]], Z(t0), Z(t1), lip, { N: 16, x: sd * x, capNose: '#0b0d10' }); } };
  const nozzle = (x, y, z, r, len) => { for (const sd of x ? [1, -1] : [0]) { g.beam([sd * x, y, z + .05], [sd * x, y, z - len], r, '#3b3f44', 16); g.beam([sd * x, y, z - len + .02], [sd * x, y, z - len - .01], r * .82, '#0d0f12', 16); } };
  let gearH = 2, gear = [], fixed = false, prop = null, propAt = null;
  switch (s.model) {
    case 'cessna': {
      const f = loft(g, [[0, 1.2, .05, .05, 2, 2], [.04, 1.2, .22, .22, 2, 2], [.09, 1.22, .5, .48, 3, 2.6], [.22, 1.3, .55, .62, 3.4, 2.8], [.36, 1.42, .57, .74, 4, 3], [.5, 1.5, .52, .64, 3.4, 2.8], [.72, 1.62, .27, .38, 3, 2.4], [.93, 1.78, .1, .2, 2.4, 2.2], [1, 1.84, .04, .1, 2, 2]], z0, z1, col, { N: 18 });
      // windows: the windscreen, the doors' side windows and the rear window, flush on the cabin
      const top = t => { const q = f.at(t); return q[1] + q[3] * .97; };
      decal(g, [[-.42, top(.2) - .08, Z(.2)], [.42, top(.2) - .08, Z(.2)], [.46, top(.3), Z(.3)], [-.46, top(.3), Z(.3)]], GLASS, [0, .7, .7]);
      for (const sd of [1, -1]) { const w = t => f.at(t)[2] * .99; decal(g, [[sd * w(.3), 1.62, Z(.3)], [sd * w(.3), 2.02, Z(.31)], [sd * w(.5), 1.95, Z(.5)], [sd * w(.5), 1.62, Z(.5)]], GLASS, [sd, 0, 0]); decal(g, [[sd * w(.51), 1.65, Z(.51)], [sd * w(.51), 1.9, Z(.51)], [sd * w(.6), 1.84, Z(.6)], [sd * w(.6), 1.68, Z(.6)]], GLASS, [sd, 0, 0]); }
      if (s.stripe) for (const sd of [1, -1]) { const w = t => f.at(t)[2] * 1.0; decal(g, [[sd * w(.1), 1.12, Z(.1)], [sd * w(.1), 1.22, Z(.1)], [sd * w(.85), 1.72, Z(.85)], [sd * w(.85), 1.64, Z(.85)]], s.stripe, [sd, 0, 0]); }
      // the high wing on the cabin roof, its struts; the swept fin with its dorsal; the tailplane
      surface(g, [{ p: [.3, 2.19, Z(.25)], c: 1.63, t: .14, up: H }, { p: [2.6, 2.21, Z(.25)], c: 1.63, t: .13, up: H }, { p: [5.5, 2.33, Z(.25) - .15], c: 1.12, t: .1, up: H }], col);
      for (const sd of [1, -1]) g.beam([sd * .5, 1.0, Z(.33)], [sd * 2.6, 2.15, Z(.29)], .04, '#c9ced2', 6);
      surface(g, [{ p: [0, 1.9, Z(.78)], c: 1.55, t: .1, up: [1, 0, 0] }, { p: [0, 3.25, Z(.9)], c: .85, t: .08, up: [1, 0, 0] }], col, { one: true });
      surface(g, [{ p: [0, 1.85, Z(.68)], c: .9, t: .06, up: [1, 0, 0] }, { p: [0, 2.0, Z(.78)], c: .2, t: .06, up: [1, 0, 0] }], col, { one: true });
      surface(g, [{ p: [.1, 1.8, Z(.86)], c: 1.0, t: .08, up: H }, { p: [1.7, 1.8, Z(.88)], c: .72, t: .07, up: H }], col);
      // the spinner and a two-blade propeller; the engine's cooling inlets
      g.beam([0, 1.2, z0 + .02], [0, 1.2, z0 + .28], .13, '#e8eaec', 10);
      prop = new Geometry(); prop.box(0, -.95, 0, .13, 1.9, .03, '#2a2d31'); prop.box(0, .9, 0, .1, .06, .035, '#e8b020'); prop.box(0, -.96, 0, .1, .06, .035, '#e8b020'); propAt = [0, 1.2, z0 + .1];
      for (const sd of [1, -1]) { decal(g, [[sd * .12, 1.02, Z(.06)], [sd * .36, 1.02, Z(.06)], [sd * .36, 1.12, Z(.06)], [sd * .12, 1.12, Z(.06)]], '#0b0d10', [0, 0, 1]); }
      // fixed tricycle gear on spring legs, with wheel fairings
      gearH = 1.0; fixed = true; gear = [[0, Z(.13), .19, .78, .12], [1.2, Z(.47), .22, .82, .15], [-1.2, Z(.47), .22, .82, .15]];
      for (const sd of [1, -1]) loft(gr, [[0, .26 - gearH, .02, .05, 2, 2], [.3, .26 - gearH, .13, .2, 2, 2], [1, .3 - gearH, .02, .05, 2, 2]], Z(.42), Z(.55), col, { N: 12, x: sd * 1.2 });
      break;
    }
    case 'f16': {
      const f = loft(g, [[0, 1.95, .02, .02, 2, 2], [.06, 1.95, .28, .28, 2, 2], [.15, 2.0, .45, .45, 2.2, 2.2], [.22, 2.06, .55, .5, 2.5, 2.4], [.32, 2.0, .66, .55, 3, 2.5], [.45, 1.98, .82, .52, 4, 2.6], [.66, 1.98, .82, .52, 4, 2.6], [.86, 1.98, .6, .5, 3, 2.4], [.95, 1.98, .48, .48, 2, 2], [1, 1.98, .45, .45, 2, 2]], z0, z1, col, { capTail: '#2a2d31' });
      // v110.103: original F-16 look: dark radome, gold bubble canopy with a frame, dorsal spine, blended strakes, tip pods, burner ring
      const hx = parseInt(col.slice(1), 16), tone = k => '#' + [16, 8, 0].map(sh => Math.round(((hx >> sh) & 255) * k).toString(16).padStart(2, '0')).join('');
      const deep = tone(.62), mid = tone(.82);
      loft(g, [[0, 1.95, .02, .02, 2, 2], [.35, 1.95, .17, .17, 2, 2], [1, 1.95, .29, .29, 2, 2]], z0, Z(.09), deep, { N: 16, capTail: null });   // the radome, a darker nose cone
      intake(.27, .55, 0, 1.28, .46, .38, 2.4, 2.6);   // the chin intake
      loft(g, [[0, 2.4, .12, .1, 2, 2], [.2, 2.42, .3, .2, 2.4, 2], [.7, 2.38, .32, .2, 2.4, 2], [1, 2.2, .12, .12, 2, 2]], Z(.3), Z(.88), mid, { N: 14, capNose: null });   // the dorsal spine behind the canopy
      canopy(.12, .34, 2.52, .38, .44, '#6a5a2e');
      for (const sd of [1, -1]) g.beam([sd * .37, 2.2, Z(.13)], [sd * .39, 2.2, Z(.34)], .03, dark, 6);   // canopy sill
      g.beam([0, 2.52, Z(.235)], [0, 2.76, Z(.235)], .03, dark, 6);   // canopy bow
      for (const sd of [1, -1]) loft(g, [[0, 1.98, .02, .02, 2, 2], [.2, 1.98, .13, .12, 2, 2], [.8, 1.98, .13, .12, 2, 2], [1, 1.98, .03, .03, 2, 2]], Z(.42) - 1.4, Z(.42) - 3.7, mid, { N: 10, x: sd * 4.84 });   // plain wingtip pods
      g.beam([0, 1.98, Z(1) + .04], [0, 1.98, Z(1) - .42], .5, mid, 16);   // the burner ring
      surface(g, [{ p: [.5, 1.98, Z(.26)], c: Z(.26) - Z(.62), t: .03, up: H }, { p: [.85, 1.98, Z(.42)], c: 4.6, t: .04, up: H }, { p: [4.7, 1.98, Z(.42) - 3.3], c: 1.1, t: .035, up: H }], col);
      surface(g, [{ p: [.7, 1.98, Z(.82)], c: 2.0, t: .05, up: H }, { p: [2.75, 1.9, Z(.82) - 1.65], c: .8, t: .05, up: H }], col);
      surface(g, [{ p: [0, 2.45, Z(.66)], c: 3.4, t: .06, up: [1, 0, 0] }, { p: [0, 4.85, Z(.66) - 2.6], c: 1.2, t: .05, up: [1, 0, 0] }], col, { one: true });
      for (const sd of [1, -1]) surface(g, [{ p: [sd * .45, 1.55, Z(.8)], c: 1.2, t: .05, up: [1, 0, 0] }, { p: [sd * .6, 1.15, Z(.82)], c: .7, t: .05, up: [1, 0, 0] }], col, { one: true });   // ventral fins
      nozzle(0, 1.98, Z(1), .45, .7);
      gearH = 1.6; gear = [[0, Z(.3), .28, 1.0, .2], [1.15, Z(.56), .34, 1.5, .25], [-1.15, Z(.56), .34, 1.5, .25]];
      break;
    }
    case 'fa18': {
      const f = loft(g, [[0, 2.0, .02, .02, 2, 2], [.07, 1.98, .32, .32, 2, 2], [.16, 2.0, .5, .5, 2.2, 2.2], [.24, 2.05, .58, .55, 2.5, 2.4], [.36, 2.0, .78, .55, 3, 2.5], [.52, 1.96, 1.05, .55, 4.5, 3], [.76, 1.96, 1.0, .52, 4.5, 3], [.92, 1.96, .82, .48, 3, 2.6], [1, 1.96, .72, .44, 2.4, 2.2]], z0, z1, col, { capTail: '#2a2d31' });
      // v110.104: original Hornet look: two-tone light gray (darker fins and stabilators), dark radome, tinted canopy with a frame, dorsal spine, trim and panel accents
      const hx = parseInt(col.slice(1), 16), tone = k => '#' + [16, 8, 0].map(sh => Math.round(((hx >> sh) & 255) * k).toString(16).padStart(2, '0')).join('');
      const deep = tone(.6), mid = tone(.8);
      loft(g, [[0, 2.0, .02, .02, 2, 2], [.35, 2.0, .2, .2, 2, 2], [1, 2.0, .35, .35, 2, 2]], z0, Z(.1), deep, { N: 16, capTail: null });   // the radome, a darker nose cone
      intake(.38, .56, 1.02, 1.55, .32, .4, 2.6, 6, mid);   // D-shaped intakes under the LERX, darker lips
      canopy(.13, .36, 2.52, .4, .46, '#16222c');
      for (const sd of [1, -1]) g.beam([sd * .41, 2.2, Z(.16)], [sd * .43, 2.2, Z(.35)], .03, dark, 6);   // canopy sill
      g.beam([0, 2.52, Z(.245)], [0, 2.78, Z(.245)], .03, dark, 6);   // canopy bow
      loft(g, [[0, 2.45, .14, .1, 2, 2], [.2, 2.48, .32, .18, 2.4, 2], [.7, 2.46, .34, .18, 2.4, 2], [1, 2.28, .14, .1, 2, 2]], Z(.36), Z(.9), mid, { N: 14, capNose: null });   // the dorsal spine behind the canopy
      for (const sd of [1, -1]) g.beam([sd * .62, 1.5, Z(.4)], [sd * .78, 1.5, Z(.55)], .02, dark, 6);   // intake splitter trim
      const topY = (t, x) => { const q = f.at(t); return q[1] + q[3] * Math.max(0, 1 - (Math.abs(x) / q[2]) ** q[4]) ** (1 / q[4]); };
      for (const sd of [1, -1]) for (const [t0, t1, x0, x1] of [[.2, .34, .5, .6], [.4, .54, .66, .76]]) decal(g, [[sd * x0, topY(t0, x0), Z(t0)], [sd * x1, topY(t0, x1), Z(t0)], [sd * x1, topY(t1, x1), Z(t1)], [sd * x0, topY(t1, x0), Z(t1)]], mid, [sd * .15, 1, 0]);   // shoulder panel accents
      surface(g, [{ p: [.5, 2.0, Z(.2)], c: Z(.2) - Z(.6), t: .02, up: H }, { p: [1.25, 2.0, Z(.46)], c: 3.6, t: .045, up: H }, { p: [6.15, 2.05, Z(.46) - 1.85], c: 1.6, t: .04, up: H }], col);   // LERX into a trapezoid wing
      surface(g, [{ p: [1.0, 1.95, Z(.83)], c: 2.4, t: .05, up: H }, { p: [3.45, 1.78, Z(.83) - 1.4], c: 1.0, t: .05, up: H }], mid);   // the stabilators
      const c = 20 * RAD; for (const sd of [1, -1]) surface(g, [{ p: [sd * .85, 2.4, Z(.6)], c: 3.0, t: .05, up: [Math.cos(c) * sd, -Math.sin(c), 0] }, { p: [sd * (.85 + 2.7 * Math.sin(c)), 2.4 + 2.7 * Math.cos(c), Z(.6) - 2.0], c: 1.2, t: .05, up: [Math.cos(c) * sd, -Math.sin(c), 0] }], s.accent || mid, { one: true });   // the canted twin tails
      nozzle(.45, 1.96, Z(1), .42, .6);
      gearH = 1.6; gear = [[0, Z(.21), .3, 1.1, .22], [1.6, Z(.58), .38, 1.45, .28], [-1.6, Z(.58), .38, 1.45, .28]];
      break;
    }
    case 'f15': {
      // v110.106: F-15E cues for the F-15 only (Starscream shares this model and keeps its own look): charcoal gray paint and a longer two-seat canopy
      const e = s.id === 'f15', hx = parseInt(col.slice(1), 16), pc = e ? '#' + [16, 8, 0].map(sh => Math.round(((hx >> sh) & 255) * .62).toString(16).padStart(2, '0')).join('') : col, ac = e ? pc : accent;
      loft(g, [[0, 2.1, .02, .02, 2, 2], [.06, 2.1, .35, .35, 2, 2], [.14, 2.15, .5, .5, 2.2, 2.2], [.22, 2.2, .56, .55, 2.5, 2.4], [.3, 2.15, .62, .55, 3, 2.5], [.46, 2.1, 1.5, .55, 6, 4], [.72, 2.1, 1.38, .5, 6, 4], [.9, 2.1, .95, .5, 4, 3], [1, 2.1, .85, .45, 3, 2.6]], z0, z1, pc, { capTail: '#2a2d31' });
      intake(.27, .5, 1.18, 1.95, .52, .66, 8, 8, pc);   // the big box intakes beside the cockpit
      if (e) {
        canopy(.13, .5, 2.68, .43, .5, '#16222c');   // the long tandem canopy
        for (const sd of [1, -1]) g.beam([sd * .43, 2.4, Z(.15)], [sd * .45, 2.4, Z(.49)], .03, dark, 6);   // canopy sill
        for (const t of [.19, .31]) g.beam([0, 2.68, Z(t)], [0, 3.17, Z(t)], .03, dark, 6);   // windscreen bow, and the bow between the seats
      } else canopy(.14, .42, 2.68, .43, .5);
      surface(g, [{ p: [1.3, 2.25, Z(.45)], c: 5.6, t: .05, up: H }, { p: [6.52, 2.2, Z(.45) - 5.1], c: 1.5, t: .04, up: H }], pc);
      surface(g, [{ p: [1.5, 2.1, Z(.84)], c: 2.7, t: .05, up: H }, { p: [4.3, 2.1, Z(.84) - 1.8], c: 1.1, t: .05, up: H }], pc);
      for (const sd of [1, -1]) surface(g, [{ p: [sd * 1.35, 2.55, Z(.7)], c: 3.3, t: .05, up: [sd, 0, 0] }, { p: [sd * 1.4, 5.55, Z(.7) - 2.4], c: 1.3, t: .05, up: [sd, 0, 0] }], ac, { one: true });
      if (s.accent2) for (const sd of [1, -1]) decal(g, [[sd * 3.2, 2.28, Z(.55)], [sd * 5.5, 2.24, Z(.66)], [sd * 5.5, 2.24, Z(.7)], [sd * 3.2, 2.28, Z(.62)]], s.accent2, [0, 1, 0]);
      nozzle(.5, 2.1, Z(1), .45, .7);
      gearH = 1.8; gear = [[0, Z(.25), .3, 1.25, .22], [1.4, Z(.55), .4, 1.6, .3], [-1.4, Z(.55), .4, 1.6, .3]];
      break;
    }
    case 'f22': {
      loft(g, [[0, 2.0, .02, .02, 2, 2], [.07, 2.0, .45, .3, 1.6, 1.6], [.16, 2.0, .7, .45, 1.7, 1.7], [.24, 2.05, .82, .5, 2, 1.8], [.36, 2.0, 1.5, .5, 2.6, 2.2], [.56, 2.0, 1.6, .5, 3, 2.4], [.8, 2.0, 1.4, .46, 3, 2.6], [.95, 2.0, 1.0, .4, 4, 3], [1, 2.0, .95, .38, 5, 4]], z0, z1, col, { capTail: '#2a2d31' });
      // v110.108: original F-22 look: subtle cool two-tone gray (darker radome, tails and stabilators), a readable tinted canopy with a frame, a dorsal spine and dark intake lips
      const hx = parseInt(col.slice(1), 16), tone = k => '#' + [16, 8, 0].map(sh => Math.round(((hx >> sh) & 255) * k).toString(16).padStart(2, '0')).join('');
      const deep = tone(.66), mid = tone(.84);
      loft(g, [[0, 2.0, .02, .02, 1.6, 1.6], [.35, 2.0, .26, .18, 1.6, 1.6], [1, 2.0, .56, .37, 1.7, 1.7]], z0, Z(.1), deep, { N: 16, capTail: null });   // the radome, a darker nose cone
      intake(.3, .5, 1.36, 1.86, .46, .56, 1.6, 1.6, deep);   // caret intakes, darker lips
      canopy(.12, .36, 2.52, .42, .46, '#16222c');
      for (const sd of [1, -1]) g.beam([sd * .41, 2.2, Z(.13)], [sd * .43, 2.2, Z(.35)], .03, dark, 6);   // canopy sill
      g.beam([0, 2.52, Z(.24)], [0, 2.8, Z(.24)], .03, dark, 6);   // canopy bow
      loft(g, [[0, 2.42, .1, .08, 2, 2], [.25, 2.44, .3, .16, 2.4, 2], [.7, 2.4, .32, .16, 2.4, 2], [1, 2.2, .12, .1, 2, 2]], Z(.34), Z(.86), mid, { N: 14, capNose: null });   // the dorsal spine behind the canopy
      surface(g, [{ p: [1.5, 2.05, Z(.42)], c: 7.0, t: .035, up: H }, { p: [6.78, 2.0, Z(.42) - 4.75], c: 1.5, t: .03, up: H }], mid);   // diamond wing
      surface(g, [{ p: [1.4, 2.0, Z(.86)], c: 3.0, t: .04, up: H }, { p: [3.9, 2.0, Z(.86) - 2.2], c: 1.1, t: .04, up: H }], deep);
      const c = 28 * RAD; for (const sd of [1, -1]) surface(g, [{ p: [sd * 1.3, 2.4, Z(.68)], c: 3.6, t: .045, up: [Math.cos(c) * sd, -Math.sin(c), 0] }, { p: [sd * (1.3 + 2.7 * Math.sin(c)), 2.4 + 2.7 * Math.cos(c), Z(.68) - 2.2], c: 1.3, t: .04, up: [Math.cos(c) * sd, -Math.sin(c), 0] }], deep, { one: true });
      for (const sd of [1, -1]) { g.box(sd * .55, 1.78, Z(1) - .35, 1.0, .45, .8, '#3b3f44'); g.box(sd * .55, 1.78, Z(1) - .76, .82, .3, .02, '#0d0f12'); }   // 2D nozzles
      gearH = 1.6; gear = [[0, Z(.22), .3, 1.15, .22], [1.6, Z(.56), .38, 1.5, .28], [-1.6, Z(.56), .38, 1.5, .28]];
      break;
    }
    case 'f35': {
      loft(g, [[0, 1.85, .02, .02, 2, 2], [.07, 1.85, .38, .3, 1.8, 1.8], [.15, 1.9, .6, .5, 2, 2], [.24, 1.95, .72, .6, 2.2, 2], [.4, 1.9, 1.25, .65, 2.8, 2.2], [.66, 1.9, 1.2, .65, 3, 2.4], [.86, 1.9, .85, .6, 2.6, 2.2], [.95, 1.85, .6, .55, 2, 2], [1, 1.85, .55, .5, 2, 2]], z0, z1, col, { capTail: '#2a2d31' });
      // v110.107: original F-35A look: subdued two-tone slate (darker radome, tails and stabilators), a readable tinted canopy with a frame, a dorsal spine and dark intake lips
      const hx = parseInt(col.slice(1), 16), tone = k => '#' + [16, 8, 0].map(sh => Math.round(((hx >> sh) & 255) * k).toString(16).padStart(2, '0')).join('');
      const deep = tone(.66), mid = tone(.84);
      loft(g, [[0, 1.85, .02, .02, 2, 2], [.35, 1.85, .2, .17, 1.8, 1.8], [1, 1.85, .34, .28, 1.8, 1.8]], z0, Z(.1), deep, { N: 16, capTail: null });   // the radome, a darker nose cone
      intake(.3, .45, 1.06, 1.76, .4, .5, 1.7, 1.7, deep);   // DSI intakes, darker lips
      canopy(.13, .33, 2.47, .4, .42, '#16222c');
      for (const sd of [1, -1]) g.beam([sd * .39, 2.16, Z(.14)], [sd * .41, 2.16, Z(.33)], .03, dark, 6);   // canopy sill
      g.beam([0, 2.47, Z(.23)], [0, 2.72, Z(.23)], .03, dark, 6);   // canopy bow
      loft(g, [[0, 2.38, .1, .08, 2, 2], [.25, 2.4, .3, .17, 2.4, 2], [.7, 2.34, .32, .17, 2.4, 2], [1, 2.15, .12, .1, 2, 2]], Z(.33), Z(.86), mid, { N: 14, capNose: null });   // the dorsal spine behind the canopy
      surface(g, [{ p: [1.3, 1.95, Z(.45)], c: 5.0, t: .04, up: H }, { p: [5.35, 1.95, Z(.45) - 2.73], c: 1.7, t: .035, up: H }], mid);
      surface(g, [{ p: [1.2, 1.9, Z(.87)], c: 2.4, t: .04, up: H }, { p: [3.3, 1.9, Z(.87) - 1.4], c: 1.0, t: .04, up: H }], deep);
      const c = 25 * RAD; for (const sd of [1, -1]) surface(g, [{ p: [sd * 1.0, 2.45, Z(.74)], c: 2.6, t: .045, up: [Math.cos(c) * sd, -Math.sin(c), 0] }, { p: [sd * (1.0 + 2.1 * Math.sin(c)), 2.45 + 2.1 * Math.cos(c), Z(.74) - 1.9], c: 1.0, t: .04, up: [Math.cos(c) * sd, -Math.sin(c), 0] }], deep, { one: true });
      nozzle(0, 1.85, Z(1), .55, .8);
      gearH = 1.5; gear = [[0, Z(.2), .3, 1.1, .22], [1.4, Z(.55), .38, 1.3, .28], [-1.4, Z(.55), .38, 1.3, .28]];
      break;
    }
    case 'a10': {
      const f = loft(g, [[0, 1.5, .12, .12, 2, 2], [.05, 1.5, .45, .45, 2.4, 2.4], [.14, 1.6, .7, .7, 2.6, 2.6], [.24, 1.66, .75, .75, 2.8, 2.6], [.46, 1.62, .74, .74, 2.6, 2.4], [.7, 1.7, .5, .55, 2.4, 2.4], [.9, 1.85, .3, .35, 2.2, 2.2], [1, 1.9, .2, .25, 2, 2]], z0, z1, col);
      // v110.105: original A-10 look: two-tone gray (lighter fuselage, darker wings, tails and nacelles), dark radome, tinted canopy with a frame
      const hx = parseInt(col.slice(1), 16), tone = k => '#' + [16, 8, 0].map(sh => Math.round(((hx >> sh) & 255) * k).toString(16).padStart(2, '0')).join('');
      const deep = tone(.62), mid = tone(.82);
      loft(g, [[0, 1.5, .12, .12, 2, 2], [.4, 1.5, .3, .3, 2.4, 2.4], [1, 1.5, .45, .45, 2.4, 2.4]], z0, Z(.05), deep, { N: 16, capTail: null });   // the radome, a darker nose cone
      canopy(.11, .27, 2.3, .46, .46, '#2b4254'); void f;
      for (const sd of [1, -1]) g.beam([sd * .43, 2.0, Z(.125)], [sd * .45, 2.0, Z(.255)], .03, dark, 6);   // canopy sill
      g.beam([0, 2.3, Z(.19)], [0, 2.78, Z(.19)], .03, dark, 6);   // canopy bow
      g.beam([0, 1.42, z0 - .1], [0, 1.42, z0 + 1.0], .09, '#2a2d31', 10);   // the gun
      surface(g, [{ p: [.6, 1.15, Z(.37)], c: 3.2, t: .16, up: H }, { p: [3.0, 1.15, Z(.37) - .15], c: 2.9, t: .15, up: H }, { p: [8.76, 1.6, Z(.37) - .5], c: 1.6, t: .12, up: H }], mid);   // straight thick wing, dihedral outboard
      for (const sd of [1, -1]) { loft(g, [[0, 2.62, .55, .55, 2, 2], [.2, 2.62, .64, .64, 2, 2], [.8, 2.62, .6, .6, 2, 2], [1, 2.62, .42, .42, 2, 2]], Z(.5), Z(.78), deep, { N: 16, x: sd * 1.35, capNose: '#0b0d10', capTail: '#202326' }); g.beam([sd * .9, 2.1, Z(.62)], [sd * 1.15, 2.4, Z(.62)], .12, mid, 6); }
      surface(g, [{ p: [0, 2.25, Z(.86)], c: 1.9, t: .08, up: H }, { p: [2.8, 2.25, Z(.86) - .2], c: 1.6, t: .08, up: H }], mid);   // the tailplane
      for (const sd of [1, -1]) surface(g, [{ p: [sd * 2.8, 1.5, Z(.84)], c: 2.0, t: .07, up: [sd, 0, 0] }, { p: [sd * 2.8, 4.25, Z(.84) - .3], c: 1.7, t: .07, up: [sd, 0, 0] }], mid, { one: true });   // the twin fins
      for (const sd of [1, -1]) loft(g, [[0, .95, .25, .3, 2, 4], [.3, .9, .32, .38, 2, 4], [1, .95, .2, .25, 2, 4]], Z(.33), Z(.5), col, { N: 12, x: sd * 2.4 });   // the main gear pods
      gearH = 1.2; gear = [[.35, Z(.1), .32, .95, .22], [2.4, Z(.42), .4, .7, .3], [-2.4, Z(.42), .4, .7, .3]];
      break;
    }
    case 'b727': {
      const R = 1.88, yc = 4.25, f = loft(g, [[0, 3.95, .06, .06, 2, 2], [.012, 4.0, .5, .42, 2, 2], [.035, 4.1, 1.0, .98, 2, 2], [.07, 4.19, 1.5, 1.52, 2, 2], [.11, 4.24, 1.8, 1.82, 2, 2], [.15, yc, R, R, 2, 2], [.74, yc, R, R, 2, 2], [.85, 4.5, 1.5, 1.55, 2, 2], [.95, 4.95, .9, .9, 2, 2], [1, 5.25, .36, .4, 2, 2]], z0, z1, col, { N: 24 });
      // cheat line and windows, flush: the windows are decals on the skin (not boxes standing out of it)
      const wy = yc + .38, wx = Math.sqrt(R * R - .38 * .38);
      for (const sd of [1, -1]) {
        const band = (y0, y1, c) => { const x = y => sd * Math.sqrt(R * R - (y - yc) ** 2); decal(g, [[x(y0), y0, Z(.12)], [x(y0), y0, Z(.74)], [x(y1), y1, Z(.74)], [x(y1), y1, Z(.12)]], c, [sd, ((y0 + y1) / 2 - yc) / R, 0]); };
        if (s.stripe) band(wy - .5, wy - .18, s.stripe); if (s.stripe2) band(wy - .52, wy - .44, s.stripe2);
        for (let z = Z(.13); z > Z(.73); z -= .51) { const oct = Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 8 * Math.PI * 2; return [sd * (wx + .004), wy + Math.sin(a) * .17, z + Math.cos(a) * .12]; }); decal(g, oct, '#1a2330', [sd, .2, 0]); }
        { const ST = [[.035, 4.1, 1.0, .98], [.07, 4.19, 1.5, 1.52], [.11, 4.24, 1.8, 1.82]], on = (t, th) => { const k = t < .07 ? 0 : 1, u = (t - ST[k][0]) / (ST[k + 1][0] - ST[k][0]), v = i => ST[k][i] + (ST[k + 1][i] - ST[k][i]) * u; return [sd * v(2) * Math.sin(th), v(1) + v(3) * Math.cos(th), Z(t)]; };   // windscreen glass on the skin
          decal(g, [on(.058, .06), on(.058, .62), on(.095, .62), on(.095, .06)], '#1a2330', [sd * .6, .8, .5]); }
      }
      const WG = [[1.6, 3.05, Z(.36), 8.2, .12], [6.0, 3.25, Z(.36) - 2.75, 5.2, .11], [16.45, 3.85, Z(.36) - 9.28, 1.8, .1]];
      surface(g, WG.map(([x, y, z, c, t]) => ({ p: [x, y, z], c, t, up: H })), col);   // swept wing with a crank
      // v110.108: flap panels and spoiler lines on the upper wing (flush decals)
      const wingAt = x => { const k = x < 6 ? 0 : 1, u = (x - WG[k][0]) / (WG[k + 1][0] - WG[k][0]), v = i => WG[k][i] + (WG[k + 1][i] - WG[k][i]) * u; return { y: v(1) + v(4) * v(3) / 2, z: v(2), c: v(3) }; };
      for (const sd of [1, -1]) for (const [x0, x1, f0, c] of [[2.6, 5.4, .68, '#a3abb4'], [5.6, 8.4, .66, '#a3abb4'], [3, 8.4, .1, '#6c747c'], [9.2, 16.2, .72, '#97a0a9']]) {
        const A = wingAt(x0), B = wingAt(x1);
        const P = [[x0, A, f0], [x1, B, f0], [x1, B, f0 === .1 ? .16 : 1], [x0, A, f0 === .1 ? .16 : 1]].map(([x, w, fr]) => [sd * x, w.y + .014, w.z - w.c * fr]);
        decal(g, P, c, [0, 1, 0]); }
      surface(g, [{ p: [0, 5.9, Z(.77)], c: 7.0, t: .1, up: [1, 0, 0] }, { p: [0, 10.3, Z(.77) - 6.6], c: 3.4, t: .1, up: [1, 0, 0] }], s.stripe || col, { one: true });   // the fin
      surface(g, [{ p: [.15, 10.4, Z(.77) - 6.4], c: 3.4, t: .08, up: H }, { p: [5.45, 10.45, Z(.77) - 10.1], c: 1.3, t: .07, up: H }], col);   // T-tail
      intake(.76, .86, 0, 6.25, .6, .5, 2.2, 2.2);   // the centre engine's S-duct on top
      for (const sd of [1, -1]) { loft(g, [[0, 4.95, .7, .7, 2, 2], [.15, 4.95, .78, .78, 2, 2], [.85, 4.95, .7, .7, 2, 2], [1, 4.95, .5, .5, 2, 2]], Z(.78), Z(.93), '#d9dcdf', { N: 16, x: sd * 2.75, capNose: '#0b0d10', capTail: '#202326' }); g.box(sd * 2.0, 4.95, Z(.86), .9, .35, 2.4, col); }
      nozzle(0, 5.25, Z(1), .5, .5);
      gearH = 3.0; gear = [[0, Z(.1), .45, 2.4, .3, true], [3.6, Z(.47), .55, 2.95, .35, true], [-3.6, Z(.47), .55, 2.95, .35, true]];
      break;
    }
    default: return null;
  }
  for (const [x, z, r, top, w, twin] of gear) wheel(gr, x, z, r, w, top, gearH, twin);
  return { geometry: g, gear: gr, gearH, cy: 2, fixedGear: fixed, shaped: true, prop, propAt, propR: .95 };
}
