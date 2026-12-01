/* v110.61: the city bus and pickup in traffic, with real wheel openings (original, unbranded designs).
 * Same part format, overall size, bounds and wheel positions as VehicleModels' ev_bus and ev_pickup, so collision, spacing
 * and suspension do not change; the wheels are the source model's own. Model space: metres, +X = the vehicle's right,
 * +Z forward, ground at y 0. detail 0 leaves out the small parts (used beyond 60 m). */
import { box, hexa, patch, rectX, rectZ } from './playcanvas-truck.mjs';

const mix = (a, b, t) => a + (b - a) * t, DARK = '#15191d', TRIM = '#23292f', CHROME = '#b9c0c5', LAMP = '#eef6ff', AMBER = '#ffb347';
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = list => [0, 1, 2].map(k => list.reduce((t, p) => t + p[k], 0) / list.length);
function normal(p) {
  const n = [0, 0, 0];
  p.forEach((a, j) => { const b = p[(j + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); });
  const l = Math.hypot(...n) || 1; return n.map(v => v / l);
}

/* A closed solid through rings of matching points. The winding is the same for every face (set by the solid's volume), so
 * the steps at the wheel openings face the right way too. look(j): [material, colour] of the strip after point j. */
export function loft(m, rings, look, component) {
  const n = rings[0].length, v = rings.flat(), list = [], last = (rings.length - 1) * n;
  for (let r = 0; r + 1 < rings.length; r++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; list.push([[r * n + j, r * n + k, (r + 1) * n + k, (r + 1) * n + j], look(j)]); }
  list.push([Array.from({ length: n }, (_, j) => n - 1 - j), look(-1)], [Array.from({ length: n }, (_, j) => last + j), look(-1)]);
  let volume = 0;
  for (const [i] of list) for (let k = 2; k < i.length; k++) { const [a, b, c] = [v[i[0]], v[i[k - 1]], v[i[k]]]; volume += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  const faces = list.map(([i, [material, color]]) => { if (volume < 0) i = i.slice().reverse(); return { i, normal: normal(i.map(k => v[k])), material, color }; });
  m.parts.push({ v, closed: true, component, faces });
}
/* z positions for a body with wheel openings (two close together at each side of an opening), front to back */
function stations(z1, z0, axles, Ra, steps, extra = []) {
  const out = [z1, z0, ...extra];
  for (const a of axles) for (let k = 0; k <= steps; k++) {
    const d = Math.cos(Math.PI * k / steps) * Ra; out.push(a + d);
    if (k === 0) out.push(a + d + .002);
    if (k === steps) out.push(a + d - .002);
  }
  return [...new Set(out.map(z => +z.toFixed(4)))].filter(z => z <= z1 && z >= z0).sort((a, b) => b - a);
}
/* the bottom edge of the body at z: the sill, or the top of a wheel opening */
function bottom(z, axles, Ra, cy, sill) {
  for (const a of axles) { const d = Math.abs(z - a); if (d <= Ra + 2e-4) return Math.max(sill, cy + Math.sqrt(Math.max(0, Ra * Ra - d * d))); }
  return sill;
}
/* a moulding round a wheel opening */
function arch(m, s, x, z, cy, Ra, sill, { wide = .05, out = .03, steps = 14 } = {}) {
  const a0 = Math.asin(Math.max(-1, Math.min(1, (sill - cy) / (Ra + wide)))), rings = [];
  for (let k = 0; k <= steps; k++) {
    const a = mix(a0, Math.PI - a0, k / steps), at = (r, px) => [s * px, cy + Math.sin(a) * r, z + Math.cos(a) * r];
    rings.push([at(Ra - .004, x - .05), at(Ra - .004, x + out), at(Ra + wide * .7, x + out), at(Ra + wide, x - .004)]);
  }
  loft(m, rings, () => ['trim', TRIM]);
}
const axleTube = (m, z, R, x) => box(m, -x, x, R - .05, R + .05, z - .05, z + .05, 'trim', DARK);
const wheelsOf = source => source.parts.filter(p => p.component === 'wheel');
const pair = (s, a, b) => s > 0 ? [a, b] : [-b, -a];
const mirrored = half => side => [...side.map(([x, h]) => [x, h, half]), ...side.slice().reverse().map(([x, h]) => [-x, h, half])];

export function buildBus(source, paint, detail = 1) {
  const hw = 1.275, half = 6, zf = half - 2.7, zr = half - 8.7, R = .5, Ra = .64, sill = .34, full = detail > 0;
  const m = { id: 'ev_bus', variantId: 'ev_bus', name: 'City bus', l: 12, w: hw * 2, h: 3.15, paint, parts: [], bounds: source.bounds, exhausts: [] };
  const zs = stations(half, -half, [zf, zr], Ra, full ? 14 : 8, [.04, .12, .24, .4].flatMap(d => [half - d, -half + d]));
  loft(m, zs.map(z => {
    const end = Math.max(0, 1 - (half - Math.abs(z)) / .4), w = hw * (1 - .075 * end * end), y = bottom(z, [zf, zr], Ra, R, sill), drop = .1 * end * end;
    return mirrored(z)([[w - .02, y], [w, y + .05], [w, 1.26], [w, 2.72], [w - .03, 2.92 - drop], [w - .13, 3.03 - drop], [w - .34, 3.07 - drop]]);
  }), j => j === 13 ? ['trim', DARK] : ['paint', undefined], 'shell');
  for (const z of [zf, zr]) axleTube(m, z, R, hw - .35);
  // roof units (cooling at the back, batteries in the middle) bring it to its full height
  for (const [z0, z1, w] of [[-5.1, -2.6, .78], [-1.5, 2.4, .7]]) {
    hexa(m, [-w, w], [3.0, 3.145], [z0, z1], [z0 + .12, z1 - .12], 'trim', '#c9cfd2');
    if (full) for (let z = z0 + .35; z < z1 - .25; z += .3) box(m, -w + .16, w - .16, 3.14, 3.15, z, z + .1, 'trim', '#8b949a');
  }
  // side windows: separate panes in a dark band. The doors are on the right, the kerb side in Miami.
  const doors = [[half - 2.02, half - .78], [-.72, .72]], clear = (a, b) => !doors.some(([p, q]) => b > p - .06 && a < q + .06);
  for (const s of [-1, 1]) {
    const x = s * (hw + .003);
    for (let z = -half + .5; z < half - 1.2; z += 1.26) {
      const z1 = Math.min(z + 1.18, half - .5);
      if (s > 0 && !clear(z, z1)) continue;
      rectX(m, x, 1.32, 2.64, z - .04, z1 + .04, s, 'trim', DARK);
      rectX(m, x + s * .003, 1.38, 2.58, z, z1, s, 'glass');
      if (full) rectX(m, x + s * .01, 2.24, 2.265, z + .03, z1 - .03, s, 'trim', DARK);
    }
    for (const z of [zf, zr]) arch(m, s, hw, z, R, Ra, sill, { steps: full ? 14 : 8 });
    if (!full) continue;
    // rub rail, panel joints and side markers, all clear of the doors
    for (const [a, b] of [[-half + .5, zr - Ra - .12], [zr + Ra + .12, zf - Ra - .12], [zf + Ra + .12, half - .5]]) {
      const pieces = s > 0 ? [[a, Math.min(b, -.78)], [Math.max(a, .78), Math.min(b, half - 2.08)]] : [[a, b]];
      for (const [p, q] of pieces) if (q - p > .3 && (s < 0 || clear(p, q))) box(m, s * (hw - .01), s * (hw + .014), .56, .63, p, q, 'trim', TRIM);
    }
    for (let z = zr + Ra + .7; z < zf - Ra - .4; z += 1.25) if (s < 0 || clear(z - .02, z + .02)) rectX(m, x, .68, 1.24, z - .006, z + .006, s, 'seam', '#2a3036');
    for (const z of [-5.3, -1.2, 1.3, 5.45]) if (s < 0 || clear(z - .06, z + .06)) rectX(m, x, .98, 1.04, z - .06, z + .06, s, 'head', AMBER, 'lamp');
  }
  for (const [a, b] of doors) {
    const x = hw + .003, mid = (a + b) / 2;
    rectX(m, x, .42, 2.72, a, b, 1, 'trim', DARK);
    rectX(m, x + .003, .62, 2.58, a + .06, mid - .02, 1, 'glass');
    rectX(m, x + .003, .62, 2.58, mid + .02, b - .06, 1, 'glass');
    if (full) for (const z of [mid - .1, mid + .07]) box(m, x + .01, x + .035, 1.1, 1.75, z, z + .03, 'metal', CHROME);
  }
  // front: a deep windscreen in a black surround, the sign above, lamps and bumper below
  const F = half + .003, wF = hw * .925;
  rectZ(m, F, -wF + .06, wF - .06, 1.08, 2.9, 1, 'trim', DARK);
  for (const [a, b] of [[-wF + .12, -.015], [.015, wF - .12]]) rectZ(m, F + .003, a, b, 1.16, 2.5, 1, 'glass');
  rectZ(m, F + .003, -.82, .82, 2.58, 2.82, 1, 'trim', '#0a0c0e');
  rectZ(m, F + .006, -.7, .7, 2.63, 2.77, 1, 'head', '#ff9a2a', 'lamp');
  hexa(m, [-wF, wF], [.34, .66], [half - .1, half + .08], [half - .1, half + .05], 'trim', TRIM);
  rectZ(m, half + .082, -.24, .24, .42, .54, 1, 'plate', '#e2e3dc');
  for (const s of [-1, 1]) {
    rectZ(m, F, ...pair(s, .58, 1.1), .74, .98, 1, 'trim', DARK);
    rectZ(m, F + .003, ...pair(s, .8, 1.07), .78, .94, 1, 'head', LAMP, 'lamp');
    rectZ(m, F + .003, ...pair(s, .61, .77), .78, .94, 1, 'head', AMBER, 'lamp');
    // mirrors on arms at the top corners
    box(m, s * (wF - .02), s * (hw + .07), 2.5, 2.54, half - .12, half + .06, 'trim', DARK, 'mirror');
    box(m, s * (hw - .03), s * (hw + .09), 2.02, 2.54, half - .03, half + .07, 'trim', DARK, 'mirror');
    rectZ(m, half - .032, ...pair(s, hw - .015, hw + .075), 2.06, 2.5, -1, 'glass', null, 'mirror');
    if (full) box(m, s * .1, s * .68, 1.2, 1.225, half + .012, half + .03, 'trim', '#0b0d0f');
  }
  // rear: window, engine grille, lamp columns, bumper
  const B = -half - .003, wB = hw * .925;
  rectZ(m, B, -.85, .85, 1.75, 2.7, -1, 'trim', DARK);
  rectZ(m, B - .003, -.78, .78, 1.82, 2.63, -1, 'glass');
  rectZ(m, B, -.8, .8, .8, 1.5, -1, 'grille', '#0c0f12');
  if (full) for (let y = .88; y < 1.46; y += .1) rectZ(m, B - .003, -.76, .76, y, y + .028, -1, 'trim', '#3a4249');
  hexa(m, [-wB, wB], [.34, .64], [-half - .08, -half + .1], [-half - .05, -half + .1], 'trim', TRIM);
  rectZ(m, B, -.22, .22, 1.56, 1.68, -1, 'plate', '#e2e3dc');
  for (const s of [-1, 1]) {
    rectZ(m, B, ...pair(s, .9, 1.12), .74, 1.6, -1, 'trim', DARK);
    rectZ(m, B - .003, ...pair(s, .93, 1.09), .78, 1.18, -1, 'tail', undefined, 'lamp');
    rectZ(m, B - .003, ...pair(s, .93, 1.09), 1.22, 1.38, -1, 'head', AMBER, 'lamp');
    rectZ(m, B - .003, ...pair(s, .93, 1.09), 1.42, 1.56, -1, 'tail', undefined, 'lamp');
  }
  m.parts.push(...wheelsOf(source));
  return m;
}

export function buildPickup(source, paint, detail = 1) {
  const L = 5.89, hw = 1.015, half = L / 2, H = 1.96, zF = half - 1, zR = zF - 3.68, R = .42, Ra = .525, sill = .46, full = detail > 0;
  const m = { id: 'ev_pickup', variantId: 'ev_pickup', name: 'Pickup', l: L, w: hw * 2, h: H, paint, parts: [], bounds: source.bounds, exhausts: source.exhausts };
  const cowl = zF - .62, back = zF - 2.6, floor = 1.03, rail = 1.32, nose = half - .02, tail = -half + .02;
  // one lower body from nose to tail; behind the cab it stops at the bed floor
  const zs = stations(nose, tail, [zF, zR], Ra, full ? 14 : 8, [nose - .05, nose - .14, nose - .3, cowl, back + .002, back - .002, tail + .1]);
  loft(m, zs.map(z => {
    const e = Math.max(0, 1 - (nose - z) / .3), w = hw * (1 - .06 * e * e), y = bottom(z, [zF, zR], Ra, R, sill);
    const top = z > cowl ? mix(1.31, 1.2, ((z - cowl) / (nose - cowl)) ** 2) - .05 * e * e : 1.31;
    return mirrored(z)(z < back ? [[w - .03, y], [w, y + .035], [w, .985], [w, 1.0], [w - .002, 1.02], [w * .5, floor]]
      : [[w - .03, y], [w, y + .035], [w, .985], [w - .015, top - .12], [w - .07, top - .03], [w * .5, top]]);
  }), j => j === 11 ? ['trim', DARK] : ['paint', undefined], 'shell');
  for (const z of [zF, zR]) axleTube(m, z, R, hw - .3);
  // ---- an open bed with real depth: walls, rails, wheel boxes, tailgate and a ribbed floor
  for (const s of [-1, 1]) {
    box(m, s * (hw - .1), s * hw, .99, rail - .03, tail, back, 'paint');
    box(m, s * (hw - .11), s * (hw - .008), rail - .03, rail, tail, back, 'trim', TRIM);
    box(m, s * (hw - .28), s * (hw - .1), floor, floor + .12, zR - .5, zR + .5, 'trim', '#1c2126');
  }
  box(m, -hw + .1, hw - .1, floor, rail, tail - .01, tail + .06, 'paint');
  box(m, -hw + .1, hw - .1, floor, rail - .02, back - .05, back, 'trim', '#1c2126');
  patch(m, [[-hw + .1, floor + .004, tail + .06], [hw - .1, floor + .004, tail + .06], [hw - .1, floor + .004, back - .05], [-hw + .1, floor + .004, back - .05]], [0, 1, 0], 'trim', '#15181b');
  if (full) for (let x = -.6; x < .65; x += .2) box(m, x - .03, x + .03, floor, floor + .016, tail + .08, back - .07, 'trim', '#23282d');
  // ---- cab: rings of a rounded rectangle from the waist to the roof, with a raked screen
  const y0 = 1.28, y1 = 1.87, up = y => (y - y0) / (y1 - y0), zT = y => cowl - .03 - .74 * up(y), xT = y => mix(.95, .79, up(y)), zB = y => back + .02 + .07 * up(y);
  const plan = (y, x, a, b, c) => [[x - c, y, a], [x, y, a - c * 1.6], [x, y, b + c], [x - c, y, b], [-x + c, y, b], [-x, y, b + c], [-x, y, a - c * 1.6], [-x + c, y, a]];
  loft(m, [plan(y0, xT(y0), zT(y0), zB(y0), .07), plan(y1, xT(y1), zT(y1), zB(y1), .07), plan(1.93, .745, zT(y1) - .13, zB(y1) + .04, .09), plan(H, .62, zT(y1) - .32, zB(y1) + .16, .12)], () => ['paint', undefined], 'shell');
  const screen = (a, b, inset, off, material, color) => patch(m, [[-xT(a) + inset, a, zT(a) + off], [xT(a) - inset, a, zT(a) + off], [xT(b) - inset, b, zT(b) + off], [-xT(b) + inset, b, zT(b) + off]], [0, .7, .7], material, color);
  screen(1.33, 1.86, .085, .004, 'trim', DARK);
  screen(1.36, 1.83, .12, .009, 'glass');
  patch(m, [[-.66, 1.4, zB(1.4) - .004], [.66, 1.4, zB(1.4) - .004], [.6, 1.82, zB(1.82) - .004], [-.6, 1.82, zB(1.82) - .004]], [0, .1, -1], 'glass');
  const pillar = zF - 1.72;
  for (const s of [-1, 1]) {
    const pane = (a, b, f, r, off, material, color) => patch(m, [[s * (xT(a) + off), a, f(a)], [s * (xT(b) + off), b, f(b)], [s * (xT(b) + off), b, r(b)], [s * (xT(a) + off), a, r(a)]], [s, .3, 0], material, color);
    pane(1.35, 1.84, y => zT(y) - .17, y => zB(y) + .1, .004, 'trim', DARK);
    pane(1.38, 1.81, y => zT(y) - .22, () => pillar + .035, .009, 'glass');
    pane(1.38, 1.81, () => pillar - .035, y => zB(y) + .15, .009, 'glass');
    for (const z of [zF, zR]) arch(m, s, hw, z, R, Ra, sill, { wide: .07, out: .045, steps: full ? 14 : 8 });
    box(m, s * (hw - .16), s * (hw + .03), .38, .44, zR + Ra + .16, zF - Ra - .16, 'trim', TRIM);                                      // side step
    box(m, s * .93, s * (hw + .06), 1.4, 1.44, cowl - .42, cowl - .36, 'trim', DARK, 'mirror');
    hexa(m, [s * hw, s * (hw + .18)], [1.36, 1.58], [cowl - .45, cowl - .33], [cowl - .45, cowl - .35], 'paint', undefined, 'mirror');
    rectZ(m, cowl - .452, ...pair(s, hw + .02, hw + .16), 1.39, 1.55, -1, 'glass', null, 'mirror');
    if (!full) continue;
    for (const z of [cowl - .2, pillar]) rectX(m, s * (hw + .003), .52, .97, z - .005, z + .005, s, 'seam', '#14181c');                // door joints
    for (const z of [pillar + .12, back + .08]) box(m, s * (hw - .01), s * (hw + .025), .9, .93, z, z + .2, 'trim', DARK);          // handles
    box(m, s * (hw - .24), s * (hw - .03), .2, .52, zR - Ra - .06, zR - Ra - .035, 'rubber', '#15191d');                               // mud flap
  }
  // ---- nose: hood bulge, grille with bars, stacked lamps, stepped bumper
  hexa(m, [-.46, .46], [1.12, 1.3], [cowl + .1, nose - .34], [cowl + .16, nose - .62], 'paint');
  const N = nose + .004;
  rectZ(m, N, -.93, .93, .72, 1.1, 1, 'trim', DARK);
  rectZ(m, N + .003, -.56, .56, .75, 1.07, 1, 'grille', '#0a0d10');
  box(m, -.6, .6, .885, .935, nose, nose + .03, 'metal', CHROME);
  if (full) for (const y of [.79, .84, .97, 1.02]) rectZ(m, N + .006, -.54, .54, y, y + .016, 1, 'metal', '#7d868c');
  hexa(m, [-hw + .02, hw - .02], [.42, .68], [nose - .14, nose + .12], [nose - .14, nose + .09], 'metal', '#8b9399');
  rectZ(m, nose + .122, -.17, .17, .48, .58, 1, 'plate', '#e2e3dc');
  for (const s of [-1, 1]) {
    rectZ(m, N + .003, ...pair(s, .62, .9), .95, 1.06, 1, 'head', LAMP, 'lamp');
    rectZ(m, N + .003, ...pair(s, .62, .9), .83, .91, 1, 'head', LAMP, 'lamp');
    rectZ(m, N + .003, ...pair(s, .62, .9), .76, .79, 1, 'head', AMBER, 'lamp');
  }
  // ---- tail: lamps, tailgate handle, bumper, plate, exhaust and hitch
  const T = tail - .014;
  hexa(m, [-hw + .04, hw - .04], [.42, .6], [tail - .1, tail + .1], [tail - .1, tail + .1], 'metal', '#8b9399');
  rectZ(m, tail - .102, -.17, .17, .45, .56, -1, 'plate', '#e2e3dc');
  rectZ(m, T, -.2, .2, 1.2, 1.26, -1, 'trim', DARK);
  for (const s of [-1, 1]) {
    box(m, s * (hw - .15), s * (hw - .006), .84, 1.27, tail - .012, tail + .03, 'trim', DARK);
    rectZ(m, T, ...pair(s, hw - .135, hw - .02), .87, 1.04, -1, 'tail', undefined, 'lamp');
    rectZ(m, T, ...pair(s, hw - .135, hw - .02), 1.07, 1.12, -1, 'head', LAMP, 'lamp');
    rectZ(m, T, ...pair(s, hw - .135, hw - .02), 1.15, 1.25, -1, 'tail', undefined, 'lamp');
  }
  if (full) {
    box(m, .5, .58, .32, .4, tail - .06, tail + .6, 'metal', '#6d757b');
    box(m, -.04, .04, .36, .42, tail - .1, tail + .1, 'trim', DARK);
  }
  m.parts.push(...wheelsOf(source));
  return m;
}

export const HEAVY = { ev_bus: buildBus, ev_pickup: buildPickup };
