/* v110.76: roadside and waterfront pieces (an original set): course pylons, tyres, cones, light palms, road lamps, gantry
 * trusses and plain distant buildings for I-95, the thatch of a palapa, the yacht club's lantern and a small sailboat hull.
 * Drawn only: what is solid is placed elsewhere at its old size, and these keep inside it (a pylon's .14 m, a tyre stack's
 * .4 m, a gantry leg's radius). Light on purpose: the endless I-95 draws its 1500 m tile four times. Pure: no PlayCanvas.
 * Every function returns the number of triangles it drew. */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const counted = (g, draw) => { const before = g.indices.length; draw(); return (g.indices.length - before) / 3; };
const ring = (x, y, z, r, n = 8) => Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * Math.PI * 2) * r, y, z + Math.sin(k / n * Math.PI * 2) * r]);
/* an upright shape through [height, radius, colour of the part above it] */
function turned(g, x, y, z, list, n = 8) {
  for (let i = 1; i < list.length; i++) {
    const [y0, r0, color] = list[i - 1], [y1, r1] = list[i], a = ring(x, y + y0, z, r0, n), b = ring(x, y + y1, z, r1, n), slope = y1 === y0 ? Math.sign(r0 - r1) * 9 : (r0 - r1) / (y1 - y0);
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, N = q => unit([Math.cos(q / n * Math.PI * 2), slope, Math.sin(q / n * Math.PI * 2)]);
      if (r1 < 1e-4) g.polygon([a[k], a[j], b[k]], color, [N(k), N(j), N(k + .5)]); else if (r0 > 1e-4) g.polygon([a[k], a[j], b[j], b[k]], color, [N(k), N(j), N(j), N(k)]);
    }
  }
}

/* a course pylon, nowhere wider than its solid .14 m */
export const PYLON = .14;
export const pylon = (g, x, y, z, h = 1.15) => counted(g, () => {
  const o = '#ff6a1a', w = '#f6f6f2';
  turned(g, x, y, z, [[-.05, PYLON, '#26292c'], [.07, PYLON, o], [.1, .125, o], [h * .42, .112, w], [h * .56, .106, o], [h * .72, .1, w], [h * .86, .095, o], [h, .088, '#26292c'], [h + .06, .06, '#26292c'], [h + .06, 0, o]], 10);
});
/* a traffic cone on a square foot */
export const cone = (g, x, z, h = .76) => counted(g, () => {
  g.box(x, 0, z, .42, .04, .42, '#202224'); turned(g, x, 0, z, [[.04, .17, '#ee6a1f'], [h * .45, .115, '#f6f6f2'], [h * .65, .085, '#ee6a1f'], [h, .035, '#ee6a1f'], [h, 0, '#ee6a1f']], 8);
});
/* one tyre lying flat: rounded outside, a hole down the middle. r is its full radius */
export const tyre = (g, x, y, z, r = .38, h = .28, color = '#1f2123') => counted(g, () =>
  turned(g, x, y, z, [[0, r * .56, color], [0, r * .86, color], [h * .22, r, color], [h * .78, r, color], [h, r * .86, color], [h, r * .56, '#101113'], [0, r * .56, color]], 12));

/* a palm for the far roadside: a bent trunk and eight folded fronds that droop. Both sides of each frond are drawn */
export const roadPalm = (g, x, z, H, seed = 0) => counted(g, () => {
  const lean = (seed % 5 - 2) * .22, turn = seed % 7, mid = [x + lean * .3, H * .5, z], top = [x + lean, H, z];
  g.beam([x, 0, z], mid, .2, '#8f7a5c', 5); g.beam(mid, top, .15, '#9b8766', 5); g.beam([top[0], H - .1, z], [top[0], H + .35, z], .17, '#7f9a52', 5);
  for (let f = 0; f < 8; f++) {
    const a = (f + turn * .13) / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), L = 2.9 + (seed + f) % 3 * .25, P = (d, up, w = 0) => [top[0] + c * d - s * w, H + .25 + up, z + s * d + c * w];
    const color = f % 2 ? '#2f7a36' : '#3f8c3c', rib = [P(0, 0), P(L * .5, .42), P(L, -.85)];
    for (const side of [-1, 1]) for (const q of [[rib[0], P(L * .45, .16, side * .42), rib[1]], [rib[1], P(L * .45, .16, side * .42), rib[2]]]) {
      const n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), u = n[1] < 0 ? n.map(v => -v) : n;
      g.polygon(q, color, [u, u, u]); g.polygon(q, '#25602c', [u, u, u].map(v => v.map(k => -k)));
    }
  }
});

