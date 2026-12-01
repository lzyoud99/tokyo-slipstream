/* v110.75: traffic signals, airliners, the control tower, and the frames and trim of signs and the garage entrance (an
 * original set). Drawn only: the solid parts (signal poles, sign posts and panels, the jets' and tower's footprints) are
 * placed elsewhere and keep their sizes, so everything here stays inside them or above head height. Pure: no PlayCanvas.
 * g is a Geometry. Every function returns the number of triangles it drew. */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const centre = pts => pts.reduce((m, p) => m.map((v, i) => v + p[i] / pts.length), [0, 0, 0]);
const counted = (list, draw) => { const n = () => list.reduce((t, g) => t + g.indices.length, 0), before = n(); draw(); return (n() - before) / 3; };

/* a skin through rings of points, smooth round each ring; caps close the ends */
function tube(g, rings, color, { caps = true, look = null } = {}) {
  const n = rings[0].length, mids = rings.map(centre);
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, q = [rings[i - 1][j], rings[i - 1][k], rings[i][k], rings[i][j]], m = [mids[i - 1], mids[i - 1], mids[i], mids[i]];
    if (Math.hypot(...cross(sub(q[2], q[0]), sub(q[3], q[1]))) < 1e-9) continue;
    g.polygon(q, look ? look(i, j) : color, q.map((p, a) => { const d = sub(p, m[a]); return Math.hypot(...d) < 1e-6 ? unit(sub(centre(q), centre(m))) : unit(d); }));
  }
  if (caps) for (const [r, o] of [[0, 1], [rings.length - 1, rings.length - 2]]) { const nn = unit(sub(mids[r], mids[o])); g.polygon(rings[r], color, rings[r].map(() => nn)); }
}
const circle = (at, r, n, u, v) => Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2; return at.map((c, i) => c + (u[i] * Math.cos(a) + v[i] * Math.sin(a)) * r); });
const post = (g, x, z, list, color, n = 8) => tube(g, list.map(([y, r]) => circle([x, y, z], r, n, [1, 0, 0], [0, 0, 1])), color);

/* ---------- traffic signals. p: the pole, h: the head over the lane, H: the way traffic drives (the lamps face back) */
export const SIGNAL = { pole: .11, lampY: k => 5.5 - k * .36, lampR: .115 };
export function signalStand(g, [px, pz], [hx, hz], H) {
  const fx = Math.sin(H), fz = Math.cos(H), rx = -Math.cos(H), rz = Math.sin(H), dark = '#1d2124', steel = '#4a5157';
  return counted([g], () => {
    g.box(px, 0, pz, .4, .2, .4, '#8f8d88', '#a3a19b', H);
    post(g, px, pz, [[.2, SIGNAL.pole], [1, .1], [6.02, .075]], steel); post(g, px, pz, [[6.02, .09], [6.1, .05]], steel);
    g.beam([px, 5.72, pz], [(px + hx) / 2, 5.86, (pz + hz) / 2], .065, steel, 6); g.beam([(px + hx) / 2, 5.86, (pz + hz) / 2], [hx, 5.88, hz], .05, steel, 6);
    g.beam([px, 5.15, pz], [px + (hx - px) * .22, 5.76, pz + (hz - pz) * .22], .03, steel, 4);
    // the head: a backplate, the housing and its hanger
    g.box(hx + fx * .02, 4.52, hz + fz * .02, .58, 1.4, .04, '#14171a', '#14171a', H); g.box(hx, 4.65, hz, .36, 1.15, .24, dark, '#2d3236', H);
    g.beam([hx, 5.78, hz], [hx, 5.9, hz], .035, steel, 5);
    for (let k = 0; k < 3; k++) {
      const y = SIGNAL.lampY(k), at = d => [hx - fx * d, y, hz - fz * d], face = circle(at(.125), .13, 10, [rx, 0, rz], [0, 1, 0]);
      g.polygon(face, '#0d0f11', face.map(() => [-fx, 0, -fz]));
      // a hood over the top half of each lamp, seen from both sides
      for (let j = 0; j < 5; j++) {
        const a = j / 5 * Math.PI, b = (j + 1) / 5 * Math.PI, P = (t, d) => { const q = at(d); return [q[0] + rx * Math.cos(t) * .14, y + Math.sin(t) * .14, q[2] + rz * Math.cos(t) * .14]; };
        const q = [P(a, .12), P(b, .12), P(b, .29), P(a, .29)], m = (a + b) / 2, n = [rx * Math.cos(m), Math.sin(m), rz * Math.cos(m)];
        g.polygon(q, dark, q.map(() => n)); g.polygon(q, '#0a0c0d', q.map(() => n.map(v => -v)));
      }
    }
    // the pedestrian signal, above head height
    g.box(px - fx * .13, 2.55, pz - fz * .13, .26, .3, .14, dark, '#2d3236', H); g.box(px - fx * .205, 2.6, pz - fz * .205, .18, .19, .01, '#39424a', '#39424a', H);
  });
}
/* one lit lamp, a round lens just in front of its socket */
export function signalLamp(g, [hx, hz], H, k, color) {
  const fx = Math.sin(H), fz = Math.cos(H), face = circle([hx - fx * .14, SIGNAL.lampY(k), hz - fz * .14], SIGNAL.lampR, 12, [-Math.cos(H), 0, Math.sin(H)], [0, 1, 0]);
  return counted([g], () => g.polygon(face, color, face.map(() => [-fx, 0, -fz])));
}

