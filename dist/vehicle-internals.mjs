/* What lies under each body panel (remodel): engines, cooling, suspension, crash structure, exhausts and the cabin as
 * seen through a missing door. Built by vehicle-damage-rig.mjs the first time a panel uncovers it, so an undamaged car
 * pays nothing. Everything is in the rig's body frame (+x = the car's left, +z = forward) and is sized from the car's
 * own panel frame F, so it stays inside the bodywork.
 *
 *  ENGINE_SPEC[carId]                     engine type, forced induction, cover colour
 *  underStructure(region, F, id, layout)  the geometry for a region: hood, lidR, bumperF, bumperR, fenderXX, cardX, cabin */
import { Geometry, taperedTube } from './playcanvas-world.mjs';

export const ENGINE_SPEC = {
  rennsport: { type: 'flat6', cover: '#2a2c30' }, porsche: { type: 'flat6', boost: 'twin', cover: '#2a2c30' },
  mustang: { type: 'v8', boost: 'super', cover: '#1f3d78' }, hellcat: { type: 'v8', boost: 'super', cover: '#b5222b' },
  corvette: { type: 'v8', cover: '#b5222b' }, amg: { type: 'v8', boost: 'twin', cover: '#a9adb2' }, g63: { type: 'v8', boost: 'twin', cover: '#a9adb2' },
  rsq8: { type: 'v8', boost: 'twin', cover: '#8d2027' }, raptor: { type: 'v8', boost: 'super', cover: '#2b4f86' }, batmobile: { type: 'v8', cover: '#1c1d20' },
  jesko: { type: 'v8', boost: 'twin', cover: '#3a3327' }, revuelto: { type: 'v12', cover: '#c8651f' }, zonda: { type: 'v12', cover: '#a9adb2' },
  chiron: { type: 'w16', boost: 'twin', cover: '#24303f' }, gtr: { type: 'v6', boost: 'twin', cover: '#a3262c' }, supra: { type: 'i6', boost: 'single', cover: '#26282c' },
  civic: { type: 'i4', boost: 'single', cover: '#a3262c' }, miata: { type: 'i4', cover: '#8f949a' }, roadster: { type: 'ev', cover: '#d9dcdf' }, gt40: { type: 'v8', cover: '#2a4f86' },
  f1: { type: 'v6', boost: 'single', cover: '#2a2c30' }, c6z06: { type: 'v8', cover: '#b5222b' }, g35: { type: 'v6', cover: '#3a4047' }, delorean: { type: 'v6', cover: '#6f777d' }, beetle: { type: 'flat4', cover: '#2b3035' }, camaro: { type: 'v8', cover: '#2b3035' },
  f150: { type: 'v6', boost: 'twin', cover: '#2b3035' }, towtruck: { type: 'v8', cover: '#2b3035' }, schoolbus: { type: 'v8', cover: '#2b3035' }, jeep: { type: 'v6', cover: '#2b3035' },
  hummerev: { type: 'ev', cover: '#d9dcdf' }, bronco: { type: 'v6', boost: 'twin', cover: '#2b3035' }, limo: { type: 'v8', cover: '#2b3035' }, paddywagon: { type: 'v8', cover: '#2b3035' }, coachcar: { type: 'v6', cover: '#2b3035' },
  lowrider: { type: 'v8', cover: '#c9ced3' }, golfcart: { type: 'ev', cover: '#d9dcdf' }, tank: { type: 'v12', cover: '#3a4033' },
  gokart: { type: 'i4', cover: '#5a6067' }, gokart_weighted: { type: 'i4', cover: '#5a6067' }, baller: { type: 'ev', cover: '#d9dcdf' },
  prime: { type: 'v8', boost: 'single', cover: '#2b3035' }, mcqueen: { type: 'v8', cover: '#c3202b' }, parkedcar: { type: 'v6', boost: 'twin', cover: '#1f4fa8' }, mysterymachine: { type: 'i6', cover: '#3a4047' }, tcar: { type: 'v8', boost: 'twin', cover: '#1f4fa8' }
};
/* per bank: cylinders drawn, bank angle from vertical (degrees), bank count, spacing (m) */
const LAYOUT = { i4: [4, 0, 1, .1], i6: [6, 0, 1, .1], v6: [3, 30, 2, .11], v8: [4, 45, 2, .112], v12: [6, 30, 2, .1], w16: [4, 45, 2, .14], flat6: [3, 84, 2, .118], flat4: [2, 84, 2, .118] };

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const BLACK = '#17181a', DARK = '#26282b', ECOAT = '#34373a', ALU = '#8a8f94', CAST = '#5f646a', STEEL = '#6f757b', RUST = '#6b5547', HOSE = '#1b1c1e', HV = '#e0731d';

function tools(g) {
  const box = (x, y, z, w, h, d, col, top) => g.box(x, y, z, w, h, d, col, top || col);
  const rod = (a, b, r, col, sides = 10) => g.beam(a, b, r, col, sides);
  /* a smooth pipe through points (rounded by a Catmull-Rom curve) */
  const pipe = (pts, r, col, sides = 7, steps = 4) => {
    const c = rgb(col), at = i => pts[Math.max(0, Math.min(pts.length - 1, i))], out = [];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < steps; k++) { const t = k / steps, p = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1, 2].map(j => .5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t ** 3))); }
    out.push(pts.at(-1)); taperedTube(g, out.map(p => [p, Array.isArray(r) ? r[0] + (r[1] - r[0]) * out.indexOf(p) / (out.length - 1) : r, c]), sides);
  };
  const face = (pts, out, col) => {
    let n = [0, 0, 0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(...n); if (l < 1e-9) return; n = n.map(v => v / l); if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map(v => -v);
    g.polygon(pts, col, pts.map(() => n));
  };
  /* a convex [x, y] outline drawn out along z */
  const extrude = (poly, z0, z1, col, end = col) => {
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; face([[...p, z0], [...q, z0], [...q, z1], [...p, z1]], [(p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cy, 0], col); });
    face(poly.map(p => [...p, z0]), [0, 0, -1], end); face(poly.map(p => [...p, z1]), [0, 0, 1], end);
  };
  const spring = (a, b, r, wire, turns, col) => {
    const n = turns * 8, c = rgb(col), axis = b.map((v, i) => v - a[i]);
    taperedTube(g, Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = t * turns * Math.PI * 2; return [[a[0] + axis[0] * t + Math.cos(w) * r, a[1] + axis[1] * t, a[2] + axis[2] * t + Math.sin(w) * r], wire, c]; }), 5);
  };
  return { box, rod, pipe, face, extrude, spring };
}

