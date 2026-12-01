/* v110.68: the parts that finish a building (an original set, shared by every mapped footprint): parapets, what stands on a
 * roof, the front entrance, and the trim that suits each kind. grove-buildings.mjs calls these with
 *   t.trim   the lit geometry they are drawn into (box, beam, ellipsoid, polygon)
 * They are drawn only: nothing here is solid. At street level nothing stands more than .35 m out from a wall except low
 * steps; canopies, lamps and signs are above head height. Pure: no PlayCanvas. */

export function inside(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
const areaOf = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
/* a small repeatable random sequence, so a building always looks the same */
export function sequence(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')).join(''); };

/* a parapet wall round a flat roof: its inner face and coping (the outer face is the building's own wall or band) */
export function parapet(t, ring, inner, y, height, color, outer = true) {
  if (!inner) return;
  const n = ring.length, quad = (p, c, nn) => t.trim.polygon(p, c, [nn, nn, nn, nn]), top = y + height;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = ring[i], b = ring[j], c = inner[j], d = inner[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (nx * (a[0] - d[0]) + nz * (a[1] - d[1]) < 0) { nx = -nx; nz = -nz; }   // outward
    if (outer) quad([[a[0], y, a[1]], [b[0], y, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]], color, [nx, 0, nz]);
    quad([[c[0], y, c[1]], [d[0], y, d[1]], [d[0], top, d[1]], [c[0], top, c[1]]], shade(color, .86), [-nx, 0, -nz]);
    quad([[a[0], top, a[1]], [b[0], top, b[1]], [c[0], top, c[1]], [d[0], top, d[1]]], shade(color, 1.05), [0, 1, 0]);
  }
}

/* what stands on a flat roof, kept inside `ring` with room to spare and clear of the `avoid` outlines (a tower or pavilion
 * standing on the same roof). garden: raised beds and benches instead of machinery. Returns how many things were placed. */
export function rooftop(t, ring, y, { kind, seed, floors = 1, avoid = [], garden = false }) {
  const area = areaOf(ring); if (area < 90) return 0;
  const g = t.trim, rnd = sequence(seed ^ 0x5bd1), long = ring.reduce((m, a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > m.l ? { l, dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l } : m; }, { l: 0, dx: 1, dz: 0 });
  // u runs along the longest wall, v across it; the boxes are turned to match
  const { dx, dz } = long, head = Math.atan2(-dz, dx), xs = ring.map(p => p[0] * dx + p[1] * dz), zs = ring.map(p => -p[0] * dz + p[1] * dx);
  const u0 = Math.min(...xs), u1 = Math.max(...xs), v0 = Math.min(...zs), v1 = Math.max(...zs), at = (u, v) => [u * dx - v * dz, u * dz + v * dx], taken = [];
  const box = (u, v, up, w, h, d, c, top = c) => { const [x, z] = at(u, v); g.box(x, y + up, z, w, h, d, c, top, head); };
  const rod = (u, v, a, b, r, c, n = 8) => { const [x, z] = at(u, v); g.beam([x, y + a, z], [x, y + b, z], r, c, n); };
  const spot = (w, d, gap = 1.1) => {
    for (let k = 0; k < 24; k++) {
      const u = u0 + (u1 - u0) * rnd(), v = v0 + (v1 - v0) * rnd(), W = w / 2, D = d / 2;
      if (taken.some(q => Math.abs(q[0] - u) < q[2] + W + .5 && Math.abs(q[1] - v) < q[3] + D + .5)) continue;
      let ok = !ring.some((_, i) => Math.abs(xs[i] - u) < W + gap && Math.abs(zs[i] - v) < D + gap);   // no corner of the roof under it
      for (const a of [-1, -.5, 0, .5, 1]) for (const b of [-1, 0, 1]) { const p = at(u + a * (W + gap), v + b * (D + gap)); if (!inside(ring, ...p) || avoid.some(q => inside(q, ...p))) ok = false; }
      if (avoid.some(q => q.some(([x, z]) => Math.abs(x * dx + z * dz - u) < W + gap && Math.abs(-x * dz + z * dx - v) < D + gap))) ok = false;
      if (ok) { taken.push([u, v, W, D]); return [u, v]; }
    }
    return null;
  };
  let placed = 0; const put = (w, d, draw) => { const p = spot(w, d); if (p) { draw(...p); placed++; } return p; };
  const metal = ['#b4babd', '#a9b0b4', '#c0c4c4'][seed % 3];
  const unit = (u, v, w = 1.9, d = 1.3) => {                          // an air conditioner on rails, with a fan and louvres
    box(u, v, 0, w - .3, .16, d - .3, '#4d5459'); box(u, v, .14, w, 1.05, d, metal, shade(metal, 1.1)); box(u, v, .34, w * .82, .6, d + .03, '#6f777c');
    for (const e of w > 2.2 ? [-.25, .25] : [0]) rod(u + e * w, v, 1.19, 1.26, Math.min(.46, d * .36), '#343a3f', 8);
  };
  if (garden) {
    for (let k = 0, n = Math.min(22, 2 + area / 160 | 0); k < n; k++) put(3.4, 1.5, (u, v) => {
      box(u, v, 0, 3.2, .5, 1.3, '#c9c2b4', '#4d3d30');
      for (const q of [-1, 0, 1]) { const [x, z] = at(u + q, v); g.ellipsoid(x, y + .7, z, .62, .42 + rnd() * .3, .55, (q + k) % 2 ? '#3f7d3a' : '#5d9448', 5, 3); }
    });
    for (let k = 0; k < 3; k++) put(1.9, .6, (u, v) => { box(u, v, .4, 1.8, .07, .5, '#a5754f'); for (const q of [-.7, .7]) box(u + q, v, 0, .08, .4, .44, '#3c4247'); });
    return placed;
  }
  const tall = floors > 5, big = area > 1300 ? 2 : 1;
  if (area > 260) put(3.4, 2.8, (u, v) => {                           // the stair housing, with its door and lamp
    const c = kind === 'deco' || kind === 'shop' ? '#e6ddcf' : '#d9dbd9'; box(u, v, 0, 3.2, 2.6, 2.6, c, shade(c, .92)); box(u, v, 2.6, 3.5, .14, 2.9, shade(c, .8), shade(c, 1.04));
    box(u - .5, v + 1.31, .05, 1.0, 2.05, .05, '#56646c');
  });
  const n = Math.max(1, Math.min(5 * big, Math.round(area / 260)));
  for (let k = 0; k < n; k++) { const wide = rnd() < .45 && area > 400; put(wide ? 3.0 : 2.1, wide ? 1.8 : 1.6, (u, v) => unit(u, v, wide ? 2.8 : 1.9, wide ? 1.6 : 1.3)); }
  for (let k = 0; k < (area > 420 ? big : 0); k++) put(7.2, 1.0, (u, v) => {                           // a run of duct on feet, turning down into the roof
    box(u, v, .42, 6.2, .56, .62, '#aeb4b7', '#bfc5c8'); for (const q of [-1.8, 0, 1.8]) box(u + q, v, 0, .1, 1.03, .72, '#858e93'); box(u + 3.2, v, 0, .62, 1.0, .64, '#aeb4b7', '#bfc5c8');
  });
  if (kind !== 'condo' && area > 500 && seed % 3 !== 1) for (let k = 0; k < big; k++) put(5.4, 3.6, (u, v) => {   // rows of solar panels, tilted to one side
    for (let r = -1; r <= 1; r++) for (let q = 0; q < 4; q++) {
      const a = u - 2.6 + q * 1.32, b = a + 1.26, va = v + r * 1.2 - .46, vb = v + r * 1.2 + .46, P = (U, V, h) => { const [x, z] = at(U, V); return [x, y + h, z]; }, l = Math.hypot(.5, .92), nn = [dz * .5 / l, .92 / l, -dx * .5 / l];
      g.polygon([P(a, va, .25), P(a, vb, .75), P(b, vb, .75), P(b, va, .25)], q % 2 ? '#27425f' : '#2c4a6b', [nn, nn, nn, nn]); g.polygon([P(b, vb, 0), P(b, vb, .74), P(a, vb, .74), P(a, vb, 0)], '#8e979c', Array(4).fill([-dz, 0, dx]));
    }
  });
  else if (area > 320 && !tall) for (let q = 0; q < 2; q++) put(1.9, 1.9, (u, v) => { box(u, v, 0, 1.7, .34, 1.7, '#dfe2e1', '#cfe3ec'); box(u, v, .34, 1.4, .1, 1.4, '#a9cddd', '#bfe0ec'); });   // skylights
  if (tall && area > 220) put(3.0, 3.0, (u, v) => {                    // a water tank on legs
    for (const a of [-1, 1]) for (const b of [-1, 1]) rod(u + a * .8, v + b * .8, 0, 1.3, .07, '#69727a', 4);
    rod(u, v, 1.3, 3.3, 1.2, '#c9cfd1', 12); rod(u, v, 2.2, 2.3, 1.23, '#8f989d', 12); rod(u, v, 3.3, 3.5, .9, '#aeb6b9', 12);
  });
  for (let k = 0; k < Math.min(3, 1 + area / 300 | 0); k++) put(.5, .5, (u, v) => rod(u, v, 0, .75 + rnd() * .3, .12, '#8b9398', 6));   // vent pipes
  return placed;
}

/* the front door on wall edge e (a, b, l, n outward, d along). head: room above the door (m); wide: double doors */
export function entrance(t, e, { wide = true, frame = '#2f363c', canopy = '#3a454d', step = '#b5aea3', u = .5, lamps = true, glassy = true, door = '#6b4a34' } = {}) {
  const g = t.trim, head = Math.atan2(e.n[0], e.n[1]), w = wide ? 2.3 : 1.15, h = wide ? 2.5 : 2.25, mid = Math.max(w / 2 + .4, Math.min(e.l - w / 2 - .4, e.l * u));
  if (e.l < w + 1) return false;
  const box = (s, out, y, W, H, D, c, top = c) => g.box(e.a[0] + e.d[0] * (mid + s) + e.n[0] * out, y, e.a[1] + e.d[1] * (mid + s) + e.n[1] * out, W, H, D, c, top, head);
  box(0, .62, -.02, w + 1.0, .1, 1.0, step, shade(step, 1.08));
  for (const s of [-1, 1]) box(s * (w / 2 + .07), .13, .1, .14, h, .22, frame); box(0, .13, .1 + h, w + .28, .16, .22, frame);
  for (const s of wide ? [-1, 1] : [0]) {
    const W = wide ? w / 2 - .03 : w; box(s * w / 4, .08, .17, W, h - .07, .08, glassy ? '#5f7f95' : door, glassy ? '#8db4cb' : door);
    if (glassy) box(s * w / 4, .125, .17, W, .26, .02, frame);
    else for (const [py, ph] of [[.35, .7], [1.25, .75]]) box(0, .125, py, W * .7, ph, .02, shade(door, 1.2));
    box(wide ? s * .13 : W * .38, .19, .95, .035, wide ? .6 : .14, .05, '#d8dde0');
  }
  box(0, .72, h + .38, w + 1.1, .14, 1.4, canopy, shade(canopy, 1.2)); 
  if (lamps) for (const s of [-1, 1]) box(s * (w / 2 + .5), .1, 2.05, .13, .34, .15, '#ffe9b8', frame);
  return true;
}

/* thin upright fins along a wall between two heights (offices) */
export function fins(t, e, y0, y1, color, depth = .24, every = 3.2) {
  const k = Math.round(e.l / every); if (k < 1 || e.l < 3) return;
  const P = (s, out, y) => [e.a[0] + e.d[0] * s + e.n[0] * out, y, e.a[1] + e.d[1] * s + e.n[1] * out], nn = [e.n[0], 0, e.n[1]];
  for (let i = 0; i <= k; i++) {
    const m = Math.max(.12, Math.min(e.l - .12, e.l * i / k)), a = m - .09, b = m + .09, c = [shade(color, 1.05), shade(color, .84)];
    t.trim.polygon([P(a, depth, y0), P(b, depth, y0), P(b, depth, y1), P(a, depth, y1)], c[0], [nn, nn, nn, nn]);
    for (const [s, q] of [[a, -1], [b, 1]]) { const m2 = [e.d[0] * q, 0, e.d[1] * q], p = [P(s, 0, y0), P(s, depth, y0), P(s, depth, y1), P(s, 0, y1)]; t.trim.polygon(p, c[1], [m2, m2, m2, m2]); }
  }
}

/* an Art Deco pylon: three stepped fins climbing the wall and standing above the roof line */
export function pylon(t, e, h, color, accent, u = .5) {
  const head = Math.atan2(e.n[0], e.n[1]), m = e.l * u, box = (s, out, y, W, H, D, c, top = c) => t.trim.box(e.a[0] + e.d[0] * (m + s) + e.n[0] * out, y, e.a[1] + e.d[1] * (m + s) + e.n[1] * out, W, H, D, c, top, head);
  const y = 3.5; if (h < 6 || e.l < 8) return false;
  box(0, .12, y, .5, h + 3.4 - y, .5, color, shade(color, 1.06)); for (const s of [-1, 1]) { box(s * .47, .07, y, .36, h + 2.5 - y, .36, shade(color, .96), color); box(s * .8, .03, y, .28, h + 1.7 - y, .26, shade(color, .92), color); }
  for (let k = 0; k < 3; k++) box(0, .39, h + .5 + k * .75, .34, .3, .04, accent);
  return true;
}

/* a blade sign on a bracket, well above head height (no lettering) */
export function bladeSign(t, e, u, color, y = 3.15) {
  const m = e.l * u, at = (s, out) => [e.a[0] + e.d[0] * (m + s) + e.n[0] * out, e.a[1] + e.d[1] * (m + s) + e.n[1] * out], head = Math.atan2(e.n[0], e.n[1]);
  const [x0, z0] = at(0, .05), [x1, z1] = at(0, 1.05), [x, z] = at(0, .62); t.trim.beam([x0, y + .78, z0], [x1, y + .78, z1], .025, '#2a3036', 6);
  t.trim.box(x, y, z, .09, .72, .78, color, shade(color, 1.2), head); const [a, b] = at(.055, .62), [c, d] = at(-.055, .62);
  for (const [p, q] of [[a, b], [c, d]]) t.trim.box(p, y + .13, q, .015, .46, .52, '#f4efe2', '#f4efe2', head);
}

/* a drainpipe with its brackets, close to a corner */
export function drainpipe(t, e, h, color = '#e8e6df') {
  if (e.l < 2.5) return; const x = e.a[0] + e.d[0] * .35 + e.n[0] * .1, z = e.a[1] + e.d[1] * .35 + e.n[1] * .1;
  t.trim.beam([x, .2, z], [x, h - .1, z], .055, color, 4);
}

/* a chimney on a hipped roof, near the middle of the house */
export function chimney(t, x, z, y, seed) {
  t.trim.box(x, y - .9, z, .75, 2.1, .62, '#b8846a', '#a3735b', (seed % 6) * .5); t.trim.box(x, y + 1.2, z, .92, .13, .79, '#d9d2c4', '#e6e0d3', (seed % 6) * .5);
}