/* ---------- an airliner. P(along, across, up) gives a world point; its nose is at +20 and its tail at -19, half span 15 */
export const JET = { nose: 20, tail: -19, half: 15, top: 11 };
export function airliner({ gloss, lit }, P, { body = '#e7ecee', tail = '#244c8a' } = {}) {
  return counted([gloss, lit], () => {
    const N = 14, ring = (a, r, up = 3.4, w = 1) => Array.from({ length: N }, (_, k) => { const t = k / N * Math.PI * 2; return P(a, Math.cos(t) * r * w, up + Math.sin(t) * r); });
    const spec = [[-19, .12, 4.75], [-17, .55, 4.4], [-13, 1.35, 3.85], [-9, 1.9, 3.5], [-6, 2, 3.4], [11, 2, 3.4], [14.5, 1.9, 3.32], [17, 1.5, 3.12], [19, .85, 2.92], [19.8, .3, 2.84], [20, .04, 2.82]];
    tube(gloss, spec.map(([a, r, y]) => ring(a, r, y)), body);
    // a wing, tail wing or fin: four corners at the root and tip, with some thickness (th) along `up`
    const blade = (root, tip, th, color, up) => {
      const lift = (p, d) => P(p[0] + up[0] * d, p[1] + up[1] * d, p[2] + up[2] * d), mid = ([a, b]) => a.map((v, i) => v * .62 + b[i] * .38);
      const section = ([f, r], d) => [P(...f), lift(mid([f, r]), d), P(...r), lift(mid([f, r]), -d)];
      tube(gloss, [section(root, th), section(tip, th * .4)], color);
    };
    for (const s of [-1, 1]) {
      blade([[4, s * 1.5, 2.7], [-4.6, s * 1.5, 2.7]], [[-5.6, s * 14.6, 3.55], [-8.2, s * 14.6, 3.55]], .3, body, [0, 0, 1]);
      blade([[-5.9, s * 14.55, 3.5], [-8.1, s * 14.55, 3.5]], [[-7.6, s * 14.95, 5], [-8.7, s * 14.95, 5]], .08, tail, [0, 1, 0]);
      blade([[-14.2, s * .8, 4.4], [-17.2, s * .5, 4.4]], [[-16.9, s * 5.6, 4.75], [-18.4, s * 5.6, 4.75]], .12, body, [0, 0, 1]);
      // engine, where the map makes it solid (a 2 m wide strip 7 m out, from -1.5 to 4 m along; grove-raster.mjs): a rounded cowl with a dark intake, on its pylon
      const at = (a, r) => Array.from({ length: 10 }, (_, k) => { const t = k / 10 * Math.PI * 2; return P(a, s * 7 + Math.cos(t) * r, 2 + Math.sin(t) * r); });
      tube(gloss, [at(-1, .5), at(0, .78), at(1.6, .9), at(3, .88), at(3.48, .78)], '#c3cad0'); const fan = at(3.5, .7); lit.polygon(fan, '#14181b', fan.map(() => unit(sub(P(1, 0, 0), P(0, 0, 0)))));
      blade([[2, s * 7, 2.7], [-.8, s * 7, 2.7]], [[.6, s * 7, 3.1], [-2, s * 7, 3.1]], .1, '#b5bcc2', [0, 1, 0]);
      // cabin windows, the doors and the flight deck's windows
      for (let a = -8; a <= 11; a += 1.05) { const q = [[a, 3.85], [a + .42, 3.85], [a + .42, 4.35], [a, 4.35]].map(([u, y]) => P(u, s * (Math.sqrt(Math.max(0, 4 - (y - 3.4) ** 2)) + .03), y)); lit.polygon(q, '#26323c', q.map(() => unit(sub(P(0, s, 0), P(0, 0, 0))))); }
      for (const a of [-9, 12.1]) { const q = [[a, 2.6], [a + .7, 2.6], [a + .7, 4.4], [a, 4.4]].map(([u, y]) => P(u, s * (Math.sqrt(Math.max(0, 3.75 - (y - 3.4) ** 2)) + .06), y)); lit.polygon(q, '#aab3ba', q.map(() => unit(sub(P(0, s, 0), P(0, 0, 0))))); }
      const pane = [P(15.5, s * 1.18, 4.62), P(17.15, s * .16, 4.44), P(17.75, s * .16, 4.02), P(16.1, s * 1.5, 4.08)]; lit.polygon(pane, '#1a242c', pane.map(() => unit(sub(P(1, s * .6, 1), P(0, 0, 0)))));
      // main wheels, inside the solid body (2.1 m either side)
      lit.beam(P(-2.6, s * 1.55, 2.5), P(-2.6, s * 1.55, .55), .12, '#7c858c', 5); for (const e of [-.3, .3]) lit.beam(P(-2.6, s * 1.55 + e - .12, .55), P(-2.6, s * 1.55 + e + .12, .55), .55, '#1b1e21', 10);
    }
    blade([[-12.2, 0, 5], [-17.9, 0, 4.9]], [[-16.4, 0, 10.9], [-18.8, 0, 10.9]], .16, tail, [0, 1, 0]);
    lit.beam(P(13, 0, 1.6), P(13, 0, .4), .1, '#7c858c', 5); for (const e of [-.22, .22]) lit.beam(P(13, e - .08, .4), P(13, e + .08, .4), .4, '#1b1e21', 10);
  });
}