/* a road lamp: a pole from y0 to H, a curved arm of `reach` along (dx, dz), and the head. glow gets the lens */
export function roadLamp(g, glow, x, z, { y0 = 0, H = 10, reach = 3, dx = -1, dz = 0, radius = .12 } = {}) {
  const at = (d, y) => [x + dx * d, y, z + dz * d], heading = Math.atan2(dx, dz), steel = '#8a9096';
  return counted(g, () => {
    turned(g, x, 0, z, [[y0, radius, steel], [y0 + 1.2, radius * .82, steel], [H, radius * .55, steel], [H, 0, steel]], 7);
    g.beam(at(0, H - .5), at(reach * .4, H + .15), .055, steel, 5); g.beam(at(reach * .4, H + .15), at(reach, H + .25), .045, steel, 5);
    g.box(...at(reach + .25, H + .16), .34, .13, .95, '#555c62', '#6a7278', heading);
  }) + counted(glow, () => glow.box(...at(reach + .28, H + .12), .26, .05, .7, '#fff3d0', '#fff3d0', heading));
}

/* a box truss between two points at the same height (a gantry's crossbar): four chords, posts and diagonals */
export const truss = (g, a, b, size = .5, color = '#6c7378') => counted(g, () => {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / 2.2)), f = [(b[0] - a[0]) / L, (b[2] - a[2]) / L], S = size / 2;
  const P = (t, up, out) => [a[0] + (b[0] - a[0]) * t - f[1] * out * S, a[1] + up * S, a[2] + (b[2] - a[2]) * t + f[0] * out * S];
  for (const up of [-1, 1]) for (const out of [-1, 1]) g.beam(P(0, up, out), P(1, up, out), .05, color, 4);
  for (let k = 0; k <= n; k++) for (const out of [-1, 1]) { g.beam(P(k / n, -1, out), P(k / n, 1, out), .03, color, 3); if (k < n) g.beam(P(k / n, k % 2 ? 1 : -1, out), P((k + 1) / n, k % 2 ? -1 : 1, out), .025, color, 3); }
});

/* a plain building seen from the motorway: its body, a window band on every floor on all four sides, a parapet and roof units */
export const farBlock = (g, x, z, w, h, d, wall, seed = 0) => counted(g, () => {
  g.box(x, 0, z, w, h, d, wall, '#9a9a94'); g.box(x, 0, z, w + .3, .7, d + .3, '#8b8780');
  const floors = Math.max(1, Math.floor((h - 1) / 3.4)), glass = ['#5b7f9c', '#6b8ea8', '#547389'][seed % 3];
  for (let k = 0; k < floors; k++) {
    const y0 = 1.4 + k * 3.4, y1 = Math.min(h - .5, y0 + 1.5); if (y1 - y0 < .5) continue;
    for (const [nx, nz, half, out] of [[0, 1, w / 2 - .8, d / 2 + .04], [0, -1, w / 2 - .8, d / 2 + .04], [1, 0, d / 2 - .8, w / 2 + .04], [-1, 0, d / 2 - .8, w / 2 + .04]]) {
      const P = (u, y) => nx ? [x + nx * out, y, z + u] : [x + u, y, z + nz * out], q = [P(-half, y0), P(half, y0), P(half, y1), P(-half, y1)]; g.polygon(q, glass, q.map(() => [nx, 0, nz]));
    }
  }
  for (const s of [-1, 1]) { g.box(x + s * (w / 2 - .15), h, z, .3, .6, d, wall); g.box(x, h, z + s * (d / 2 - .15), w, .6, .3, wall); }
  for (let k = 0; k < 2 + seed % 3; k++) g.box(x + ((seed * 7 + k * 13) % 10 / 10 - .45) * w * .6, h, z + ((seed * 3 + k * 17) % 10 / 10 - .45) * d * .6, 2.2, 1.2, 1.6, '#b4babd', '#c9cdcf');
});

/* layered thatch over a palapa's own roof (rim radius r at height `eave`, peak at h), with its rafters and a tied cap */
export const thatch = (g, x, z, r, eave, h) => counted(g, () => {
  const N = 16, at = t => eave + (h - eave) * t, rad = t => r * (1 - t);
  // each layer overlaps the one below, with a ragged lower edge
  for (const [k, [t0, t1]] of [[0, .36], [.3, .68], [.6, .96]].entries()) for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, am = (a0 + a1) / 2, P = (a, t, out) => [x + Math.cos(a) * (rad(t) + out), at(t) + .16 + out * .2, z + Math.sin(a) * (rad(t) + out)];
    const q = [P(a0, t0, .22), P(a1, t0, .22), P(a1, t1, .05), P(a0, t1, .05)], n = unit([Math.cos(am) * (h - eave), r, Math.sin(am) * (h - eave)]), color = ['#b08d55', '#a5824b', '#b8965d'][(i + k) % 3];
    g.polygon(q, color, q.map(() => n));
    const tip = P(am, t0, .3); tip[1] -= .3 + (i * 7 % 3) * .06; const t = [q[0], tip, q[1]], side = [Math.cos(am), 0, Math.sin(am)]; g.polygon(t, '#8e6c3c', t.map(() => side)); g.polygon(t, '#5e4529', t.map(() => side.map(v => -v)));
  }
  turned(g, x, 0, z, [[h - .12, .42, '#7a5a34'], [h + .12, .34, '#9c7a45'], [h + .5, .08, '#9c7a45'], [h + .5, 0, '#9c7a45']], 8);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beam([x + Math.cos(a) * r * .96, eave - .02, z + Math.sin(a) * r * .96], [x + Math.cos(a) * .2, h - .42, z + Math.sin(a) * .2], .05, '#6b4a30', 4); }
});