/* a complete engine. The room it may use: centre z, length, floor y0, ceiling top, half width. `nose` = the z direction its
 * accessory drive faces. Returns the points other parts connect to. */
function engine(g, spec, room, nose) {
  const { box, rod, pipe, extrude } = tools(g), [per, deg, banks, pitch] = LAYOUT[spec.type], th = deg * Math.PI / 180;
  const H = room.top - room.y0, reach = .385, half = .115;
  // as big as fits: below the panel above it and between the inner fenders
  const tall = .17 + Math.max(reach * Math.cos(th) + half * Math.sin(th), .2) + (spec.boost === 'super' ? .07 : .03), wide = banks === 1 ? .34 : reach * Math.sin(th) + half * Math.cos(th) + .07;
  const k = Math.min(1, H / tall, room.half * .74 / wide, room.len * .78 / (per * pitch + .2));
  const L = (per * pitch + .06) * k, zc = room.z - nose * .03, z0 = zc - L / 2, z1 = zc + L / 2, cy = room.y0 + .17 * k;
  const cylZ = i => zc + (i - (per - 1) / 2) * pitch * k;
  // crankcase, finned sump, bell housing and gearbox at the back
  extrude([[-.15, .06], [-.13, -.1], [.13, -.1], [.15, .06], [.1, .12], [-.1, .12]].map(([x, y]) => [x * k, cy + y * k]), z0, z1, CAST, '#50555a');
  extrude([[-.11, -.1], [-.085, -.16], [.085, -.16], [.11, -.1]].map(([x, y]) => [x * k, cy + y * k]), z0 + L * .08, z1 - L * .08, '#3f4347');
  for (let i = 0; i < 5; i++) box(0, cy - .168 * k, z0 + L * (.2 + i * .15), .15 * k, .012, .008, '#4b5055');
  const back = nose > 0 ? z0 : z1; rod([0, cy, back], [0, cy, back - nose * .1 * k], .15 * k, ALU, 12); rod([0, cy - .01, back - nose * .1 * k], [0, cy - .02, back - nose * .24 * k], .1 * k, '#787d83', 10);
  const sides = banks === 1 ? [0] : [1, -1], heads = [];
  for (const s of sides) {
    const a = s * th, up = [Math.sin(a), Math.cos(a)], ac = [Math.cos(a), -Math.sin(a)];
    const at = (u, v) => [(ac[0] * u + up[0] * v) * k, cy + (ac[1] * u + up[1] * v) * k], P = list => list.map(([u, v]) => at(u, v));
    extrude(P([[-.1, .04], [.1, .04], [.1, .22], [-.1, .22]]), z0, z1, CAST, '#53585d');
    extrude(P([[-.115, .222], [.115, .222], [.11, .318], [-.11, .318]]), z0 - .006, z1 + .006, ALU, '#7c8187');
    extrude(P([[-.1, .32], [.1, .32], [.094, .362], [.066, .385], [-.066, .385], [-.094, .362]]), z0 + .004, z1 - .004, spec.cover);
    for (let i = 0; i < per; i++) {
      const z = cylZ(i), c0 = at(0, .383), c1 = at(0, .402);
      rod([...c0, z], [...c1, z], .017 * k, BLACK, 6);                                                   // coil pack
      for (const u of [-.096, .096]) { const b0 = at(u, .318), b1 = at(u, .332); rod([...b0, z + pitch * k / 2], [...b1, z + pitch * k / 2], .006, '#c4c8cc', 6); }   // cover bolts
    }
    const cap0 = at(.03, .383), cap1 = at(.03, .41); if (s >= 0) rod([...cap0, z1 - .05 * k], [...cap1, z1 - .05 * k], .02 * k, '#d8b21f', 8);   // oil filler
    heads.push({ s, at });
  }
  // exhaust: one pipe per cylinder from the outer side of each head, down into a collector
  for (const { s, at } of heads) {
    const out = s || 1, flat = spec.type.startsWith('flat'), port = flat ? [out * .118, .27] : [out * .118, .265], cx = out * Math.min(room.half * .66, (Math.abs(at(...port)[0]) + .07 * k)), y = room.y0 + .035;
    for (let i = 0; i < per; i++) { const p = at(...port), z = cylZ(i), ey = Math.max(y, Math.min(p[1], y + .02));
      pipe([[...p, z], [p[0] + out * .035 * k, (p[1] + ey) / 2 + .02 * k, z - nose * .008], [cx, ey + .015, z - nose * .03]], .017 * k, RUST, 6, 3); }
    pipe([[cx, y + .02, cylZ(0)], [cx, y + .02, cylZ(per - 1)]], .027 * k, RUST, 8, 1);
    if (spec.boost === 'twin' || spec.boost === 'single') {
      // turbocharger: hot and cold housings on one shaft, compressor outlet
      const tz = nose > 0 ? z1 - .04 * k : z0 + .04 * k, ty = y + .085 * k, tx = cx - out * .01;
      rod([tx, ty, tz - nose * .055 * k], [tx, ty, tz - nose * .012 * k], .058 * k, RUST, 12); rod([tx, ty, tz - nose * .012 * k], [tx, ty, tz + nose * .012 * k], .026 * k, STEEL, 8); rod([tx, ty, tz + nose * .012 * k], [tx, ty, tz + nose * .055 * k], .06 * k, '#b3b8bd', 14);
      rod([tx, ty, tz + nose * .055 * k], [tx, ty, tz + nose * .09 * k], .033 * k, HOSE, 10);
      const top = cy + (banks === 1 ? .3 : .24) * k; pipe([[tx, ty + .05 * k, tz + nose * .035 * k], [tx * .9, (ty + top) / 2, tz + nose * .07 * k], [tx * .35, Math.min(room.top - .06, top), tz + nose * .03 * k]], .024 * k, '#9aa0a6', 8, 4);
    }
  }
  // intake: a supercharger in the valley, or a plenum with a runner to every cylinder; fuel rails beside it
  const topY = Math.min(room.top - .035, cy + (banks === 1 ? .33 : spec.type.startsWith('flat') ? .26 : .36) * k);
  if (spec.boost === 'super') {
    const w = .115 * k, y0 = cy + .16 * k, h = Math.max(.08, topY - y0);
    extrude([[-w, y0], [w, y0], [w * 1.05, y0 + h * .55], [w * .62, y0 + h], [-w * .62, y0 + h], [-w * 1.05, y0 + h * .55]], z0 + L * .06, z1 - L * .1, '#a4a9ae', '#8b9095');
    for (let i = 0; i < 8; i++) box(0, y0 + h - .004, z0 + L * (.14 + i * .095), w * 1.15, .012, .009, '#bfc4c8');
    const sz = nose > 0 ? z1 - L * .1 : z0 + L * .06; rod([0, y0 + h * .5, sz], [0, y0 + h * .5, sz + nose * .13 * k], .04 * k, '#a4a9ae', 10); rod([0, y0 + h * .5, sz + nose * .13 * k], [0, y0 + h * .5, sz + nose * .155 * k], .046 * k, STEEL, 14);
  } else {
    const one = banks === 1, px = one ? -.2 * k : 0, py = topY - .045 * k;
    const R = .045 * k; pipe([[px, py, z0 + L * .06], [px, py, z1 - L * .06]], R * 1.15, spec.type === 'v12' ? '#b9bec3' : '#1f2124', 10, 2);
    for (const z of [z0 + L * .06, z1 - L * .06]) rod([px, py, z - .004], [px, py, z + .004], R * 1.2, '#2c2f33', 10);
    for (const { s, at } of heads) for (let i = 0; i < per; i++) { const p = at(one ? -.118 : -s * .118, .275), z = cylZ(i);
      pipe([[px + (one ? 0 : s * R * .6), py - R * .5, z], [(px + p[0]) / 2, (py + p[1]) / 2 + .012 * k, z], [...p, z]], .019 * k, spec.type === 'v12' ? '#aab0b5' : '#2b2e32', 7, 3); }
    const tz = nose > 0 ? z1 - L * .06 : z0 + L * .06; rod([px, py, tz], [px, py, tz + nose * .06 * k], .036 * k, ALU, 10);        // throttle body
  }
  for (const { s, at } of heads) { const r = at(banks === 1 ? -.13 : -s * .135, .3); rod([...r, z0 + .02], [...r, z1 - .02], .009 * k, '#c9a545', 6); }
  // accessory drive: pulleys and the belt round them
  const fz = nose > 0 ? z1 + .02 : z0 - .02, pul = [[0, cy - .02 * k, .07], [.125 * k, cy + .06 * k, .036], [.03 * k, cy + .13 * k, .05], [-.125 * k, cy + .05 * k, .042]];
  for (const [x, y, r] of pul) { rod([x, y, fz], [x, y, fz + nose * .022], r * k, '#4d5257', 14); rod([x, y, fz + nose * .022], [x, y, fz + nose * .028], r * k * .4, '#b9bec3', 8); }
  pul.forEach(([x, y, r], i) => { const [X, Y, R] = pul[(i + 1) % pul.length], d = Math.hypot(X - x, Y - y) || 1, nx = (Y - y) / d, ny = -(X - x) / d; rod([x + nx * r * k, y + ny * r * k, fz + nose * .012], [X + nx * R * k, Y + ny * R * k, fz + nose * .012], .005, HOSE, 4); });
  rod([.125 * k, cy + .06 * k, fz - nose * .01], [.125 * k, cy + .06 * k, fz - nose * .1 * k], .045 * k, '#a7acb1', 12);               // alternator
  rod([-.125 * k, cy + .05 * k, fz - nose * .01], [-.125 * k, cy + .05 * k, fz - nose * .09 * k], .04 * k, '#3a3e42', 12);            // air-conditioning pump
  rod([.13 * k, cy - .06 * k, zc], [.19 * k, cy - .07 * k, zc], .032 * k, '#e6e2d2', 10);                                              // oil filter
  return { k, cy, z0, z1, fz, topY, front: nose > 0 ? z1 : z0 };
}

