import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { asphaltMaterial, timeOfDay, waterMaterial } from './playcanvas-atmosphere.mjs';
import { chunkSize, laneWidth, roadEdge, roadPose, modulo } from './playcanvas-route.mjs';
import { entrance, parapet, rooftop } from './grove-building-details.mjs';

const rgbCache = new Map();
function rgba(hex) {
  if (!rgbCache.has(hex)) {
    const color = new pc.Color().fromString(hex);
    rgbCache.set(hex, [color.r, color.g, color.b, 1]);
  }
  return rgbCache.get(hex);
}

export class Geometry {
  positions = [];
  normals = [];
  colors = [];
  indices = [];

  polygon(points, color, normals, triangles, uv) {
    const offset = this.positions.length / 3;
    // v110.70: plain numbers instead of temporary vectors (the same sums in the same order, so the same results)
    if (this.uvs) for (let i = 0; i < points.length; i++) { if (uv) this.uvs.push(uv[i][0], uv[i][1]); else this.uvs.push(0, 0); }
    const tint = rgba(color), P = this.positions, N = this.normals, C = this.colors;
    const a = points[0], b = points[1], c = points[2];
    const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
    let nx = ay * bz - by * az, ny = az * bx - bz * ax, nz = ax * by - bx * ay;
    const size = nx * nx + ny * ny + nz * nz;
    if (size > 0) { const k = 1 / Math.sqrt(size); nx *= k; ny *= k; nz *= k; }
    for (let i = 0; i < points.length; i++) {
      const point = points[i], own = normals?.[i];
      P.push(point[0], point[1], point[2]);
      if (own) N.push(own[0], own[1], own[2]); else N.push(nx, ny, nz);
      C.push(tint[0], tint[1], tint[2], tint[3]);
    }
    if (triangles) {
      // Orient each imported triangle to the source normals.
      for (const [i, j, k] of triangles) {
        const p = points[i], q = points[j], r = points[k];
        const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
        const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
        const n = normals[i];
        const reversed = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
        this.indices.push(offset + i, offset + (reversed ? k : j), offset + (reversed ? j : k));
      }
    } else {
      for (let i = 1; i < points.length - 1; i++) {
        const reversed = normals && nx * normals[0][0] + ny * normals[0][1] + nz * normals[0][2] < 0;
        this.indices.push(offset, offset + i + (reversed ? 1 : 0), offset + i + (reversed ? 0 : 1));
      }
    }
  }

  beam(start, end, width, color, sides = 6) {
    const a = new pc.Vec3(...start), b = new pc.Vec3(...end);
    const axis = b.clone().sub(a).normalize();
    const right = new pc.Vec3().cross(axis, Math.abs(axis.y) > .95 ? pc.Vec3.FORWARD : pc.Vec3.UP).normalize();
    const forward = new pc.Vec3().cross(axis, right);
    const ring = center => Array.from({ length: sides }, (_, i) => {
      const angle = i / sides * Math.PI * 2;
      const p = center.clone().addScaled(right, Math.cos(angle) * width).addScaled(forward, Math.sin(angle) * width);
      return [p.x, p.y, p.z];
    });
    const lower = ring(a), upper = ring(b);
    this.polygon([...lower].reverse(), color);
    this.polygon(upper, color);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      this.polygon([lower[i], lower[next], upper[next], upper[i]], color);
    }
  }

  box(x, y, z, width, height, depth, color, top = color, heading = 0) {
    const c = Math.cos(heading), s = Math.sin(heading);
    const point = (px, py, pz) => [x + c * px + s * pz, y + py, z - s * px + c * pz];
    const w = width / 2, d = depth / 2;
    this.loft([-d, d], [[w, w, 0, height], [w, w, 0, height]], color, top, point);
  }

  loft(stations, profiles, color, top = color, point = (x, y, z) => [x, y, z]) {
    const rings = profiles.map(([base, roof, low, high], i) => [
      point(-base, low, stations[i]), point(-roof, high, stations[i]),
      point(roof, high, stations[i]), point(base, low, stations[i])
    ]);
    this.polygon(rings[0], color);
    this.polygon([...rings.at(-1)].reverse(), color);
    for (let i = 1; i < rings.length; i++) {
      for (let edge = 0; edge < 4; edge++) {
        const next = (edge + 1) % 4;
        this.polygon([rings[i - 1][edge], rings[i][edge], rings[i][next], rings[i - 1][next]], edge === 1 ? top : color);
      }
    }
  }

  ellipsoid(x, y, z, sx, sy, sz, color, slices = 8, stacks = 4, smooth = false) {
    const vertex = (row, column) => {
      const p = Math.PI * row / stacks, a = 2 * Math.PI * column / slices;
      const u = Math.sin(p) * Math.cos(a), v = Math.cos(p), w = Math.sin(p) * Math.sin(a);
      return {
        point: [x + sx * u, y + sy * v, z + sz * w],
        normal: smooth && new pc.Vec3(u / sx, v / sy, w / sz).normalize()
      };
    };
    for (let row = 0; row < stacks; row++) {
      for (let col = 0; col < slices; col++) {
        const a = vertex(row, col), b = vertex(row, col + 1);
        const c = vertex(row + 1, col + 1), d = vertex(row + 1, col);
        const face = row === 0 ? [a, c, d] : row === stacks - 1 ? [a, b, d] : [a, b, c, d];
        this.polygon(face.map(v => v.point), color, smooth ? face.map(({ normal: n }) => [n.x, n.y, n.z]) : undefined);
      }
    }
  }

  mesh(device, uvs) {
    const mesh = new pc.Mesh(device);
    mesh.setPositions(this.positions);
    mesh.setNormals(this.normals);
    mesh.setColors(this.colors);
    if (uvs || this.uvs) mesh.setUvs(0, uvs || this.uvs);
    mesh.setIndices(this.indices);
    mesh.update(pc.PRIMITIVE_TRIANGLES);
    return mesh;
  }
}

export function material(gloss = 0, lit = true) {
  const result = new pc.StandardMaterial();
  result.diffuseVertexColor = true;
  result.useLighting = lit;
  result.useSkybox = false;
  result.gloss = gloss;
  result.specular.set(gloss * .18, gloss * .18, gloss * .18);
  if (!lit) {
    result.diffuseVertexColor = false;
    result.diffuse.set(0, 0, 0);
    result.emissive.set(1, 1, 1);
    result.emissiveVertexColor = true;
  }
  result.update();
  return result;
}

export function attach(app, name, meshes, parent = app.root) {
  const entity = new pc.Entity(name);
  entity.addComponent('render', {
    meshInstances: meshes.map(([mesh, surface]) => new pc.MeshInstance(mesh, surface)),
    castShadows: false,
    receiveShadows: false
  });
  parent.addChild(entity);
  return entity;
}

function band(geometry, from, to, left, right, height, color, step = 3) {
  const count = Math.ceil((to - from) / step);
  const point = (distance, lateral) => {
    const p = roadPose(distance, lateral);
    return [p.x, height, p.z];
  };
  // UVs in metres along/across the road (texture repeats every 4 m), used by the asphalt texture.
  const uv = (d, l) => [l / 4, d / 4];
  for (let i = 0; i < count; i++) {
    const near = from + (to - from) * i / count;
    const far = from + (to - from) * (i + 1) / count;
    geometry.polygon([point(near, left), point(near, right), point(far, right), point(far, left)], color, undefined, undefined,
      [uv(near, left), uv(near, right), uv(far, right), uv(far, left)]);
  }
}

