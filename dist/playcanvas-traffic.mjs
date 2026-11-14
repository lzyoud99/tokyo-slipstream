import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry } from './playcanvas-world.mjs';

/* The v109 Bayshore traffic lineup in 3D.
 *
 * A direct port of the legacy renderer's parametric traffic (game.js carMesh / trafficModelFull and the
 * face decorations it painted on: glasshouse windows, lamps, grilles, plates, wheel arches), so shapes,
 * proportions and wheel placement match v109. Legacy units: length and height 120 per metre, width as a
 * fraction of the 800-unit road half (s * 800 / 120 m).
 *
 * Output space matches the player car: metres, origin on the ground at the body's mid-length, +Z forward,
 * +Y up, +X = left side. Wheels are returned as specs for playcanvas-vehicles.mjs to build as rigs.
 */

const U = 120, S = 800 / 120;
export const TRAFFIC_COLORS = { pearl: '#e6e4dc', graphite: '#3d4248', gunmetal: '#5d666e', navy: '#2c3e5e', sky: '#8fb6d6',
  teal: '#3f8a8a', forest: '#2f5a44', olive: '#7a7a52', maroon: '#6e2b33', crimson: '#b8323c', orange: '#d9773a',
  mustard: '#c9a23c', sand: '#cdbb98', brown: '#6b5040', plum: '#5d4561', mint: '#9cc9b4', black: '#121417', green: '#47604f',
  beige: '#b9ab90', white: '#b6c5bf', dark: '#4e6c77', red: '#a74e55', taxi: '#c4b264', silver: '#c8d2c7', blue: '#7fa5b7' };
// v109 lengths (legacy units): the blocky table's real-world lengths x 120.
export const TRAFFIC_LENGTH = { sedan: 582, hatch: 514, suv: 558, van: 618, kei: 408, pickup: 707, sport: 528, bus: 1440, truck: 1050 };

function block(o) {
  const { a0, a1, w0, w1 = w0, b0 = 0, b1 = b0, ta0 = a0, ta1 = a1, tw0 = w0, tw1 = tw0, t0, t1 = t0 } = o;
  const v = [[a0, -w0, b0], [a1, -w1, b1], [a1, w1, b1], [a0, w0, b0], [ta0, -tw0, t0], [ta1, -tw1, t1], [ta1, tw1, t1], [ta0, tw0, t0]];
  return { v, faces: [{ i: [0, 1, 2, 3], n: 'bottom' }, { i: [4, 5, 6, 7], n: 'top' }, { i: [0, 3, 7, 4], n: 'rear' },
    { i: [1, 2, 6, 5], n: 'front' }, { i: [0, 1, 5, 4], n: 'left' }, { i: [3, 2, 6, 7], n: 'right' }] };
}