/* a small lantern tower for a roof: louvred sides, a pyramid roof and a weather vane */
export const lantern = (g, x, y, z, size = 1.8, wall = '#f8f4ea', roof = '#b8613f') => counted(g, () => {
  const S = size / 2; g.box(x, y, z, size, 1.7, size, wall, wall); g.box(x, y + 1.7, z, size + .4, .12, size + .4, '#ffffff');
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 0; k < 4; k++) {
    const P = (u, up) => [x + nx * (S + .02) + nz * u, y + up, z + nz * (S + .02) + nx * u], q = [P(-S * .6, .4 + k * .28), P(S * .6, .4 + k * .28), P(S * .6, .58 + k * .28), P(-S * .6, .58 + k * .28)]; g.polygon(q, '#6f8b92', q.map(() => [nx, 0, nz]));
  }
  const E = S + .3, base = [[-E, -E], [E, -E], [E, E], [-E, E]].map(([a, b]) => [x + a, y + 1.82, z + b]), peak = [x, y + 3, z];
  base.forEach((p, k) => { const q = [p, base[(k + 1) % 4], peak], n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), u = n[1] < 0 ? n.map(v => -v) : n; g.polygon(q, roof, [u, u, u]); });
  g.beam(peak, [x, y + 4.1, z], .035, '#3c4247', 4); g.beam([x - .5, y + 3.75, z], [x + .6, y + 3.75, z], .025, '#3c4247', 4); g.box(x - .45, y + 3.65, z, .3, .2, .02, '#3c4247');
});

/* a dinghy's hull on its trailer, inside the solid 1.7 x 5.2 x 1.5 m box, with its mast and boom */
export const dinghy = (g, x, z, heading) => counted(g, () => {
  const c = Math.cos(heading), s = Math.sin(heading), P = (u, y, v) => [x + c * u + s * v, y, z - s * u + c * v];
  g.loft([-2.4, -1.4, .6, 1.7, 2.5], [[.38, .74, .62, 1.2], [.42, .82, .56, 1.22], [.36, .8, .56, 1.28], [.2, .52, .66, 1.36], [.02, .05, 1, 1.45]], '#f7f7f4', '#e4e0d4', (a, b, d) => P(a, b, d));
  g.loft([-2.1, -.2], [[.5, .5, 1.205, 1.225], [.55, .55, 1.215, 1.235]], '#9aa7ae', '#b7c1c6', (a, b, d) => P(a, b, d));
  g.loft([-1.9, 1.1], [[.4, .42, .56, .6], [.36, .38, .56, .6]], '#24486f', '#24486f', (a, b, d) => P(a, b, d));
  // the trailer: two rails, two crossbars, an axle with wheels, and the hitch
  for (const u of [-.5, .5]) g.beam(P(u, .42, -2.2), P(u * .5, .42, 1.8), .04, '#8b9297', 4);
  for (const v of [-1.5, .9]) g.beam(P(-.55, .48, v), P(.55, .48, v), .035, '#8b9297', 4);
  g.beam(P(-.8, .3, -.6), P(.8, .3, -.6), .035, '#5d646a', 4); for (const u of [-.78, .66]) g.beam(P(u, .3, -.6), P(u + .12, .3, -.6), .3, '#1b1e21', 10); g.beam(P(0, .42, 1.6), P(0, .42, 2.55), .04, '#8b9297', 4);
  g.beam(P(0, 1.3, .5), P(0, 8.5, .5), .05, '#c9cdd0', 5); g.beam(P(0, 2, .5), P(0, 1.95, -2), .04, '#c9cdd0', 4); g.beam(P(0, 2.08, .4), P(0, 2.03, -1.9), .09, '#2f6f9a', 6);
});

/* the working parts of the garage's two-post lift (x: between the posts, z: the middle; posts at z +/- 1.6, arms inwards) */
export const liftDetails = (g, x, z) => counted(g, () => {
  for (const s of [-1, 1]) {
    const pz = z + s * 1.6; g.box(x, .2, pz - s * .2, .4, .6, .16, '#8d2a20', '#a5382c'); g.box(x + .2, 1.2, pz, .08, .5, .22, '#2b3036'); g.box(x + .245, 1.5, pz, .02, .08, .1, '#3ddc84'); g.box(x + .245, 1.35, pz, .02, .08, .1, '#e23b30');
    g.beam([x - .13, .1, pz - s * .12], [x - .13, 2.8, pz - s * .12], .02, '#c9ced2', 4);
    for (const a of [-1, 1]) { g.beam([x + a * .7, .36, pz - s * 1.05], [x + a * .7, .44, pz - s * 1.05], .09, '#1b1e21', 8); for (const b of [-1, 1]) g.beam([x + a * .28, .04, pz + b * .26], [x + a * .28, .09, pz + b * .26], .03, '#c9ced2', 6); }
  }
  for (const s of [-1, 1]) g.beam([x + s * .06, 2.86, z - 1.5], [x + s * .06, 2.86, z + 1.5], .02, '#2b3036', 4);
});