/* ---------- the control tower (the page makes its shaft solid: TOWER) */
export const TOWER = { radius: 2.2, height: 34 };
export function controlTower({ lit, gloss }, x, z) {
  return counted([lit, gloss], () => {
    const ring = (y, r, n = 12) => circle([x, y, z], r, n, [1, 0, 0], [0, 0, 1]);
    tube(lit, [ring(0, 2.2), ring(1, 2.1), ring(26, 1.75), ring(30, 2.3), ring(33.6, 4.6)], '#d9dcd6'); tube(lit, [ring(33.6, 5), ring(34.1, 5)], '#b9beba');
    for (const y of [8, 16, 24]) tube(lit, [ring(y, 2.12), ring(y + .35, 2.12)], '#aeb4b0');
    tube(gloss, [ring(34.6, 4.1), ring(38, 5)], '#30495a', { look: (i, j) => j % 2 ? '#30495a' : '#3a5669' });
    tube(lit, [ring(34.1, 4.25), ring(34.6, 4.25)], '#8f9692'); tube(lit, [ring(38, 5.35), ring(38.7, 5.35), ring(39.4, 3)], '#c9ccc6');
    const low = ring(34.6, 4.16), high = ring(38, 5.06), rail = ring(35.05, 4.92); low.forEach((p, k) => { lit.beam(p, high[k], .07, '#e6e9e5', 4); lit.beam([rail[k][0], 34.1, rail[k][2]], rail[k], .03, '#6f7772', 4); lit.beam(rail[k], rail[(k + 1) % rail.length], .03, '#6f7772', 4); });
    lit.beam([x, 39.4, z], [x, 45, z], .09, '#8d9591', 5); lit.beam([x + 1.4, 39.2, z], [x + 1.4, 42.5, z], .06, '#8d9591', 4);
    lit.box(x - 1.5, 39.3, z, .5, 1.1, .5, '#b9beba'); lit.box(x - 1.5, 40.4, z, 2.8, .7, .25, '#c03a3a', '#d9dcd6', .6);
  });
}