/* carMesh from game.js (v109), minus the 2D-only layering. Wheels are returned as axle specs. */
function carMesh(o) {
  const parts = [], add = (solid, p) => parts.push(Object.assign(solid, p));
  const { L, hw, h, color, clear = 20, wheelR = 30, wheels = [.17, .80], belt = h * .52, deck = belt, nose = belt * .78,
    cab = [.20, .74], roof = [.32, .60], cabW = .88, roofW = .68, tire = .30, flare = 1 } = o;
  const axles = wheels.map(ac => ({ a: L * ac, r: wheelR, s0: hw * (1 - tire), s1: hw * .995 * flare }));
  const ca0 = L * cab[0], ca1 = L * cab[1];
  if (o.bed) add(block({ a0: 0, a1: ca0, w0: hw * .98, b0: clear + 10, t0: deck, ta0: L * .01 }), { color, kind: 'bed' });
  else add(block({ a0: 0, a1: ca0, w0: hw * .97, b0: clear + 6, t0: deck, ta0: L * .025, tw0: hw * .93 }), { color, kind: 'trunk' });
  add(block({ a0: ca0, a1: ca1, w0: hw * .98, b0: clear, t0: o.bed ? deck : belt, t1: belt, tw0: hw * .95 }), { color, kind: 'mid' });
  add(block({ a0: ca1, a1: L, w0: hw * .97, w1: hw * .90, b0: clear, b1: clear + 10, t0: belt, t1: nose, ta1: L * .985, tw0: hw * .95, tw1: hw * .86 }), { color, kind: 'hood' });
  if (flare > 1) for (const ac of wheels) for (const side of [-1, 1]) add(block({ a0: L * ac - wheelR * 1.35, a1: L * ac + wheelR * 1.35, w0: hw * .05, b0: wheelR * 1.15, t0: wheelR * 1.75, ta0: L * ac - wheelR * 1.1, ta1: L * ac + wheelR * 1.1 }), { color: '#1c262c', kind: 'flare', offset: side * hw * .97 });
  add(block({ a0: -5, a1: L * .035, w0: hw * .99, b0: clear - 4, t0: clear + 26 }), { color: o.bumper || '#1a252c', kind: 'rearBumper' });
  add(block({ a0: L * .965, a1: L + 5, w0: hw * .95, b0: clear - 4, t0: clear + 24 }), { color: o.bumper || '#1a252c', kind: 'frontBumper' });
  const r0 = L * roof[0], r1 = L * roof[1];
  add(block({ a0: ca0 + L * .01, a1: ca1, w0: hw * cabW, b0: belt - 1, b1: o.bed ? deck - 1 : belt - 1, ta0: r0, ta1: r1, tw0: hw * roofW, t0: h }), { color, kind: o.bed ? 'cab' : 'cabin', glassRear: !o.bed });
  if (o.bed) add(block({ a0: L * .015, a1: ca0 - 4, w0: hw * .84, b0: deck - 14, t0: deck - 13 }), { color: '#0d161b', kind: 'bedFloor', decal: true });
  for (const side of [-1, 1]) add(block({ a0: ca1 - L * .03, a1: ca1 - L * .005, w0: hw * .10, b0: belt + 4, t0: belt + 20 }), { color, kind: 'mirror', offset: side * hw * 1.03 });
  if (o.rails) for (const side of [-1, 1]) add(block({ a0: r0 + 6, a1: r1 - 6, w0: hw * .035, b0: h, t0: h + 9 }), { color: '#1a252c', kind: 'rail', offset: side * hw * roofW * .85 });
  add(block({ a0: r1 - L * .06, a1: r1 - L * .015, w0: hw * .04, b0: h - 1, t0: h + 9, ta0: r1 - L * .03 }), { color: '#141c21', kind: 'fin' });
  if (o.bulge || o.bed) add(block({ a0: ca1 + L * .03, a1: L * .93, w0: hw * .30, b0: belt - 2, b1: nose - 2, t0: belt + 6, t1: nose + 3, tw0: hw * .24 }), { color, kind: 'bulge' });
  if (o.sign) add(block({ a0: L * .40, a1: L * .50, w0: hw * .16, b0: h, ta0: L * .41, ta1: L * .49, tw0: hw * .14, t0: h + 22 }), { color: '#dfe9c6', kind: 'sign' });
  if (o.lip) add(block({ a0: 0, a1: L * .05, w0: hw * .90, b0: deck, t0: deck + o.lip, ta0: -3, ta1: L * .03 }), { color, kind: 'lip' });
  for (const p of parts) if (p.offset) for (const v of p.v) v[1] += p.offset;
  return { parts, L, h, hw, style: o, axles, arches: axles };
}