/* The room inside a car's bodywork, measured from its own outer surfaces: how high the skin is over a point (the lowest
 * upward-facing surface, so the deck under a wing counts, not the wing), how wide the body is at a height and length, and
 * how far it reaches forward and back. `sources`: lists of Geometry from the shell and its panels. */
export function measureHull(sources, F) {
  const C = .06, NX = 48, NY = 44, NZ = 124, grid = (n, v) => new Float32Array(n).fill(v), cell = (v, n, mid) => { const i = Math.round(v / C) + mid; return i < 0 ? 0 : i >= n ? n - 1 : i; };
  const ix = x => cell(x, NX, NX >> 1), iy = y => cell(y, NY, 2), iz = z => cell(z, NZ, NZ >> 1);
  const top = grid(NX * NZ, 1e9), side = grid(NY * NZ, -1e9), nose = grid(NX * NY, -1e9), tail = grid(NX * NY, 1e9);
  for (const g of sources) {
    const P = g.positions, I = g.indices;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2];
      const ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-9) continue; nx /= l; ny /= l; nz /= l;
      const up = ny > .3, across = nx > .3 || nx < -.3, fore = nz > .3, aft = nz < -.3; if (!up && !across && !fore && !aft) continue;
      const span = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)), N = Math.min(60, Math.max(1, Math.ceil(span / (C * .8))));
      for (let i = 0; i <= N; i++) for (let j = 0; i + j <= N; j++) {
        const f = i / N, h = j / N, x = ax + ux * f + vx * h, y = ay + uy * f + vy * h, z = az + uz * f + vz * h; let k;
        if (up && y > F.R * 1.5 && y < top[k = ix(x) * NZ + iz(z)]) top[k] = y;
        if (across) { const w = Math.min(Math.abs(x), F.halfW); if (w > side[k = iy(y) * NZ + iz(z)]) side[k] = w; }
        if (fore && z > 0 && z > nose[k = ix(x) * NY + iy(y)]) nose[k] = z;
        if (aft && z < 0 && z < tail[k = ix(x) * NY + iy(y)]) tail[k] = z;
      }
    }
  }
  // the average of the nearest measured cells (up to two cells away), or null where nothing was measured
  const read = (m, i, j, ni, nj) => {
    for (let r = 0; r <= 2; r++) { let sum = 0, n = 0;
      for (let p = Math.max(0, i - r); p <= Math.min(ni - 1, i + r); p++) for (let q = Math.max(0, j - r); q <= Math.min(nj - 1, j + r); q++) { const v = m[p * nj + q]; if (v < 1e8 && v > -1e8) { sum += v; n++; } }
      if (n) return sum / n; }
    return null;
  };
  return { top: (x, z) => read(top, ix(x), iz(z), NX, NZ), side: (y, z) => read(side, iy(y), iz(z), NY, NZ), nose: (x, y) => read(nose, ix(x), iy(y), NX, NY), tail: (x, y) => read(tail, ix(x), iy(y), NX, NY) };
}
/* pull any vertex that would show through the bodywork back inside it */
export function fitInside(g, hull, { ends = true } = {}) {
  const P = g.positions, gap = .035; let moved = 0;
  for (let i = 0; i < P.length; i += 3) {
    const before = P[i] + P[i + 1] + P[i + 2];
    if (ends) { const n = hull.nose(P[i], P[i + 1]), t = hull.tail(P[i], P[i + 1]); if (n !== null && P[i + 2] > n - gap) P[i + 2] = n - gap; if (t !== null && P[i + 2] < t + gap) P[i + 2] = t + gap; }
    const w = hull.side(P[i + 1], P[i + 2]); if (w !== null && Math.abs(P[i]) > w - gap) P[i] = Math.sign(P[i]) * Math.max(0, w - gap);
    const y = hull.top(P[i], P[i + 2]); if (y !== null && P[i + 1] > y - gap) P[i + 1] = y - gap;
    if (Math.abs(P[i] + P[i + 1] + P[i + 2] - before) > 1e-6) moved++;
  }
  return moved;
}