function riser(geometry, from, to, lateral, bottom, top, color, side) {
  const count = Math.ceil((to - from) / 3);
  for (let i = 0; i < count; i++) {
    const near = roadPose(from + (to - from) * i / count, lateral);
    const far = roadPose(from + (to - from) * (i + 1) / count, lateral);
    const face = [[near.x, bottom, near.z], [near.x, top, near.z], [far.x, top, far.z], [far.x, bottom, far.z]];
    geometry.polygon(side > 0 ? face : face.reverse(), color);
  }
}

function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/* Per-vertex colour for the last polygon added (Geometry stores RGBA per vertex). */
function shadeLast(g, count, colorAt) {
  const first = g.colors.length - count * 4;
  for (let i = 0; i < count; i++) { const c = colorAt(i); g.colors[first + i * 4] = c[0]; g.colors[first + i * 4 + 1] = c[1]; g.colors[first + i * 4 + 2] = c[2]; }
}
const hexRGB = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mixRGB = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/* Palm (remodel): the height, lean and crown reach are the v109 ones, so placement and the 0.25 m trunk collider
 * still fit. A ringed trunk with a flared base, a green crownshaft, and two tiers of feather fronds: an arching
 * midrib with separate, drooping leaflets. palmFar() is the same palm (same height, lean and frond curves) in a
 * few dozen triangles. */