function vanLike(L, color, { hw, h, axle, r, bus }) {
  const parts = [], add = (solid, p) => parts.push(Object.assign(solid, p));
  if (bus) {
    add(block({ a0: 0, a1: L, w0: hw, b0: 34, t0: h * .36 }), { color, kind: 'vanBody' });
    add(block({ a0: 0, a1: L, w0: hw, b0: h * .36, ta0: 0, ta1: L * .995, tw0: hw * .98, t0: h }), { color, kind: 'vanTop' });
    add(block({ a0: -5, a1: L * .01, w0: hw * .99, b0: 28, t0: 58 }), { color: '#1a252c', kind: 'rearBumper' });
    add(block({ a0: L * .99, a1: L + 5, w0: hw * .97, b0: 28, t0: 58 }), { color: '#1a252c', kind: 'frontBumper' });
    for (const side of [-1, 1]) add(block({ a0: L * .95, a1: L * .97, w0: hw * .08, b0: h * .55, t0: h * .75 }), { color: '#141d23', kind: 'mirror', offset: side * hw * 1.04 });
  } else {
    add(block({ a0: 0, a1: L, w0: hw * .98, b0: 26, t0: h * .46, ta0: L * .01, ta1: L * .97, tw0: hw * .97 }), { color, kind: 'vanBody' });
    add(block({ a0: L * .01, a1: L * .97, w0: hw * .97, b0: h * .46, ta0: L * .02, ta1: L * .72, tw0: hw * .88, t0: h }), { color, kind: 'vanTop' });
    add(block({ a0: -5, a1: L * .03, w0: hw * .99, b0: 20, t0: 46 }), { color: '#1a252c', kind: 'rearBumper' });
    add(block({ a0: L * .97, a1: L + 5, w0: hw * .97, b0: 20, t0: 46 }), { color: '#1a252c', kind: 'frontBumper' });
    for (const side of [-1, 1]) add(block({ a0: L * .70, a1: L * .73, w0: hw * .09, b0: h * .46, t0: h * .58 }), { color, kind: 'mirror', offset: side * hw * 1.02 });
  }
  for (const p of parts) if (p.offset) for (const v of p.v) v[1] += p.offset;
  const axles = axle.map(ac => ({ a: L * ac, r, s0: hw * .70, s1: hw * .99 }));
  return { parts, L, h, hw, style: {}, axles, arches: axles };
}

function truckMesh(L, color, paint) {
  // v109 box truck; the box floor now clears the wheels (it sat over their tops in the 2D version).
  const hw = .169, h = 396, cab = L * .21, parts = [], add = (solid, p) => parts.push(Object.assign(solid, p));
  add(block({ a0: 0, a1: L, w0: hw * .6, b0: 22, t0: 52 }), { color: '#1b272d', kind: 'chassis' });
  add(block({ a0: L * .02, a1: L - cab - L * .02, w0: hw * 1.02, b0: 124, t0: h }), { color: paint === 'dark' ? '#4e6c77' : '#d9ddd6', kind: 'box' });
  add(block({ a0: L * .02, a1: L - cab - L * .02, w0: hw * .96, b0: 52, t0: 124 }), { color: '#2a3238', kind: 'subframe' });
  add(block({ a0: L - cab, a1: L, w0: hw * .94, b0: 40, ta1: L - cab * .18, tw0: hw * .90, t0: h * .74 }), { color, kind: 'truckCab' });
  add(block({ a0: L - cab + 6, a1: L - cab + 30, w0: hw * .86, b0: h * .74, t0: h * .86, ta1: L - cab + 24 }), { color, kind: 'deflector' });
  for (const side of [-1, 1]) add(block({ a0: L - cab * .30, a1: L - cab * .24, w0: hw * .03, b0: h * .40, t0: h * .62 }), { color: '#141d23', kind: 'mirror', offset: side * hw * 1.0 });
  for (const p of parts) if (p.offset) for (const v of p.v) v[1] += p.offset;
  const axles = [L * .12, L * .24, L * .85].map(a => ({ a, r: 56, s0: hw * .70, s1: hw * .99 }));
  return { parts, L, h, hw, style: {}, axles, arches: axles.slice(2), archKinds: ['truckCab'] };
}