/* ---------- a sign's frame, the ribs behind it and lamps along its top. The panel (w x h, middle at height y) is solid and
 * .12 m thick; nothing here is thicker than that below head height. a(u, v): along the panel, then out from its front. y counts from the same level as `ground` */
export function signFrame(g, a, y, w, h, { back = true, lamps = true, ground = 0 } = {}) {
  return counted([g], () => {
    const W = w / 2, H = h / 2, P = (u, up, v = 0) => { const [x, z] = a(u, v); return [x, y + up, z]; };
    for (const up of [-H, H]) g.beam(P(-W, up), P(W, up), .05, '#565d62', 4);
    for (const u of [-W, W]) g.beam(P(u, -H), P(u, H), .05, '#565d62', 4);
    if (back && y - H - ground > 2.2) for (let k = 1, n = Math.max(2, Math.round(w / 2)); k < n; k++) g.beam(P(-W + w * k / n, -H + .05, -.09), P(-W + w * k / n, H - .05, -.09), .04, '#6d757a', 4);
    if (lamps && y + H - ground > 2.6) for (let k = 0, n = Math.max(1, Math.round(w / 3)); k < n; k++) { const u = -W + w * (k + .5) / n; g.beam(P(u, H), P(u, H + .22, .5), .02, '#565d62', 4); g.beam(P(u - .18, H + .2, .5), P(u + .18, H + .2, .5), .055, '#2f3539', 6); }
  });
}

/* ---------- trim round the garage entrance. P(across, up, out from the wall); W x H is the opening, D its depth */
export function garageTrim(g, lit, P, { W, H, D, out }) {
  return counted([g, lit], () => {
    const quad = (target, pts, color, n = out) => target.polygon(pts, color, pts.map(() => n)), F = D + .012;
    for (const s of [-1, 1]) {
      const a = s * (W / 2 + .04), b = s * (W / 2 + .46);
      // black and yellow edges up to 1.2 m, two joints in the concrete, and a lamp above head height
      for (let k = 0; k < 6; k++) quad(g, [P(a, k * .2, F), P(b, k * .2, F), P(b, k * .2 + .2, F), P(a, k * .2 + .2, F)], k % 2 ? '#1b1e21' : '#f0c02c');
      for (const y of [1.9, 2.9]) quad(g, [P(a, y, F), P(b, y, F), P(b, y + .03, F), P(a, y + .03, F)], '#a3a8a3');
      const m = s * (W / 2 + .25); quad(lit, [P(m - .09, 2.45, F + .06), P(m + .09, 2.45, F + .06), P(m + .09, 2.75, F + .06), P(m - .09, 2.75, F + .06)], '#fff0c4');
      for (const [u, v] of [[m - .11, m - .09], [m + .09, m + .11]]) quad(g, [P(u, 2.42, F + .06), P(v, 2.42, F + .06), P(v, 2.78, F + .06), P(u, 2.78, F + .06)], '#2f3539');
    }
    // the canopy's edge: a metal strip, a line of light and the opening's height limit in plain bars
    quad(g, [P(-W / 2 - .5, H + .38, F), P(W / 2 + .5, H + .38, F), P(W / 2 + .5, H + .5, F), P(-W / 2 - .5, H + .5, F)], '#59616a');
    quad(lit, [P(-W / 2, H + .06, F), P(W / 2, H + .06, F), P(W / 2, H + .12, F), P(-W / 2, H + .12, F)], '#ffe2a0');
    for (let k = 0; k < 12; k++) if (k % 2) quad(g, [P(-W / 2 + k * W / 12, H + .16, F), P(-W / 2 + (k + 1) * W / 12, H + .16, F), P(-W / 2 + (k + 1) * W / 12, H + .3, F), P(-W / 2 + k * W / 12, H + .3, F)], '#f0c02c');
  });
}