function palmShape(seed) {
  const H = (880 + (seed % 7) * 70) / 120, lx = ((((seed >> 3) % 9) - 4) * 28) / 120, lz = ((((seed >> 6) % 5) - 2) * 30) / 120;
  const fronds = [], count = 12;
  for (let f = 0; f < count; f++) {
    const young = f % 2 === 0, phi = f / count * Math.PI * 2 + ((((seed >> (f % 9)) & 3) - 1.5) * .09);
    const len = 400 / 120 * (.85 + ((seed + f * 7) % 5) * .07) * (young ? .9 : 1);
    fronds.push({ young, dx: Math.cos(phi), dz: Math.sin(phi), len, up: (young ? .56 : .26) * len, drop: (young ? .06 : .55) * len });
  }
  const at = u => [lx * u * u, -.03 + H * u, lz * u * u], top = at(1);
  // Point and tangent of a frond's midrib at t (quadratic curve: out, up, then down to the tip).
  const rib = (f, t) => {
    const M = [f.dx * f.len * .5, f.up, f.dz * f.len * .5], T = [f.dx * f.len, -f.drop, f.dz * f.len];
    return { p: [0, 1, 2].map(k => top[k] + 2 * (1 - t) * t * M[k] + t * t * T[k]),
      d: unit3([0, 1, 2].map(k => 2 * (1 - 2 * t) * M[k] + 2 * t * T[k])) };
  };
  return { H, at, top, fronds, rib };
}
function unit3(v) { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* One face with its own vertex normals and colours. Each triangle is wound to its own vertices' normals, so a
 * slightly bent quad cannot leave one half facing inward. */
function face3(g, pts, normals, colors) {
  const o = g.positions.length / 3;
  pts.forEach((p, i) => { g.positions.push(p[0], p[1], p[2]); g.normals.push(...normals[i]); g.colors.push(...colors[i], 1); if (g.uvs) g.uvs.push(0, 0); });
  for (let i = 1; i < pts.length - 1; i++) {
    const A = pts[0], B = pts[i], C = pts[i + 1];
    const n = cross3([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [C[0] - A[0], C[1] - A[1], C[2] - A[2]]);
    let d = 0; for (let k = 0; k < 3; k++) d += n[k] * (normals[0][k] + normals[i][k] + normals[i + 1][k]);
    g.indices.push(o, o + i + (d < 0 ? 1 : 0), o + i + (d < 0 ? 0 : 1));
  }
}
/* A leaf face seen from both sides: lit on top (normal eased upward, for soft light), darker underneath. */
function leaf3(g, pts, n, top, under) {
  const up = n[1] < 0 ? n.map(v => -v) : n, soft = unit3([up[0], up[1] + .6, up[2]]), down = up.map(v => -v);
  face3(g, pts, pts.map(() => soft), top); face3(g, pts, pts.map(() => down), under);
}

export function palm(mesh, x, z, height, seed) {
  const S = palmShape(seed), move = p => [p[0] + x, p[1], p[2] + z];
  // trunk: each ring flares a little over the one above (old leaf scars); the last part is the crownshaft
  const sides = 8, rings = 18, shaft = .88;
  const radius = u => .112 - .036 * u + .07 * Math.exp(-u * 15);
  const tube = (u0, u1, r0, r1, c0, c1) => {
    const a = S.at(u0), b = S.at(u1);
    for (let k = 0; k < sides; k++) {
      const n = [k, k + 1].map(i => { const t = i / sides * Math.PI * 2; return [Math.cos(t), 0, Math.sin(t)]; });
      const q = (c, m, r) => move([c[0] + m[0] * r, c[1], c[2] + m[2] * r]);
      face3(mesh, [q(a, n[0], r0), q(a, n[1], r0), q(b, n[1], r1), q(b, n[0], r1)], [n[0], n[1], n[1], n[0]], [c0, c0, c1, c1]);
    }
  };
  const bark = hexRGB('#a08a6b'), scar = hexRGB('#74624b');
  for (let i = 0; i < rings; i++) {
    const u0 = i / rings * shaft, u1 = (i + 1) / rings * shaft;
    tube(u0, u1, radius(u0) * (i ? 1.035 : 1), radius(u1) * .975, i ? scar : bark, bark);
  }
  const green = hexRGB('#6f9150'), pale = hexRGB('#8fae62');
  tube(shaft, .95, .118, .108, green, pale); tube(.95, 1, .108, .06, pale, green);
  const top = move(S.top);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + seed; mesh.ellipsoid(top[0] + Math.cos(a) * .16, top[1] - .2, top[2] + Math.sin(a) * .16, .085, .1, .085, '#7a5a2e', 6, 4, true); }

  const deep = hexRGB('#1d4f27'), mid = hexRGB('#34803a'), tip = hexRGB('#74ad4c'), dark = hexRGB('#1b4424'), ribC = hexRGB('#8c9f4e');
  for (const f of S.fronds) {
    const across = [-f.dz, 0, f.dx], base = f.young ? mid : mixRGB(deep, mid, .6);
    const parts = 4;
    for (let k = 0; k < parts; k++) {
      const a = S.rib(f, k / parts), b = S.rib(f, (k + 1) / parts), wa = .036 * (1 - k / parts * .8), wb = .036 * (1 - (k + 1) / parts * .8);
      const e = (p, w) => move([p[0] + across[0] * w, p[1] + .008, p[2] + across[2] * w]);
      const pts = [e(a.p, -wa), e(a.p, wa), e(b.p, wb), e(b.p, -wb)];
      leaf3(mesh, pts, unit3(cross3(a.d, across)), pts.map(() => ribC), pts.map(() => dark));
    }
    const leaflets = 13;
    for (let i = 0; i < leaflets; i++) {
      const t = .12 + i / (leaflets - 1) * .86, { p, d } = S.rib(f, t);
      const size = .78 * Math.pow(Math.sin(Math.PI * (.14 + .76 * t)), .7), w = .095;
      for (const side of [-1, 1]) {
        // out to the side, swept toward the tip, hanging more on the older fronds
        const out = unit3([across[0] * side + d[0] * .6, d[1] * .6 - (f.young ? .22 : .5), across[2] * side + d[2] * .6]);
        const s = (along, wide) => move([0, 1, 2].map(k => p[k] + out[k] * size * along + d[k] * wide - (k === 1 ? along * along * size * .14 : 0)));
        const pts = [s(0, 0), s(.42, w), s(1, 0), s(.42, -w)], body = mixRGB(base, tip, t * .45);
        leaf3(mesh, pts, unit3(cross3(out, d)), [base, body, mixRGB(body, tip, .6), body], [dark, dark, base, dark]);
      }
    }
  }
}

export function palmFar(mesh, seed) {
  const S = palmShape(seed), colors = [hexRGB('#34803a'), hexRGB('#286a30')], dark = hexRGB('#1b4424');
  const half = S.at(.5);
  mesh.beam(S.at(0), half, .12, '#957f61', 5); mesh.beam(half, S.top, .09, '#957f61', 5);
  for (const f of S.fronds) {
    const m = S.rib(f, .5), t = S.rib(f, 1), w = .34, c = colors[f.young ? 0 : 1];
    const side = k => [m.p[0] - f.dz * w * k, m.p[1] - .16, m.p[2] + f.dx * w * k];
    const pts = [S.top, side(1), t.p, side(-1)];
    leaf3(mesh, pts, [0, 1, 0], pts.map(() => c), pts.map(() => dark));
  }
}
/* v110.70: a tree is thousands of faces, and building each one afresh took most of the time a new Bayshore section needs
 * (one frame, so it could stutter). Each shape is now built once and copied to where it stands. */
const stamps = new Map(), PALMS = 12, TREES = 8;
export function stampTree(mesh, kind, x, z, seed) {
  const k = modulo(Math.round(seed), kind === 'palm' ? PALMS : TREES), key = kind + k;
  let s = stamps.get(key);
  if (!s) { s = new Geometry(); if (kind === 'palm') palm(s, 0, 0, 8, 37 + k * 211); else shadeTree(s, 0, 0, 11 + k * 7); stamps.set(key, s); }
  const o = mesh.positions.length / 3, P = s.positions, N = s.normals, C = s.colors, I = s.indices;
  for (let i = 0; i < P.length; i += 3) mesh.positions.push(P[i] + x, P[i + 1], P[i + 2] + z);
  for (let i = 0; i < N.length; i++) mesh.normals.push(N[i]);
  for (let i = 0; i < C.length; i++) mesh.colors.push(C[i]);
  for (let i = 0; i < I.length; i++) mesh.indices.push(o + I[i]);
}

/* Tapered round tube through a list of [point, radius, rgb], smooth-shaded round its axis (no end caps). */
export function taperedTube(g, stations, sides = 8) {
  const rings = stations.map(([p, r, c], i) => {
    const a = stations[Math.max(0, i - 1)][0], b = stations[Math.min(stations.length - 1, i + 1)][0];
    const d = unit3([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const u = unit3(cross3(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross3(d, u);
    return Array.from({ length: sides }, (_, k) => {
      const t = k / sides * Math.PI * 2, n = [0, 1, 2].map(j => u[j] * Math.cos(t) + v[j] * Math.sin(t));
      return { p: p.map((q, j) => q + n[j] * r), n, c };
    });
  });
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const q = [rings[i - 1][k], rings[i - 1][(k + 1) % sides], rings[i][(k + 1) % sides], rings[i][k]];
    // rings can turn relative to each other where the axis passes vertical; face each quad outward from its own middle
    face3(g, q.map(e => e.p), q.map(e => e.n), q.map(e => e.c));
  }
}

/* Broadleaf shade tree (remodel): the same trunk height and crown spread as the v109 tree, so placement and the
 * 0.32 m trunk collider still fit. A root-flared, tapering trunk divides into limbs that reach into the crown; the
 * crown is a dome of uneven, lobed leaf masses with loose sprigs of leaves breaking up their outline. */
export function shadeTree(mesh, x, z, seed) {
  const rng = random(seed * 97 + 5);
  const hU = (400 + (seed % 5) * 45) / 120, RU = Math.min(4.2, (470 + (seed % 4) * 60) / 120);
  const bark = hexRGB('#6b5f4e'), barkD = hexRGB('#4f463a'), fork = [x, hU * .62, z];
  taperedTube(mesh, [[[x, -.05, z], .27, barkD], [[x, .22, z], .19, bark], [[x, hU * .35, z], .16, bark], [fork, .15, bark]], 8);
  const R = RU * .9, H = hU + RU * .3, limbs = 5, spin = rng() * 6.28;
  for (let i = 0; i < limbs; i++) {
    const a = spin + i / limbs * Math.PI * 2, reach = RU * (.42 + rng() * .2), rise = hU + RU * (.05 + rng() * .2);
    const end = [x + Math.cos(a) * reach, rise, z + Math.sin(a) * reach];
    const bend = [x + Math.cos(a) * reach * .4, fork[1] + (rise - fork[1]) * .62, z + Math.sin(a) * reach * .4];
    taperedTube(mesh, [[fork, .1, bark], [bend, .08, bark], [end, .035, barkD]], 5);
  }
  const SH = hexRGB('#28492a'), MID = hexRGB('#4a8634'), HI = hexRGB('#86b54c');
  const tone = (ny, k) => ny > .45 ? mixRGB(MID, HI, Math.min(1, (ny - .45) / .5) * k) : mixRGB(SH, MID, Math.max(0, Math.min(1, (ny + .6) / 1.05)));
  const masses = 12, slices = 10, stacks = 6;
  for (let i = 0; i < masses; i++) {
    // one mass on top, the rest spiralling out to the rim, lower toward the edge
    const d = i ? Math.sqrt((i + .3) / masses) : 0, th = spin + i * 2.4, size = R * (.47 - d * .1 + rng() * .07);
    const c = [x + Math.cos(th) * d * R * .9, H + R * (.34 - d * d * .42) + (rng() - .5) * .25, z + Math.sin(th) * d * R * .9];
    const p1 = rng() * 6.28, p2 = rng() * 6.28, bright = .7 + rng() * .3;
    const at = (r, k) => {
      const ph = Math.PI * r / stacks, a = 2 * Math.PI * (k % slices) / slices, n = [Math.sin(ph) * Math.cos(a), Math.cos(ph), Math.sin(ph) * Math.sin(a)];
      const lobe = size * (1 + Math.sin(ph) * (.11 * Math.sin(3 * a + p1) + .07 * Math.sin(5 * a + p2)) + .05 * Math.sin(4 * ph + p1) * Math.sin(ph));
      return { p: [c[0] + n[0] * lobe, c[1] + n[1] * lobe * (n[1] < 0 ? .55 : .8), c[2] + n[2] * lobe], n, c: tone(n[1], bright) };
    };
    for (let r = 0; r < stacks; r++) for (let k = 0; k < slices; k++) {
      const q = r === 0 ? [at(0, k), at(1, k + 1), at(1, k)] : r === stacks - 1 ? [at(r, k), at(r, k + 1), at(stacks, k)]
        : [at(r, k), at(r, k + 1), at(r + 1, k + 1), at(r + 1, k)];
      face3(mesh, q.map(e => e.p), q.map(e => e.n), q.map(e => e.c));
    }
    for (let k = 0; k < 18; k++) {
      const e = at(1 + Math.floor(rng() * (stacks - 2)), Math.floor(rng() * slices)), l = .15 + rng() * .1, w = l * .42, turn = rng() < .5 ? -1 : 1;
      const side = unit3(cross3(e.n, [.2, 1, .1])), out = unit3([e.n[0] * .45 + side[0] * turn, e.n[1] * .3 - .1, e.n[2] * .45 + side[2] * turn]);
      const pt = (f, g2) => [0, 1, 2].map(j => e.p[j] + out[j] * l * f + side[j] * w * g2);
      const pts = [pt(-.25, 0), pt(.35, 1), pt(1, 0), pt(.35, -1)], lit = mixRGB(e.c, HI, .25);
      face3(mesh, pts, pts.map(() => e.n), pts.map(() => lit));
      const back = e.n.map(v => -v); face3(mesh, pts, pts.map(() => back), pts.map(() => SH));
    }
  }
}

/* v110.69: the same tree from far away: its trunk and the same leaf masses in the same places, in a few faces each. It
 * draws its random numbers in shadeTree's order, so both versions of a seed match. */
export function shadeTreeFar(mesh, seed) {
  const rng = random(seed * 97 + 5), hU = (400 + (seed % 5) * 45) / 120, RU = Math.min(4.2, (470 + (seed % 4) * 60) / 120);
  const R = RU * .9, H = hU + RU * .3, spin = rng() * 6.28, masses = 12, stacks = 6, slices = 10;
  for (let i = 0; i < 5; i++) { rng(); rng(); }                         // the limbs' numbers
  mesh.beam([0, -.05, 0], [0, H, 0], .16, '#6b5f4e', 4);
  for (let i = 0; i < masses; i++) {
    const d = i ? Math.sqrt((i + .3) / masses) : 0, th = spin + i * 2.4, size = R * (.47 - d * .1 + rng() * .07);
    const c = [Math.cos(th) * d * R * .9, H + R * (.34 - d * d * .42) + (rng() - .5) * .25, Math.sin(th) * d * R * .9];
    rng(); rng(); rng();                                                // lobes and brightness
    for (let k = 0; k < 18; k++) for (let q = 0; q < 4; q++) rng();     // its loose leaves
    mesh.ellipsoid(c[0], c[1], c[2], size, size * .72, size, i % 3 ? '#4f8a38' : '#5f9a40', 6, 3);
  }
  void stacks; void slices;
}

/* v109 Bayshore condo (legacy drawBuilding, bay condo): a long slab along the road, 14-26 storeys of 3.3 m,
 * floor-to-ceiling blue-grey glass reflecting the sky (lighter up high) with mullions every ~1.7 m, a white
 * balcony slab on every floor projecting 1.6 m toward the road and wrapping the ends, translucent cyan glass
 * railings, off-white end and back walls. u = along the road, v = away from the road. */
function glassTower(mesh, windows, x, z, length, depth, floors, seed, heading = 0, rails = null) {
  const FH = 3.3, height = floors * FH, c = Math.cos(heading), s = Math.sin(heading);
  const P = (u, y, v) => [x + c * u + s * v, y, z - s * u + c * v];
  const box = (target, u, y, v, w, h, d, color, top = color) => target.box(x + c * u + s * v, y, z - s * u + c * v, w, h, d, color, top, heading);
  const wall = ['#f4f2ec', '#eef1f2', '#f1ece2'][seed % 3], end = '#c9cfd2';
  const L = length, D = depth, slab = 1.6;
  // core walls (back and ends), glass face toward the road (v = -D/2)
  box(mesh, 0, 0, D * .1, L, height, D * .8, wall, '#e9ebea');
  for (const su of [-1, 1]) box(mesh, su * L / 2, 0, 0, .3, height, D, end);
  for (let k = 0; k < floors; k++) {
    const y0 = k * FH + .28, y1 = (k + 1) * FH - .1, t = k / Math.max(1, floors - 1);
    // floor-to-ceiling glass, lighter toward the sky on upper floors
    const g = mixRGB(hexRGB('#6f9cc4'), hexRGB('#b4d3ea'), .25 + t * .55), gh = '#' + g.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    const face = [P(-L / 2 + .3, y0, -D / 2), P(L / 2 - .3, y0, -D / 2), P(L / 2 - .3, y1, -D / 2), P(-L / 2 + .3, y1, -D / 2)];
    windows.polygon(face, gh, face.map(() => [-s, 0, -c]));
    for (const su of [-1, 1]) {           // end glass wraps the near corners
      const e = [P(su * L / 2 + su * .16, y0, -D / 2 + .3), P(su * L / 2 + su * .16, y0, -D / 2 + D * .45), P(su * L / 2 + su * .16, y1, -D / 2 + D * .45), P(su * L / 2 + su * .16, y1, -D / 2 + .3)];
      windows.polygon(su > 0 ? e.slice().reverse() : e, gh);
    }
  }
  // mullions on the glass face
  for (let u = -L / 2 + 1.67; u < L / 2 - .5; u += 1.67) box(mesh, u, 0, -D / 2 - .04, .09, height, .08, wall);
  // balcony slabs every floor (top = roof parapet), wrapping both ends; translucent rails
  for (let k = 1; k <= floors; k++) {
    const y = k * FH - .28;
    box(mesh, 0, y, -D / 2 - slab / 2 + .05, L + slab * 2, .28, slab, '#f7f7f4', '#e9ebea');
    // end slabs start where the front slab ends (no overlapping corner with identical top faces)
    for (const su of [-1, 1]) box(mesh, su * (L / 2 + slab / 2), y + .001, -D / 4 + .05, slab - .002, .278, D / 2 - .1, '#f7f7f4', '#e9ebea');
    if (rails && k < floors) {
      box(rails, 0, y + .28, -D / 2 - slab + .05, L + slab * 2, 1.05, .04, '#bfe0e6');
      for (const su of [-1, 1]) box(rails, su * (L / 2 + slab - .05), y + .28, -D / 4, .04, 1.05, D / 2, '#bfe0e6');
    }
  }
  box(mesh, 0, height, D * .1, L * .5, 2.2, D * .5, '#dcdfdf');      // roof plant
  // v110.70: a parapet, what stands on the roof round that plant, and the lobby door (drawn only)
  const flat = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => { const p = P(u, 0, v); return [p[0], p[2]]; });
  const v0 = D * .1 - D * .4, v1 = D * .1 + D * .4;
  parapet({ trim: mesh }, flat(-L / 2, L / 2, v0, v1), flat(-L / 2 + .25, L / 2 - .25, v0 + .25, v1 - .25), height, .7, wall);
  rooftop({ trim: mesh }, flat(-L / 2, L / 2, v0, v1), height, { kind: 'condo', seed: seed % 9973, floors, avoid: [flat(-L * .25, L * .25, D * -.15, D * .35)] });
  const a = P(-L / 2, 0, -D / 2), b = P(L / 2, 0, -D / 2);
  entrance({ trim: mesh }, { a: [a[0], a[2]], b: [b[0], b[2]], l: L, d: [c, -s], n: [-s, -c] }, { frame: '#dfe3e4', canopy: '#3f4b54' });
}

function building(mesh, windows, x, z, width, depth, floors, kind, seed, heading = 0) {
  const rng = random(seed), level = 3.04, height = floors * level;
  const wall = ['#f3ece0', '#f7f4ee', '#efe2cf', '#f2dfd6', '#e7edf0'][Math.floor(rng() * 5)];
  const palette = ['#c4475a', '#2f8f86', '#e3a03c'];
  const buildingBox = (target, u, y, v, w, h, d, color, top = color) => {
    const c = Math.cos(heading), s = Math.sin(heading);
    target.box(x + c * u + s * v, y, z + c * v - s * u, w, h, d, color, top, heading);
  };
  const c = Math.cos(heading), s = Math.sin(heading);
  function pane(u, v, y, width, height, side, face, color) {
    const point = (offset, h) => {
      const a = face ? u : u + offset;
      const b = face ? v + offset : v;
      return [x + c * a + s * b, h, z + c * b - s * a];
    };
    const points = [point(-width / 2, y), point(width / 2, y),
      point(width / 2, y + height), point(-width / 2, y + height)];
    windows.polygon(side * (face ? -1 : 1) > 0 ? points : points.reverse(), color);
  }
  buildingBox(mesh, 0, -.08, 0, width, height, depth, wall, '#ddd6ca');
  buildingBox(mesh, 0, -.02, 0, width + .35, .28, depth + .35, '#86827c');
  buildingBox(mesh, 0, height - .19, 0, width + .46, .27, depth + .42, '#f2ece2');
  buildingBox(mesh, 0, height - .08, 0, width * .43, .86, depth * .55, '#c9c4bc');
  if (kind === 'grove') {
    for (const side of [-1, 1]) {
      const edge = side * (depth / 2 + .07);
      buildingBox(mesh, 0, .55, edge, width - .48, 2.2, .15, '#383b3f');
      // Slanted fabric awning (stripes), valance, plain sign band above (no lettering), recessed doors.
      const awn = palette[modulo(seed, 3)];
      for (let k = 0; k < 8; k++) {
        const u0 = -width / 2 + width * k / 8, u1 = u0 + width / 8, col = k % 2 ? '#f4efe6' : awn;
        const P = (u, v, y) => { const a = u, b = side * v; return [x + c * a + s * b, y, z + c * b - s * a]; };
        const q = [P(u0, depth / 2 + .1, 3.0), P(u1, depth / 2 + .1, 3.0), P(u1, depth / 2 + 1.25, 2.55), P(u0, depth / 2 + 1.25, 2.55)];
        mesh.polygon(side > 0 ? q.slice().reverse() : q, col);
        mesh.polygon(side > 0 ? q : q.slice().reverse(), '#cfc6b8');
      }
      buildingBox(mesh, 0, 2.38, side * (depth / 2 + 1.25), width + .02, .2, .05, awn);
      buildingBox(mesh, 0, 3.1, side * (depth / 2 + .06), width * .7, .55, .08, ['#2c4a5a', '#f2efe7', '#7a2f3a'][modulo(seed + 1, 3)]);
      // v110.70: framed glass doors beside the end windows (the old ones were behind the shopfront panel)
      for (const du of [-.437, .437]) {
        const u = du * width, at = side * (depth / 2 + .17);
        buildingBox(mesh, u, .0, at, 1.12, 2.32, .1, '#e7e1d5'); buildingBox(mesh, u, .1, at + side * .04, .92, 2.1, .06, '#4d6b7d');
        buildingBox(mesh, u, .1, at + side * .065, .92, .24, .03, '#2b3a44'); buildingBox(mesh, u + .34, .95, at + side * .09, .04, .5, .04, '#d8dde0');
        buildingBox(mesh, u, -.02, at + side * .3, 1.3, .1, .5, '#b5aea3');
      }
      for (let column = 0; column < 5; column++) {
        const u = width * (.16 * column - .32);
        const color = column % 2 ? '#cdb898' : '#a8977c';
        pane(u, edge + side * .09, .76, width * .134, 1.58, side, false, color);
        buildingBox(mesh, u, .72, edge + side * .12, .045, 1.68, .04, '#45494d');
      }
    }
  }
  const columns = Math.max(3, Math.round(width / 3.1));
  const sideColumns = Math.max(2, Math.round(depth / 3.25));
  // Pilasters between window bays on both long faces, and rooftop plant.
  for (const side of [-1, 1]) for (let col = 0; col <= columns; col++) {
    const u = (col / columns - .5) * width;
    buildingBox(mesh, u, kind === 'grove' ? 3.3 : 0, side * (depth / 2 + .08), .28, height - (kind === 'grove' ? 3.4 : .1), .12, wall === '#cfe2f3' ? '#eef4f8' : '#fbf7ef');
  }
  { // v110.70: a parapet and roof items round the raised middle of the roof (drawn only)
    const flat = (w, d) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + c * u + s * v, z + c * v - s * u]);
    parapet({ trim: mesh }, flat(width / 2 + .2, depth / 2 + .18), flat(width / 2 - .05, depth / 2 - .07), height + .08, .5, '#f2ece2');
    rooftop({ trim: mesh }, flat(width / 2, depth / 2), height + .08, { kind: 'shop', seed: modulo(seed, 9973), floors, avoid: [flat(width * .215, depth * .275)] });
  }
  for (let floor = kind === 'grove' ? 1 : 0; floor < floors; floor++) {
    const y = floor * level + .78;
    const glass = rng() < .3 ? '#7aa6cf' : '#6795c2';   // v109 bluish windows
    for (const side of [-1, 1]) {
      for (let col = 0; col < columns; col++) {
        const u = ((col + .5) / columns - .5) * width;
        pane(u, side * (depth / 2 + .06), y, width / columns * .60, 1.31, side, false, rng() < .16 ? '#a9cbe6' : glass);
        buildingBox(mesh, u, y - .12, side * (depth / 2 + .05), width / columns * .70, .1, .14, '#f4f1ea');   // sill
      }
      buildingBox(mesh, 0, y + 1.42, side * (depth / 2 + .03), width * .98, .16, .08, '#f4f1ea');           // head band
      for (let col = 0; col < sideColumns; col++) {
        const v = ((col + .5) / sideColumns - .5) * depth;
        pane(side * (width / 2 + .06), v, y, depth / sideColumns * .57, 1.31, side, true, rng() < .15 ? '#a9cbe6' : glass);
      }
      if (kind === 'condo') {
        buildingBox(mesh, 0, y - .27, side * (depth / 2 + .40), width * .92, .19, .84, '#eeede8');
        buildingBox(mesh, 0, y - .07, side * (depth / 2 + .78), width * .90, .47, .045, '#9cc4e4');
        buildingBox(mesh, 0, y + .40, side * (depth / 2 + .78), width * .90, .05, .07, '#e9eaea');            // top rail
        buildingBox(mesh, side * (width / 2 + .40), y - .27, 0, .84, .19, depth * .92, '#eeede8');
        buildingBox(mesh, side * (width / 2 + .78), y - .07, 0, .045, .47, depth * .90, '#9cc4e4');
      }
    }
  }
}

function sailboat(mesh, x, z, length, heading, seed) {
  const c = Math.cos(heading), s = Math.sin(heading), water = -.955;
  const point = (px, py, pz) => [x + c * px + s * pz, water + py, z - s * px + c * pz];
  mesh.loft([-length * .49, -length * .32, length * .25, length * .51], [
    [length * .08, length * .106, -.19, .32], [length * .11, length * .15, -.23, .45],
    [length * .085, length * .125, -.19, .5], [.027, .035, -.07, .62]
  ], seed % 4 === 0 ? '#2b3e5d' : '#f3f3ef', '#ffffff', point);
  mesh.loft([-length * .21, length * .14], [[length * .077, length * .064, .34, .78],
    [length * .065, length * .058, .43, .72]], '#d9dad4', '#fbfbf8', point);
  const mast = length * .91;
  mesh.beam(point(0, .43, .08), point(0, mast + .4, .08), .035, '#cfd4d7', 5);
  mesh.beam(point(0, 1.02, .08), point(.14, 1.02, -length * .42), .027, '#b8bdc1', 5);
  // v110.70: rigging, a spreader, cabin windows and a tiller
  for (const side of [-1, 1]) {
    mesh.beam(point(side * length * .12, .5, -.1), point(side * length * .055, mast * .62, .08), .012, '#9aa2a7', 3);
    mesh.beam(point(side * length * .055, mast * .62, .08), point(0, mast + .3, .08), .012, '#9aa2a7', 3);
    mesh.beam(point(side * length * .072, .58, -length * .14), point(side * length * .062, .58, length * .08), .05, '#26323c', 4);
  }
  mesh.beam(point(-length * .055, mast * .62, .08), point(length * .055, mast * .62, .08), .02, '#cfd4d7', 4);
  mesh.beam(point(0, mast + .38, .08), point(0, .5, -length * .48), .012, '#9aa2a7', 3);
  mesh.beam(point(0, .62, -length * .46), point(.1, .8, -length * .34), .025, '#8a6b4e', 4);
  const mainsail = [point(0, mast + .36, .07), point(.14, 1.08, -length * .42), point(0, 1.08, .06)];
  const jib = [point(0, mast * .75, .13), point(0, .72, .15), point(-.16, .7, length * .46)];
  for (const face of [mainsail, jib]) {
    mesh.polygon(face, '#fbfbf6');
    mesh.polygon([...face].reverse(), '#e1e4e2');
  }
}

/* Motor yacht: white hull with a dark boot stripe, superstructure with dark glazing, flybridge and rail. */
function motorYacht(mesh, x, z, length, heading, seed) {
  const c = Math.cos(heading), s = Math.sin(heading), water = -.955;
  const point = (px, py, pz) => [x + c * px + s * pz, water + py, z - s * px + c * pz];
  const L = length, B = L * .28;
  mesh.loft([-L * .5, -L * .2, L * .25, L * .5], [[B * .44, B * .5, -.15, .55], [B * .5, B * .5, -.32, .7],
    [B * .46, B * .5, -.3, .78], [.05, .08, .1, .9]], '#f4f4f1', '#e9e3d6', point);
  mesh.loft([-L * .5, L * .48], [[B * .505, B * .505, -.05, .12], [.08, .1, .12, .3]], '#1f3550', '#1f3550', point);
  mesh.loft([-L * .32, L * .18], [[B * .38, B * .34, .7, 1.55], [B * .36, B * .28, .7, 1.45]], '#f6f6f3', '#ffffff', point);
  mesh.loft([-L * .28, L * .14], [[B * .385, B * .345, .95, 1.35], [B * .365, B * .29, .95, 1.3]], '#26323c', '#26323c', point);
  mesh.loft([-L * .26, 0], [[B * .3, B * .26, 1.55, 2.05], [B * .28, B * .22, 1.55, 1.95]], '#f6f6f3', '#ffffff', point);
  mesh.beam(point(0, 2.05, -L * .1), point(0, 2.9, -L * .12), .03, '#d6dadd', 4);
  mesh.beam(point(-B * .4, .95, L * .3), point(B * .4, .95, L * .3), .015, '#c9ced2', 4);
  // v110.70: bow rails on posts, portholes, a radar arch and a swim step
  for (const side of [-1, 1]) {
    const rail = [[.46, .12], [.43, .25], [.28, .38], [.06, .48]].map(([w, l], k) => point(side * B * w, 1.22 + k * .05, L * l));
    for (let k = 1; k < rail.length; k++) mesh.beam(rail[k - 1], rail[k], .018, '#d6dadd', 4);
    for (const p of rail) mesh.beam([p[0], p[1] - .5, p[2]], p, .014, '#d6dadd', 3);
    for (const l of [-.1, 0, .1]) { const q = point(side * B * .505, .42, L * l), r = point(side * B * .515, .42, L * l); mesh.beam(q, r, .09, '#26323c', 8); }
    mesh.beam(point(side * B * .24, 1.95, -L * .2), point(side * B * .18, 2.55, -L * .16), .05, '#e9ecec', 4);
  }
  mesh.beam(point(-B * .18, 2.55, -L * .16), point(B * .18, 2.55, -L * .16), .05, '#e9ecec', 4);
  mesh.loft([-L * .56, -L * .49], [[B * .36, B * .36, .1, .2], [B * .4, B * .4, .1, .2]], '#b08a60', '#c39c70', point);
}

function lamp(mesh, glow, pose, side) {
  const c = Math.cos(pose.heading), s = Math.sin(pose.heading);
  const p = (x, y, z) => [pose.x + c * x + s * z, y, pose.z - s * x + c * z];
  const points = [p(0, .013, 0), p(0, 5.7, 0), p(side * .22, 6.15, 0), p(side * 1.08, 6.2, 0)];
  // v110.70: a stepped base and a tapered pole; the base and lamp keep their size and place
  mesh.box(pose.x, .005, pose.z, .35, .18, .35, '#8f8d88'); mesh.box(pose.x, .185, pose.z, .24, .22, .24, '#5f6469', '#777d82', pose.heading);
  const steel = [.3, .32, .34]; taperedTube(mesh, [[p(0, .3, 0), .085, [.22, .24, .26]], [p(0, 1.1, 0), .068, steel], [points[1], .048, steel]], 7);
  taperedTube(mesh, [[points[1], .048, steel], [points[2], .042, steel], [points[3], .034, steel]], 5);
  mesh.box(points.at(-1)[0], 6.12, points.at(-1)[2], .37, .13, .24, '#5b6065', '#9aa0a5', pose.heading);
  glow.box(points.at(-1)[0], 6.10, points.at(-1)[2], .28, .025, .19, '#eac39c', '#ffe2bc', pose.heading);
}

function promenade(mesh, start, end) {
  for (let s = start + 4; s < end; s += 4) {
    const a = roadPose(s, 16.8), b = roadPose(Math.min(s + 4, end), 16.8);
    mesh.box(a.x, 0, a.z, .073, .97, .073, '#6b7277'); mesh.box(a.x, 0, a.z, .17, .035, .17, '#565d62', '#7b8388', a.heading); mesh.box(a.x, .97, a.z, .11, .035, .11, '#565d62', '#8b9398', a.heading);
    if (s + 3 < end) {
      for (const height of [.43, .67, .91]) {
        mesh.beam([a.x, height, a.z], [b.x, height, b.z], .027, '#6b7277', 4);
      }
    }
  }
}

function crossesBuilding(from, to, b) {
  // Clip the camera-to-car segment against the building's oriented bounding box.
  const fx = from.x - b.x, fz = from.z - b.z;
  const tx = to.x - b.x, tz = to.z - b.z;
  const start = [fx * b.cos - fz * b.sin, from.y, fx * b.sin + fz * b.cos];
  const end = [tx * b.cos - tz * b.sin, to.y, tx * b.sin + tz * b.cos];
  let enter = 0, exit = 1;
  for (let axis = 0; axis < 3; axis++) {
    const delta = end[axis] - start[axis];
    if (Math.abs(delta) < 1e-6) {
      if (start[axis] < b.min[axis] || start[axis] > b.max[axis]) return false;
      continue;
    }
    const a = (b.min[axis] - start[axis]) / delta;
    const z = (b.max[axis] - start[axis]) / delta;
    enter = Math.max(enter, Math.min(a, z));
    exit = Math.min(exit, Math.max(a, z));
    if (enter > exit) return false;
  }
  return enter < 1 && exit > 0;
}

export function buildWorld(app) {
  const device = app.graphicsDevice;
  // Windows: glossy and sun-lit by day (reflective glass), self-lit after dark.
  // Balcony railings: translucent light-cyan glass, as in the legacy condos.
  const railGlass = material(.9); railGlass.blendType = pc.BLEND_NORMAL; railGlass.opacity = .42; railGlass.depthWrite = false; railGlass.update();
  // Scenery: a soft self-lit fill (sky bounce) so white walls and balcony slabs read white like v109.
  const surface = material(.06); surface.emissiveVertexColor = true; surface.emissive.set(.32, .33, .35); surface.update();
  const asphalt = asphaltMaterial(device), bay = waterMaterial(), glow = material(0, false);   // windows: self-lit sky-tinted glass (v109 flat reflective panes)
  // Windows, railings and road markings lie on other surfaces: bias them toward the camera so they never flicker.
  for (const m of [glow, railGlass]) { m.depthBias = -1; m.slopeDepthBias = -2; m.update(); }
  // Kerbs and road markings: the scenery material with the same bias (they sit millimetres above the road).
  const markings = material(.06); markings.emissiveVertexColor = true; markings.emissive.set(.32, .33, .35); markings.depthBias = -1; markings.slopeDepthBias = -2; markings.update();
  const chunks = new Map();
  const active = { triangles: 0, water: bay, update, obstacles, updateBuildingVisibility };
  const occludedBuildings = new Set();
  let center = NaN;

  function create(index) {
    const start = index * chunkSize, end = start + chunkSize;
    const land = new Geometry(), water = new Geometry(), boats = new Geometry();
    const colliders = [], buildings = [];
    function obstacle(p, width, length) {
      colliders.push({ ...p, width: width / 2, length, speed: 0 });
    }
    for (let s = start; s < end; s += 4) {
      const a = roadPose(s, 17.2), b = roadPose(s + 4, 17.2);
      const bank = (p, y) => [p.x, y, p.z];
      const outside = (p, x, y) => [x, y, p.z];
      land.polygon([outside(a, 300, -.031), bank(a, -.031), bank(b, -.031), outside(b, 300, -.031)], '#6a8a48');
      // Bay in strips away from the sea wall; vertex colour red = shallowness (1 at the wall, 0 offshore),
      // read by the water shader. The far shore (land + skyline) begins ~430 m out.
      const across = [[a.x, 1], [a.x - 9, .75], [a.x - 40, .25], [a.x - 120, 0], [-430 + a.x * .2, 0]];
      for (let k = 1; k < across.length; k++) {
        const [x0, s0] = across[k - 1], [x1, s1] = across[k], dx = b.x - a.x;
        const q = [[x0, -.96, a.z], [x1, -.96, a.z], [x1 + dx, -.96, b.z], [x0 + dx, -.96, b.z]];
        const first = water.colors.length;
        water.polygon(q, '#ffffff');
        [s0, s1, s1, s0].forEach((v, i) => { water.colors[first + i * 4] = v; });
      }
      const far = -430 + a.x * .2, farB = -430 + b.x * .2;
      land.polygon([[far, -.55, a.z], [farB, -.55, b.z], [-820, -.55, b.z], [-820, -.55, a.z]], '#6f8a55');
      land.polygon([[far, -.96, a.z], [farB, -.96, b.z], [farB, -.55, b.z], [far, -.55, a.z]], '#d8cdb2');
    }
    // Far shore skyline: downtown/Brickell towers across the bay, simple shells with floor bands.
    {
      const rng = random(index * 7919 + 13);
      for (let t = 0; t < 3; t++) {
        const z = start + rng() * chunkSize, x = -455 - rng() * 110, w = 18 + rng() * 22, d = 18 + rng() * 16;
        const h = 40 + rng() * (modulo(index, 5) === 0 ? 150 : 80);
        const tint = ['#d9dde0', '#c7d3dc', '#e6e0d4', '#b9c8d3', '#dfe4e6'][Math.floor(rng() * 5)];
        land.box(x, -.55, z, w, h, d, tint, '#c8ccd0');
        for (let f = 6; f < h; f += 6.5) land.box(x, f - .55, z, w + .3, 1.1, d + .3, '#7f97aa', '#7f97aa');
        // v110.70: stepped tops, and a mast on the tall ones
        land.box(x, h - .55, z, w * .72, 5, d * .72, tint, '#c8ccd0'); if (h > 70) land.box(x, h + 4.45, z, w * .4, 6, d * .4, tint, '#c8ccd0');
        if (h > 95) land.beam([x, h + 10, z], [x, h + 28, z], .5, '#aab4bb', 4);
      }
    }
    band(land, start, end, 14, 17.2, .008, '#cfc8bb');
    riser(land, start, end, 17.2, -.96, .008, '#c2b8a3', -1);
    if (modulo(index, 2) === 0) {
      const p = roadPose(start + 22, 31 + modulo(index * 19, 44));
      sailboat(boats, p.x, p.z, 5 + modulo(index * 7, 9), p.heading + .38, modulo(index, 20));
    }
    if (modulo(index, 3) !== 1) {
      const p = roadPose(start + 44, 55 + modulo(index * 29, 120));
      motorYacht(boats, p.x, p.z, 9 + modulo(index * 5, 9), p.heading + (modulo(index, 2) ? .3 : -2.6), index);
    }
    const road = new Geometry(), trim = new Geometry(), props = new Geometry(), windows = new Geometry();
    road.uvs = [];
    band(road, start, end, -roadEdge, roadEdge, 0, '#4a4d52');
    for (const side of [-1, 1]) {
      const edges = (a, b) => [side * a, side * b].sort((x, y) => x - y);
      band(trim, start, end, ...edges(7.15, roadEdge), .004, '#3c3e42');
      band(trim, start, end, ...edges(roadEdge, roadEdge + .21), .135, '#d6d1c6');
      band(trim, start, end, ...edges(roadEdge + .21, roadEdge + 2.38), .113, '#bdb7ab');
      band(trim, start, end, ...edges(roadEdge + .21, roadEdge + .29), .118, '#dcd7cc');
      riser(trim, start, end, side * roadEdge, 0, .135, '#a29d93', side);
      riser(trim, start, end, side * (roadEdge + .21), .113, .135, '#a29d93', -side);
      riser(trim, start, end, side * (roadEdge + 2.38), -.031, .113, '#8f8a82', -side);
      band(trim, start, end, ...edges(7.05, 7.16), .009, '#ecddc1');
      if (side > 0) {
        band(trim, start, end, 7.25, 7.69, .008, '#7d4a46');
      }
    }
    band(trim, start, end, -.22, -.11, .009, '#e1b657');
    band(trim, start, end, .11, .22, .009, '#e1b657');
    for (let s = start; s < end; s += 12) {
      for (const side of [-1, 1]) {
        const x = side * laneWidth;
        band(trim, s, Math.min(s + 3.4, end), x - .058, x + .058, .01, '#eee0c9');
      }
    }
    if (modulo(index, 3) === 2 && end - start > 12) {
      for (let x = -6.9; x < 7; x += .95) band(trim, start + 5, start + 7.35, x, x + .52, .013, '#e4d5bc', 1);
      band(trim, start + 10.8, start + 11.05, -6.95, -.35, .012, '#dfcfb9', 1);
    }

    function addBuilding(p, heading, width, front, back, height, build) {
      const walls = new Geometry(), glass = new Geometry(), balconies = new Geometry();
      build(walls, glass, balconies, heading);
      buildings.push({
        x: p.x, z: p.z, cos: Math.cos(heading), sin: Math.sin(heading),
        min: [-width / 2, -.08, front], max: [width / 2, height, back],
        surfaces: [[walls, surface], [glass, glow], [balconies, railGlass]]
      });
    }
    const grove = modulo(index + 3, 17) < 4;   // v109 Bayshore mix: about a quarter low-rise Grove shops, the rest glass condos
    promenade(props, start, end);
    for (let s = start + 5; s < end; s += 13.5) {
      const i = Math.round(s * 13);
      const street = roadPose(s, 10.94), inner = roadPose(s + 2.2, -11.21);
      stampTree(props, 'palm', street.x, street.z, i);
      stampTree(props, i % 5 !== 0 ? 'tree' : 'palm', inner.x, inner.z, i + 1);
      obstacle(street, .31, .31);
      obstacle(inner, .36, .36);
      if (i % 2 === 0) lamp(props, windows, roadPose(s + 4.5, -9.95), -1);
      if (i % 3 === 0) {
        const bench = roadPose(s + 3, 12.6);
        // v110.70: slats on two iron legs, the same size as the old solid bench
        for (const e of [-.62, .62]) { const leg = roadPose(s + 3 + e, 12.6), up = roadPose(s + 3 + e, 12.91); props.box(leg.x, -.025, leg.z, .58, .39, .07, '#3f484d', '#3f484d', bench.heading); props.box(up.x, .36, up.z, .05, .45, .06, '#3f484d', '#3f484d', bench.heading); }
        for (const l of [12.36, 12.52, 12.68, 12.84]) { const q = roadPose(s + 3, l); props.box(q.x, .365, q.z, .13, .04, 1.52, '#8a6b4e', '#a27c56', bench.heading); }
        for (const y of [.5, .68]) { const q = roadPose(s + 3, 12.88); props.box(q.x, y, q.z, .04, .12, 1.52, '#8a6b4e', '#9c7b5c', bench.heading); }
      }
    }
    if (grove) {
      for (let s = start + 11; s < end; s += 24) {
        const p = roadPose(s, -21), floors = 3 + modulo(Math.floor(s / 24), 3);
        const width = 14.4 + modulo(s, 5), length = 13 + modulo(s, 3);
        p.heading += Math.PI / 2;
        addBuilding(p, p.heading, width + .46, -length / 2 - 1.28, length / 2 + 1.28, floors * 3.04 + 1,
          (walls, glass, _rails, heading) => building(walls, glass, p.x, p.z, width, length, floors, 'grove', Math.round(s), heading));
        obstacle(p, width, length);
      }
    } else {
      // v109 Bayshore condos: an 18.7 m slab every 22 m, street face 18 m from the centreline.
      for (let s = start + 2; s < end; s += 22) {
        const lot = Math.round(s / 22), seed = (Math.imul(lot, 2654435761) ^ 0x51ed) >>> 0;
        if (seed % 6 === 0) continue;
        const depth = 20 + (seed >> 9) % 4 * 2.5, centre = 18 + ((seed >> 7) % 3) * .9 + depth / 2;   // deep slabs (20-27.5 m back from the street face)
        const p = roadPose(s + 9.35, -centre);
        const floors = 14 + seed % 13;
        addBuilding(p, p.heading + Math.PI / 2, 21.9, -depth / 2 - 1.6, depth / 2, floors * 3.3 + 2.2,
          (walls, glass, balconies, heading) => glassTower(walls, glass, p.x, p.z, 18.7, depth, floors, seed, heading, balconies));
        obstacle({ ...p }, 18.7 + 3.2, depth + 1.6);
      }
    }
    const surfaces = [[road, asphalt], [trim, markings], [land, surface], [water, bay],
      [windows, glow], [boats, surface]];
    let triangles = surfaces.reduce((sum, [shape]) => sum + shape.indices.length / 3, props.indices.length / 3);
    const meshes = surfaces.filter(([shape]) => shape.indices.length).map(([shape, mat]) => [shape.mesh(device), mat]);
    const entity = attach(app, 'Bayshore section ' + index, meshes);
    entity.render.receiveShadows = true;
    const scenery = attach(app, 'Roadside geometry', [[props.mesh(device), surface]], entity);
    scenery.render.castShadows = true;
    scenery.render.receiveShadows = true;
    for (const b of buildings) {
      const meshes = b.surfaces.filter(([shape]) => shape.indices.length).map(([shape, mat]) => {
        triangles += shape.indices.length / 3;
        return [shape.mesh(device), mat];
      });
      b.entity = attach(app, 'Roadside building', meshes, entity);
      b.entity.render.castShadows = true;
      b.entity.render.receiveShadows = true;
      for (const mesh of b.entity.render.meshInstances) mesh.castShadow = mesh.material === surface;
      delete b.surfaces;
    }
    return { triangles, entity, colliders, buildings };
  }

  function updateBuildingVisibility(from, to) {
    if (!from && !occludedBuildings.size) return;
    for (const chunk of chunks.values()) {
      for (const b of chunk.buildings) {
        const radius = Math.max(Math.abs(b.min[2]), b.max[2]) + b.max[0] + 16;
        const blocked = !!from && Math.abs(to.x - b.x) <= radius && Math.abs(to.z - b.z) <= radius &&
          crossesBuilding(from, to, b);
        if (blocked === occludedBuildings.has(b)) continue;
        b.entity.enabled = !blocked;
        if (blocked) occludedBuildings.add(b);
        else occludedBuildings.delete(b);
      }
    }
  }

  function obstacles(distance) {
    const index = Math.floor(distance / chunkSize);
    return [index - 1, index, index + 1].flatMap(key => chunks.get(key)?.colliders ?? []);
  }

  function update(distance, synchronous = false) {
    const next = Math.floor(distance / chunkSize);
    if (center !== next) {
      center = next;
      for (const [index, chunk] of chunks) {
        if (Math.abs(index - center) <= 8) continue;
        for (const building of chunk.buildings) occludedBuildings.delete(building);
        chunk.entity.destroy();
        active.triangles -= chunk.triangles;
        chunks.delete(index);
      }
    }
    for (let offset = 0; offset <= 8; offset++) {
      for (const index of offset ? [center - offset, center + offset] : [center]) {
        if (chunks.has(index)) continue;
        const chunk = create(index);
        active.triangles += chunk.triangles;
        chunks.set(index, chunk);
        if (!synchronous) return;
      }
    }
  }

  return active;
}