export function v109Mesh(type, colorName = 'white', L = TRAFFIC_LENGTH[type] || 560) {
  const color = TRAFFIC_COLORS[colorName] || TRAFFIC_COLORS.white;
  if (type === 'truck') return truckMesh(L, color, colorName);
  if (type === 'van') return vanLike(L, color, { hw: .149, h: 214, axle: [.205, .805], r: 43 });
  if (type === 'bus') return vanLike(L, color, { hw: .191, h: 372, axle: [.275, .775], r: 60, bus: true });
  if (type === 'pickup') return carMesh({ L, hw: .1522, h: 235, color, clear: 34, wheelR: 50, wheels: [.205, .83], belt: 156, deck: 156, nose: 150, cab: [.36, .70], roof: [.40, .65], cabW: .92, roofW: .84, bed: true, flare: 1.04, tire: .32, lights: 'bar' });
  if (type === 'hatch') return carMesh({ L, hw: .1350, h: 176, color, clear: 17, wheelR: 38, wheels: [.18, .795], belt: 116, deck: 120, nose: 92, cab: [.06, .72], roof: [.10, .58], cabW: .9, roofW: .74, lights: 'boomerang' });
  if (type === 'suv') return carMesh({ L, hw: .1395, h: 204, color, clear: 24, wheelR: 44, wheels: [.215, .795], belt: 136, deck: 138, nose: 116, cab: [.05, .74], roof: [.08, .63], cabW: .92, roofW: .84, rails: true, flare: 1.02, lights: 'bar' });
  if (type === 'kei') return carMesh({ L, hw: .1106, h: 204, color, clear: 18, wheelR: 35, wheels: [.125, .845], belt: 118, deck: 120, nose: 100, cab: [.03, .86], roof: [.05, .81], cabW: .94, roofW: .9, lights: 'round' });
  if (type === 'sport') return carMesh({ L, hw: .1425, h: 150, color, clear: 15, wheelR: 41, wheels: [.21, .79], belt: 100, deck: 98, nose: 70, cab: [.24, .70], roof: [.38, .56], cabW: .86, roofW: .62, lip: 7 });
  return carMesh({ L, hw: .1380, h: 174, color, clear: 18, wheelR: 40, wheels: [.22, .80], belt: 116, deck: 118, nose: 92, cab: [.21, .73], roof: [.33, .59], sign: colorName === 'taxi' });
}

/* ------------------------------------------------------------------------------------------ 3D build */
const TRIM = new Set(['chassis', 'subframe', 'rearBumper', 'frontBumper', 'flare', 'rail', 'fin', 'bedFloor']);
const GLASS = '#0b0e12', RIM = '#5f7681', LAMP = '#d9544f', HEAD = '#eef4e2', PLATE = '#d4dac2', DARK = '#0b1216';

export function buildV109Traffic(type, colorName) {
  const mesh = v109Mesh(type, colorName);
  const { L, hw } = mesh, half = L / U / 2;
  // Legacy +s = the car's right side; mirror so +X = left like every PlayCanvas rig.
  const P = ([a, s, h]) => [-s * S, h / U, a / U - half];
  // decal: dark details painted on a body face (grilles, wells, seams); glass, light and decal draw with a
  // depth bias so they never fight the face under them, at any distance.
  const groups = { paint: new Geometry(), trim: new Geometry(), glass: new Geometry(), light: new Geometry(), tail: new Geometry(), decal: new Geometry() };
  const decalOut = .007;
  for (const part of mesh.parts) {
    const pts = part.v.map(P), c = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length], [0, 0, 0]);
    const kind = TRIM.has(part.kind) || part.color === '#1a252c' || part.color === '#141d23' || part.color === '#141c21' ? 'trim' : 'paint';
    for (const face of part.faces) {
      const fp = face.i.map(i => pts[i]);
      // Newell normal, oriented away from the part's centre.
      let n = [0, 0, 0];
      for (let k = 0; k < fp.length; k++) { const A = fp[k], B = fp[(k + 1) % fp.length];
        n[0] += (A[1] - B[1]) * (A[2] + B[2]); n[1] += (A[2] - B[2]) * (A[0] + B[0]); n[2] += (A[0] - B[0]) * (A[1] + B[1]); }
      const fc = fp.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4, m[2] + p[2] / 4], [0, 0, 0]);
      if (n[0] * (fc[0] - c[0]) + n[1] * (fc[1] - c[1]) + n[2] * (fc[2] - c[2]) < 0) n = n.map(x => -x);
      const len = Math.hypot(...n);
      if (len < 1e-9) continue;
      n = n.map(x => x / len);
      if (face.n === 'bottom' && !part.decal) continue;            // never seen; saves triangles
      groups[kind].polygon(fp, part.color, fp.map(() => n));
      decorate(groups, mesh, part, face.n, face.i.map(i => pts[i]), n, decalOut, P);
    }
  }
  // Wheel arches: dark wells on the body sides behind each wheel (v109 painted these too).
  const archParts = mesh.archKinds || ['trunk', 'mid', 'hood', 'bed', 'vanBody'];
  const wheelSpecs = [];
  for (const ax of mesh.axles) {
    const R = ax.r / U, z = ax.a / U - half;
    for (const side of [1, -1]) {
      // Panel position at this axle, so the tyre's outer face sits just proud of the body side.
      let panel = 0;
      for (const part of mesh.parts) if (archParts.includes(part.kind) || part.kind === 'box') {
        const as = part.v.map(v => v[0]);
        if (ax.a < Math.min(...as) - ax.r * .5 || ax.a > Math.max(...as) + ax.r * .5) continue;   // part must span the axle
        for (const v of part.v) if (Math.sign(v[1]) === side && v[2] < (ax.r * 2.2)) panel = Math.max(panel, Math.abs(v[1]) * S);
      }
      const outer = Math.max(ax.s1 * S, panel + .012), width = Math.min(.34, Math.max(.18, (ax.s1 - ax.s0) * S));
      wheelSpecs.push({ id: (z > 0 ? 'F' : 'R') + (side > 0 ? 'L' : 'R') + Math.round(z * 10), front: z > 0 && ax === mesh.axles.at(-1),
        side: -side, center: [-side * (outer - width / 2), R, z], R, width });
      if (mesh.arches.includes(ax)) {
        const ring = [];
        for (let j = 0; j < 16; j++) { const t = (j + .5) / 16 * Math.PI * 2; ring.push([Math.cos(t) * R * 1.13, Math.max(.002, R * 1.03 + Math.sin(t) * R * 1.13)]); }
        const x = -side * (panel + .004), pts = ring.map(([dz, y]) => [x, y, z + dz]);
        groups.decal.polygon(pts, '#090f13', pts.map(() => [-side, 0, 0]));
      }
    }
  }
  return { mesh, groups, wheels: wheelSpecs, length: L / U, width: hw * S, height: mesh.h / U };
}