export function underStructure(region, F, carId, layout) {
  const g = new Geometry(), { box, rod, pipe, face, extrude, spring } = tools(g), hw = F.halfW, R = F.R, belt = F.belt;
  const spec = ENGINE_SPEC[carId] || { type: 'i4', cover: '#2a2c30' };
  /* z0..z1: the bay. cabinSide: which end the cabin is at (-1: z0, +1: z1) */
  const bay = (z0, z1, what, cabinSide, mid = false, rearLid = false) => {
    const zc = (z0 + z1) / 2, len = z1 - z0, y0 = R * .7, top = belt - .07, H = top - y0, wall = cabinSide < 0 ? z0 + .02 : z1 - .02, nose = -cabinSide, frontEngine = cabinSide < 0;
    box(0, y0 - .04, zc, hw * 1.5, .04, len, BLACK);                                                    // undertray
    for (const s of [-1, 1]) {
      box(s * hw * .76, y0, zc, .03, H, len, ECOAT);                                                    // inner fender, its top rail and stiffening ribs
      box(s * hw * .74, top - .035, zc, .07, .035, len, '#3e4246');
      for (let i = 0; i < 3; i++) box(s * (hw * .76 - .02), y0 + H * .12, z0 + len * (.25 + i * .25), .014, H * .62, .03, '#3e4246');
    }
    box(0, y0, wall, hw * 1.5, H, .04, ECOAT); box(0, y0 + H * .3, wall + nose * .03, hw * 1.1, H * .5, .018, '#222427');   // bulkhead and its sound deadening
    if (what === 'trunk') {
      // a lined luggage tub with a rim, tie-down rings and a tool pouch
      box(0, y0 + .005, zc, hw * 1.3, .025, len * .9, '#2a2b2e', '#35363a');
      for (const s of [-1, 1]) { box(s * hw * .64, y0, zc, .028, H * .74, len * .86, '#2e2f32'); box(s * hw * .64, y0 + H * .74, zc, .05, .014, len * .88, BLACK); for (const t of [-.3, .3]) rod([s * hw * .61, y0 + .05, zc + len * t - .02], [s * hw * .61, y0 + .05, zc + len * t + .02], .009, '#b9bec3', 6); }
      for (const e of [-1, 1]) { box(0, y0, zc + e * len * .43, hw * 1.28, H * .66, .028, '#2e2f32'); box(0, y0 + H * .66, zc + e * len * .43, hw * 1.3, .014, .05, BLACK); }
      box(hw * .34, y0 + .03, zc - len * .2, .34, .06, .18, '#1b1c1f', '#26282c');
      return;
    }
    if (what === 'ev') {
      // electric drive unit: motor, reduction gear, inverter, half shafts, orange high-voltage cables
      const y = y0 + H * .34, r = Math.min(.15, H * .3);
      rod([-.2, y, zc], [.12, y, zc], r, '#9ca2a8', 18); for (let i = 0; i < 9; i++) rod([-.18 + i * .033, y, zc], [-.172 + i * .033, y, zc], r * 1.06, '#878d93', 18);
      rod([.12, y, zc], [.2, y, zc], r * .9, CAST, 12); box(-.02, y + r * .9, zc, .36, Math.min(.1, H * .2), .3, '#d4d8db', '#e4e7ea');
      for (const s of [-1, 1]) { rod([s * .2, y - r * .2, zc], [s * hw * .72, y - r * .1, zc], .022, STEEL, 8); box(s * hw * .5, y0 + .02, zc + len * .2, .2, H * .34, .24, '#202327', '#2c3035'); }
      for (const x of [-.1, -.04, .02]) pipe([[x, y + r * 1.1, zc - nose * .14], [x, y + r * .8, zc - nose * .26], [x, y0 + .06, wall + nose * .08]], .012, HV, 7, 4);
      pipe([[.1, y + r, zc + nose * .1], [.3, y + r * .9, zc + nose * .2], [.36, y0 + .1, zc + nose * len * .32]], .014, HOSE);
      return;
    }
    const E = mid ? engine(g, what, { z: z1 - Math.min(len * .4, .62), len: Math.min(len * .72, 1.15), y0, top, half: hw * .74 }, 1)
      // v110.84: a rear engine sits under the opening its lid leaves (it hid under the rear window before)
      : rearLid ? engine(g, what, { z: (z0 + F.rgZ) / 2 + .03, len: Math.max(.62, (F.rgZ - z0) * .96), y0, top, half: hw * .74 }, nose)
      : engine(g, what, { z: zc - nose * len * .06, len: len * .84, y0, top, half: hw * .74 }, nose);
    if (mid) {
      // transaxle behind the engine: ribbed case, final drive with output flanges, and a tubular rear frame
      const gz = E.z0 - .24 * E.k, end = Math.max(z0 + .1, gz - .5), y = E.cy + .01, w = .13 * E.k + .02;
      extrude([[-w, y - .1], [w, y - .1], [w * 1.1, y + .02], [w * .7, y + .13], [-w * .7, y + .13], [-w * 1.1, y + .02]], end, gz + .02, '#9aa0a6', '#84898f');
      for (let i = 1; i < 6; i++) { const z = end + (gz - end) * i / 6; box(0, y + .12, z, w * 1.5, .02, .012, '#b3b8bd'); for (const s of [-1, 1]) box(s * w * 1.07, y - .08, z, .02, .13, .012, '#b3b8bd'); }
      const dz = Math.max(end + .08, Math.min(gz - .08, F.rz)); rod([-w * 1.6, y, dz], [w * 1.6, y, dz], .085, '#8a9096', 14);
      for (const s of [-1, 1]) { rod([s * w * 1.6, y, dz], [s * hw * .6, y + .01, dz], .018, STEEL, 8);
        rod([s * hw * .58, y0 + .06, E.z1], [s * hw * .4, y0 + .08, end], .02, '#3c4046', 8); rod([s * hw * .6, top - .12, E.z1], [s * hw * .42, y0 + H * .62, end], .018, '#3c4046', 8); rod([s * hw * .4, y0 + .08, end], [s * hw * .42, y0 + H * .62, end], .018, '#3c4046', 8); }
      rod([-hw * .42, y0 + H * .62, end], [hw * .42, y0 + H * .62, end], .02, '#3c4046', 8); rod([-hw * .4, y0 + .08, end], [hw * .4, y0 + .08, end], .02, '#3c4046', 8);
    }
    // suspension towers with their top mounts, and a brace between them where there is room over the engine
    const tz = frontEngine ? z0 + len * .55 : zc, tw = hw * .63, th = Math.min(H * .92, H - .03);
    for (const s of [-1, 1]) { taperedTube(g, [[[s * tw, y0, tz], .12, rgb('#44484d')], [[s * tw, y0 + th * .8, tz], .105, rgb('#4d5156')], [[s * tw, y0 + th, tz], .07, rgb('#565a60')]], 12);
      rod([s * tw, y0 + th - .01, tz], [s * tw, y0 + th + .008, tz], .07, '#33373b', 12); for (let i = 0; i < 3; i++) { const a = i * 2.094; rod([s * tw + Math.cos(a) * .045, y0 + th, tz + Math.sin(a) * .045], [s * tw + Math.cos(a) * .045, y0 + th + .02, tz + Math.sin(a) * .045], .007, '#c4c8cc', 6); } }
    if (E.topY < y0 + th - .03) rod([-tw, y0 + th + .012, tz], [tw, y0 + th + .012, tz], .013, '#a7acb1', 8);
    // battery with terminals, fluid tank with its cap, air box and the duct to the engine
    const bx = -hw * .5, bz = wall + nose * .2, bh = Math.min(.17, H * .42);
    box(bx, y0 + .02, bz, .17, bh, .23, '#141516', '#2b2e33'); rod([bx - .04, y0 + .02 + bh, bz - .07], [bx - .04, y0 + .035 + bh, bz - .07], .011, '#c9a545', 6); rod([bx - .04, y0 + .02 + bh, bz + .07], [bx - .04, y0 + .035 + bh, bz + .07], .011, '#b5222b', 6);
    const nz = nose > 0 ? z1 - len * .2 : z0 + len * .2, th2 = Math.min(.13, H * .3); box(bx, y0 + H * .4, nz, .13, th2, .13, '#d9dcd2', '#e6e8e0'); rod([bx, y0 + H * .4 + th2, nz], [bx, y0 + H * .4 + th2 + .02, nz], .025, BLACK, 10);
    const ax = hw * .47, ah = Math.min(.17, H * .4), ay = y0 + H * .25; box(ax, ay, nz, .24, ah, .2, '#1a1b1e', '#222428'); for (const dx of [-.1, .1]) box(ax + dx, ay + ah * .6, nz + nose * .1, .018, .03, .012, '#b9bec3');
    pipe([[ax, ay + ah * .6, nz - nose * .09], [ax * .65, Math.min(top - .07, E.topY - .02), nz - nose * .16], [ax * .18, Math.min(top - .07, E.topY - .04), E.front + nose * .03]], .034 * E.k, HOSE, 8, 4);
    // wiring loom along the inner fender and across the bulkhead
    pipe([[bx, y0 + .03 + bh, bz], [-hw * .68, top - .06, bz + nose * .12], [-hw * .68, top - .06, nz]], .009, BLACK, 5);
    pipe([[-hw * .6, top - .08, wall + nose * .05], [0, top - .05, wall + nose * .05], [hw * .6, top - .08, wall + nose * .05]], .01, BLACK, 5);
    if (frontEngine) {
      // radiator between its tanks, twin fans, hoses, and the brake servo and master cylinder on the driver's side
      const rz = z1 - .06, rh = H - .05; box(0, y0, rz, hw * 1.12, rh, .04, '#24272a', '#3b3f44'); for (const s of [-1, 1]) box(s * hw * .59, y0, rz, .06, rh, .055, BLACK);
      for (const s of [-1, 1]) { const r = Math.min(hw * .24, rh * .42), cy = y0 + rh / 2, fz = rz - .035; rod([s * hw * .28, cy, fz - .012], [s * hw * .28, cy, fz], r * .2, '#2f3337', 10);
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, b = a + .5, p = (t, q) => [s * hw * .28 + Math.cos(t) * q, cy + Math.sin(t) * q]; face([[...p(a, r * .2), fz], [...p(a, r), fz], [...p(b, r), fz - .02], [...p(b, r * .2), fz - .01]], [0, 0, -1], '#1a1c1f'); } }
      pipe([[hw * .5, y0 + rh - .04, rz - .03], [hw * .36, Math.min(top - .08, E.topY - .03), rz - .1], [.06, E.cy + .12 * E.k, E.fz + .01]], .021, HOSE);
      pipe([[-hw * .5, y0 + .07, rz - .03], [-hw * .34, y0 + .1, rz - .1], [-.06, E.cy, E.fz + .01]], .021, HOSE);
      const sx = hw * .44, sy = y0 + H * .58, sr = Math.min(.1, H * .2); rod([sx, sy, wall + .02], [sx, sy, wall + .09], sr, BLACK, 16); rod([sx, sy, wall + .09], [sx, sy, wall + .2], .024, ALU, 10); box(sx, sy + .022, wall + .15, .05, .045, .1, '#e3dfcf');
    }
  };
  if (region === 'hood') bay(F.wsZ + .05, F.zMax - .3, layout === 'front' ? spec : 'trunk', -1);
  else if (region === 'lidR') {
    // a rear engine reaches forward under the rear window; the bay is never shorter than the engine needs
    const z0 = F.zMin + (layout === 'rear' ? .2 : .3);
    bay(z0, layout === 'rear' ? Math.max(F.rgZ - .05, z0 + 1) : F.rgZ - .05, layout === 'rear' || layout === 'mid' ? spec : layout === 'ev' ? 'ev' : 'trunk', 1, layout === 'mid', layout === 'rear');
  }
  else if (region === 'bumperF') {
    // bumper beam on folded crash cans, intercooler ahead of the radiator, horns, tow eye, undertray
    const z = F.zMax - .28, y = R * 1.05;
    extrude([[-hw * .85, y + .015], [-hw * .85, y + .105], [hw * .85, y + .105], [hw * .85, y + .015]], z - .05, z + .03, ALU, '#a5aab0'); box(0, y + .045, z + .035, hw * 1.6, .03, .02, '#6f757b');
    for (const s of [-1, 1]) { box(s * hw * .55, y, z - .15, .095, .1, .2, '#7d8287'); for (let i = 0; i < 4; i++) box(s * hw * .55, y - .004, z - .22 + i * .045, .105, .108, .01, '#94999e'); rod([s * hw * .3, y - .06, z - .06], [s * hw * .3, y - .06, z - .01], .04, BLACK, 12); }
    const core = (cz, ch, w) => { box(0, R * .45, cz, w, ch, .045, '#202326', '#33373b'); for (let i = 0; i < 9; i++) box(0, R * .45 + ch * (i + .5) / 9, cz + .024, w * .97, .005, .006, '#868c92'); for (const s of [-1, 1]) box(s * w * .52, R * .45 - .01, cz, .05, ch + .02, .06, ALU); };
    core(z - .27, .4, hw * 1.2); if (spec.boost === 'twin' || spec.boost === 'single') { core(z - .16, .2, hw); for (const s of [-1, 1]) pipe([[s * hw * .54, R * .45 + .1, z - .16], [s * hw * .68, R * .6, z - .22], [s * hw * .68, R * .8, z - .34]], .028, HOSE); }
    rod([hw * .38, y + .05, z], [hw * .38, y + .05, z + .07], .014, '#b5222b', 8); box(0, R * .3, z + .05, hw * 1.5, .03, .25, BLACK);
  } else if (region === 'bumperR') {
    // bumper beam and crash cans, silencers, tailpipes and the diffuser's strakes
    const z = F.zMin + .28, y = R * 1.05;
    box(0, y + .01, z, hw * 1.7, .1, .08, ALU, '#a5aab0'); for (const s of [-1, 1]) { box(s * hw * .55, y + .01, z + .13, .095, .09, .18, '#7d8287'); for (let i = 0; i < 3; i++) box(s * hw * .55, y + .006, z + .08 + i * .05, .105, .098, .01, '#94999e'); }
    if (layout !== 'ev') for (const s of [-1, 1]) { const x = s * hw * .45, ey = R * .62;
      taperedTube(g, [[[x, ey, z + .36], .05, rgb(STEEL)], [[x, ey, z + .32], .115, rgb(STEEL)], [[x, ey, z + .02], .115, rgb('#7d838a')], [[x, ey, z - .02], .05, rgb(STEEL)]], 12);
      for (const t of [.26, .08]) rod([x, ey, z + t - .006], [x, ey, z + t + .006], .119, '#9aa0a6', 12);
      for (const e of [-.05, .05]) pipe([[x + e * .5, ey, z], [x + e, ey - .01, z - .08], [x + e, ey - .01, z - .2]], [.026, .036], '#a5abb1', 10, 3); for (const e of [-.05, .05]) rod([x + e, ey - .01, z - .19], [x + e, ey - .01, z - .198], .034, '#0c0d0e', 10); }
    box(0, R * .25, z + .1, hw * 1.5, .03, .3, BLACK); for (let i = -2; i <= 2; i++) box(i * hw * .3, R * .25 - .07, z + .06, .012, .08, .28, '#232528');
  } else if (region.startsWith('fender')) {
    // wheel-arch liner, coil-over, upper and lower arms, upright, anti-roll bar link, steering or drive shaft, brake hose
    const front = region[6] === 'F', s = region[7] === 'L' ? 1 : -1, wz = front ? F.fz : F.rz, wx = s * (hw - .16), r = R * 1.18, N = 14;
    for (let i = 0; i < N; i++) { const a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N, p = (x, a) => [x, R + Math.sin(a) * r, wz + Math.cos(a) * r], m = (a0 + a1) / 2;
      face([p(wx - s * .14, a0), p(wx + s * .12, a0), p(wx + s * .12, a1), p(wx - s * .14, a1)], [0, -Math.sin(m), -Math.cos(m)], i % 2 ? '#17181a' : '#1d1f21');
      face([p(wx - s * .14, a0), p(wx + s * .12, a0), p(wx + s * .12, a1), p(wx - s * .14, a1)].map(q => [q[0], q[1] + .004, q[2]]), [0, Math.sin(m), Math.cos(m)], '#101112'); }
    const ux = wx - s * .13, ix = s * hw * .36, low = R * .72, high = R * 1.3, topY = Math.min(belt - .06, R * 2.15), base = [ux - s * .03, low + .05, wz], head = [wx - s * .24, topY, wz - (front ? .04 : 0)];
    const at = t => base.map((v, i) => v + (head[i] - v) * t);
    rod(base, at(.55), .026, '#c9a545', 10); rod(at(.55), head, .012, '#c4c8cc', 8); rod(at(.3), at(.33), .06, STEEL, 12); rod(at(.95), head, .06, '#33373b', 12); spring(at(.33), at(.95), .05, .0085, 6, '#b5222b');
    box(ux, low - .02, wz, .05, high - low + .04, .07, ALU);
    for (const e of [-1, 1]) { pipe([[ux, low, wz], [(ux + ix) / 2, low + .005, wz + e * .1], [ix, low + .01, wz + e * .17]], .017, '#4b5056', 7, 3); pipe([[ux, high, wz], [(ux + ix) / 2, high + .01, wz + e * .07], [ix, high + .015, wz + e * .12]], .012, '#4b5056', 6, 3); rod([ix - .02, low + .01, wz + e * .17], [ix + .02, low + .01, wz + e * .17], .027, BLACK, 8); }
    const shaft = [[ux, R, wz], [s * hw * .16, R * .95, wz]];
    if (front) rod([ux, R * .95, wz - .11], [s * hw * .2, R * .95, wz - .14], .011, STEEL, 6);
    if (!front || ['awd'].includes(DRIVEN[carId]) || DRIVEN[carId] === 'fwd') { rod(shaft[0], shaft[1], .016, STEEL, 8); for (const t of [.12, .86]) { const c = shaft[0].map((v, i) => v + (shaft[1][i] - v) * t); taperedTube(g, [[[c[0] - .035, c[1], c[2]], .02, rgb(BLACK)], [[c[0] + .035, c[1], c[2]], .042, rgb(BLACK)]], 10); } }
    rod([ux - s * .05, low + .03, wz + .05], [ux - s * .07, R * 1.1, wz + .13], .008, STEEL, 6); pipe([[ux - s * .07, R * 1.1, wz + .13], [s * hw * .45, R * 1.15, wz + .24], [s * hw * .15, R * 1.15, wz + .25]], .011, '#3a3e43', 6);
    pipe([[ux, R * 1.05, wz - .06], [ux - s * .06, R * 1.5, wz - .12], [ux - s * .12, R * 1.55, wz - .06]], .006, BLACK, 5);
  } else if (region === 'cardL' || region === 'cardR') {
    // the inside of a door that is still on: seen across the cabin through the opposite, missing door
    const s = region === 'cardL' ? 1 : -1, z0 = F.doorR - .1, z1 = F.doorF + .05, zc = (z0 + z1) / 2, len = z1 - z0, y0 = R * .75, h = belt - y0 + .02, x = s * hw * .86, inn = x - s * .02;
    box(x, y0, zc, .03, h, len * .92, '#242428', '#323236'); box(inn, y0 + h * .55, zc, .016, h * .32, len * .8, '#3a3034');
    box(inn - s * .025, y0 + h * .46, zc - len * .08, .07, .035, len * .42, '#1d1d20', '#3a3a3e'); box(inn - s * .02, y0 + .04, zc + len * .12, .05, .09, len * .4, '#1d1d20');
    rod([inn, y0 + h * .28, z1 - len * .22], [inn - s * .014, y0 + h * .28, z1 - len * .22], .075, '#151517', 16); rod([inn - s * .014, y0 + h * .28, z1 - len * .22], [inn - s * .018, y0 + h * .28, z1 - len * .22], .03, '#55585c', 10);
    pipe([[inn - s * .01, y0 + h * .78, zc + len * .22], [inn - s * .035, y0 + h * .78, zc + len * .18], [inn - s * .01, y0 + h * .78, zc + len * .1]], .008, '#b9bec3', 6);
  } else if (region === 'cabin') {
    const z0 = F.doorR - .1, z1 = F.doorF + .05, zc = (z0 + z1) / 2, len = z1 - z0, y0 = R * .75, top = F.roof - .08, race = carId === 'rennsport', hide = race ? '#262628' : carId === 'porsche' ? '#2b2526' : '#30302f', trim = race ? '#b5222b' : '#47474a';
    box(0, y0 - .03, zc, hw * 1.7, .03, len, '#1d1e21', '#26272b'); box(0, y0, z0 - .04, hw * 1.7, top - y0, .06, '#2a2a2e'); box(0, top - .02, z0 + len * .42, hw * .95, .02, len * .36, '#3a3a3e');
    // dashboard: a padded top rolled over a lower panel, instrument hood, centre screen, air vents
    const dh = belt - y0 + .05; box(0, y0, z1, hw * 1.7, dh, .08, '#222326');
    extrude([[-hw * .82, belt - .17], [hw * .82, belt - .17], [hw * .82, belt - .02], [hw * .76, belt + .03], [-hw * .76, belt + .03], [-hw * .82, belt - .02]], z1 - .3, z1 - .04, '#1b1c1f', '#2a2b2f');
    box(hw * .42, belt + .02, z1 - .25, .32, .06, .16, '#151618'); box(0, belt - .13, z1 - .305, .2, .11, .012, '#0c0f13'); for (const x of [-.72, -.22, .22, .72]) box(x * hw, belt - .07, z1 - .305, .1, .045, .012, '#4c4f54');
    // centre tunnel with a gear lever, and the pedals
    box(0, y0, zc + len * .08, hw * .24, .2, len * .72, '#242529', '#2f3035'); rod([0, y0 + .2, zc + len * .16], [0, y0 + .3, zc + len * .14], .009, '#b9bec3', 6); g.ellipsoid(0, y0 + .315, zc + len * .138, .024, .026, .024, '#151517', 8, 5, true);
    for (const [x, w] of [[.5, .05], [.4, .075], [.3, .05]]) { box(hw * x, y0 + .08, z1 - .12, w, .08, .012, '#9aa0a6'); rod([hw * x, y0 + .15, z1 - .11], [hw * x, y0 + .28, z1 - .06], .007, STEEL, 5); }
    for (const s of [-1, 1]) {
      // seats: cushion and backrest with side bolsters, headrest, runners and a belt
      const sx = s * hw * .42, w = hw * .5, sz = zc - len * .05, back = Math.min(.6, top - y0 - .3), lean = .13, B = (x, t, d) => [sx + x, y0 + .2 + back * t, sz - .22 - lean * t - d];
      for (const e of [-1, 1]) box(sx + e * w * .34, y0, sz, .025, .03, .5, STEEL);
      box(sx, y0 + .03, sz, w * .78, .13, .48, hide, trim); for (const e of [-1, 1]) box(sx + e * w * .46, y0 + .03, sz, w * .15, .175, .48, hide);
      const slab = (x0, x1, d0, d1, t1, col) => { const f = [B(x0, 0, d0), B(x1, 0, d0), B(x1, t1, d0), B(x0, t1, d0)], k = [B(x0, 0, d1), B(x1, 0, d1), B(x1, t1, d1), B(x0, t1, d1)];
        face(f, [0, 0, 1], col); face(k, [0, 0, -1], hide); face([f[0], f[3], k[3], k[0]], [x0 - x1, 0, 0], hide); face([f[1], f[2], k[2], k[1]], [x1 - x0, 0, 0], hide); face([f[3], f[2], k[2], k[3]], [0, 1, 0], hide); };
      slab(-w * .36, w * .36, 0, .1, 1, trim); for (const e of [-1, 1]) slab(e > 0 ? w * .36 : -w * .52, e > 0 ? w * .52 : -w * .36, -.055, .1, .86, hide);
      slab(-w * .24, w * .24, -.01, .075, race ? 1.2 : 1.24, hide);
      for (const x of race ? [-.08, .08] : [s * w * .26]) pipe([B(x, .95, -.012), B(x * .9, .5, -.03), [sx + x * .6, y0 + .19, sz - .14]], .011, race ? '#b5222b' : '#1a1a1c', 5, 3);
    }
    // steering wheel: rim, hub and three spokes on a tilted column (left-hand drive)
    const c = [hw * .42, belt - .03, z1 - .42], tilt = .42, P = (a, q) => [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q * Math.cos(tilt), c[2] + Math.sin(a) * q * Math.sin(tilt)];
    const rim = Array.from({ length: 21 }, (_, i) => [P(i / 20 * Math.PI * 2, .17), .014, rgb('#151517')]); taperedTube(g, rim, 7);
    for (const a of [0, Math.PI, -Math.PI / 2]) rod(P(a, .04), P(a, .165), .012, '#55585c', 6);
    rod([c[0], c[1] - .012, c[2] + .03], [c[0], c[1] + .012, c[2] - .02], .048, '#1b1c1f', 12); rod([c[0], c[1] - .012, c[2] + .03], [c[0], c[1] - .1, z1 - .1], .025, BLACK, 8);
  }
  return g;
}
/* which cars have driven front wheels (a drive shaft shows behind the front wheel) */
const DRIVEN = { porsche: 'awd', revuelto: 'awd', gtr: 'awd', rsq8: 'awd', g63: 'awd', raptor: 'awd', bronco: 'awd', chiron: 'awd', roadster: 'awd', civic: 'fwd' };