/* Port of the v109 decorateFace for the static details (signals and brake glow are left to the
 * driving code, which can swap the lamp material). */
function decorate(groups, mesh, part, n, fi, normal, out, P) {
  const k = part.kind, style = mesh.style || {};
  const lerp3 = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  const off = p => [p[0] + normal[0] * out, p[1] + normal[1] * out, p[2] + normal[2] * out];
  const inset = (u0, u1, w0, w1) => { const [p0, p1, p2, p3] = fi; const at = (u, w) => off(lerp3(lerp3(p0, p1, u), lerp3(p3, p2, u), w)); return [at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)]; };
  const quad = (pts, color, group = 'decal') => groups[group].polygon(pts, color, pts.map(() => normal));
  const glass = q => { quad(q, GLASS, 'glass'); };
  const lamp = (...a) => quad(inset(...a), LAMP, 'tail'), head = (...a) => quad(inset(...a), HEAD, 'light');
  if (k === 'cabin' || k === 'cab') {
    if (n === 'rear' && part.glassRear !== false) { glass(inset(.10, .90, .10, .86)); quad(inset(.36, .64, .88, .95), '#a8333a', 'tail'); }
    else if (n === 'rear') glass(inset(.16, .84, .30, .80));
    else if (n === 'front') glass(inset(.08, .92, .06, .88));
    if (n === 'left' || n === 'right') {
      if (k === 'cab' || style.bed) glass(inset(.12, .88, .10, .82));
      else { glass(inset(.06, .48, .10, .84)); glass(inset(.53, .92, .10, .84)); }
    }
  }
  if (k === 'vanTop') {
    if (n === 'rear') glass(inset(.12, .88, .30, .85));
    else if (n === 'front') glass(inset(.10, .90, .12, .88));
    else if (n === 'left' || n === 'right') { glass(inset(.05, .30, .30, .80)); glass(inset(.36, .62, .30, .80)); glass(inset(.68, .94, .30, .80)); }
  }
  if (k === 'vanBody' && n === 'rear') { quad(inset(.38, .62, .18, .60), PLATE, 'light'); lamp(.03, .16, .55, .95); lamp(.84, .97, .55, .95); quad(inset(.497, .503, .05, .98), DARK); }
  if (k === 'vanBody' && (n === 'left' || n === 'right')) quad(inset(.40, .404, .10, .96), DARK);
  if (k === 'vanBody' && n === 'front') { head(.04, .24, .55, .85); head(.76, .96, .55, .85); quad(inset(.30, .70, .40, .80), DARK); }
  if (k === 'truckCab') {
    if (n === 'front') { glass(inset(.10, .90, .45, .92)); head(.06, .24, .10, .22); head(.76, .94, .10, .22); for (let i = 0; i < 5; i++) quad(inset(.30, .70, .12 + i * .05, .14 + i * .05), DARK); }
    else if (n === 'left' || n === 'right') glass(inset(.30, .85, .48, .88));
  }
  if (k === 'box' && n === 'rear') { for (const u of [.25, .5, .75]) quad(inset(u - .006, u + .006, .05, .95), '#3d555a'); quad(inset(.02, .98, .94, .97), '#9aa7a2'); lamp(.02, .10, .03, .10); lamp(.90, .98, .03, .10); }
  if (k === 'box' && (n === 'left' || n === 'right')) for (let i = 1; i < 6; i++) quad(inset(i / 6 - .004, i / 6 + .004, .05, .95), '#9aa3a3');
  if (k === 'chassis' && n === 'rear') quad(inset(.30, .70, .15, .85), PLATE, 'light');
  if (k === 'trunk' && n === 'rear') {
    const g = style.lights;
    if (g === 'bar') lamp(.04, .96, .62, .80);
    else if (g === 'quad') for (const u of [.06, .20, .68, .82]) lamp(u, u + .12, .50, .82);
    else if (g === 'slim') { lamp(.04, .30, .66, .82); lamp(.70, .96, .66, .82); lamp(.30, .70, .72, .76); }
    else if (g === 'boomerang') { lamp(.04, .24, .40, .82); lamp(.76, .96, .40, .82); lamp(.04, .34, .70, .82); lamp(.66, .96, .70, .82); }
    else if (g === 'round') { lamp(.05, .18, .30, .80); lamp(.82, .95, .30, .80); }
    else { lamp(.04, .30, .45, .80); lamp(.70, .96, .45, .80); }
    quad(inset(.36, .64, .12, .44), PLATE, 'light');
  }
  if (k === 'bed') {
    if (n === 'rear') { lamp(.02, .10, .25, .85); lamp(.90, .98, .25, .85); quad(inset(.30, .70, .35, .80), '#2a353b'); quad(inset(.40, .60, .48, .66), PLATE, 'light'); }
    if (n === 'top') quad(inset(.04, .96, .06, .94), '#0d161b');
  }
  if (k === 'rearBumper' && n === 'rear') {
    quad(inset(.12, .88, .10, .30), DARK);
    if (!style.bed) for (const u of style.lip > 8 ? [.14, .22, .78, .86] : [.16, .84]) { quad(inset(u - .035, u + .035, .18, .62), '#7b8588'); quad(inset(u - .022, u + .022, .26, .54), '#05090b'); }
  }
  if (k === 'hood' && n === 'front') {
    const g = style.lights;
    quad(inset(.30, .70, .12, .62), DARK); for (let i = 1; i < 4; i++) quad(inset(.31, .69, .12 + i * .13, .14 + i * .13), '#2a363c');
    quad(inset(.04, .96, .86, .92), '#e3ecd6', 'light');
    if (g === 'round') { head(.06, .20, .35, .85); head(.80, .94, .35, .85); } else { head(.04, .26, .45, .80); head(.74, .96, .45, .80); }
  }
  if (k === 'mid' && (n === 'left' || n === 'right')) {
    quad(inset(.48, .485, .12, .94), DARK); quad(inset(0, 1, 0, .14), '#0d151a');
    const ri = n === 'right'; quad(inset(ri ? .20 : .70, ri ? .28 : .78, .74, .80), '#c9d0cf'); quad(inset(ri ? .62 : .26, ri ? .70 : .34, .74, .80), '#c9d0cf');
  }
  if (k === 'frontBumper' && n === 'front') quad(inset(.20, .80, .15, .55), DARK);
}
