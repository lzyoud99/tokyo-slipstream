import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { asphaltMaterial, timeOfDay, waterMaterial } from './playcanvas-atmosphere.mjs';
import { chunkSize, laneWidth, roadEdge, roadPose, modulo } from './playcanvas-route.mjs';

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
    if (this.uvs) for (let i = 0; i < points.length; i++) this.uvs.push(...(uv ? uv[i] : [0, 0]));
    const tint = rgba(color);
    const a = new pc.Vec3(...points[0]);
    const normal = new pc.Vec3().cross(new pc.Vec3(...points[1]).sub(a), new pc.Vec3(...points[2]).sub(a)).normalize();
    const desired = normals && new pc.Vec3(...normals[0]);
    for (const [i, point] of points.entries()) {
      this.positions.push(...point);
      this.normals.push(...(normals?.[i] ?? [normal.x, normal.y, normal.z]));
      this.colors.push(...tint);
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
        const reversed = desired && normal.dot(desired) < 0;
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

/* v109-style coconut palm: a tall, curved, ringed trunk and a crown of long feathered fronds that arch up
 * and droop, each frond a midrib with paired leaflets hanging from it. */
function palm(mesh, x, z, height, seed) {
  const rng = random(seed);
  const lean = (rng() - .5) * 2.4, leanA = rng() * Math.PI * 2, lx = Math.cos(leanA) * lean, lz = Math.sin(leanA) * lean;
  const N = 9, trunk = [];
  for (let i = 0; i <= N; i++) { const t = i / N; trunk.push([x + lx * t * t, -.03 + height * t, z + lz * t * t]); }
  for (let i = 1; i <= N; i++) mesh.beam(trunk[i - 1], trunk[i], .17 - i * .009, i % 2 ? '#7b6a55' : '#6c5c49', 7);
  const [cx, cy, cz] = trunk[N];
  mesh.ellipsoid(cx, cy - .1, cz, .32, .3, .32, '#5d4d3c', 8, 4);                      // crown boss / coconuts
  const greens = ['#3f7f37', '#4a8c3c', '#356f31', '#5a9542'];
  const fronds = 11 + Math.floor(rng() * 3);
  for (let f = 0; f < fronds; f++) {
    const a = f / fronds * Math.PI * 2 + rng() * .3, L = 3.6 + rng() * 1.4, rise = .7 + rng() * .5, droop = 2.1 + rng() * 1.3;
    const dx = Math.sin(a), dz = Math.cos(a), px = Math.cos(a), pz = -Math.sin(a);
    const rib = t => [cx + dx * L * t, cy + Math.sin(t * Math.PI * .75) * rise - t * t * droop, cz + dz * L * t];
    const col = greens[f % greens.length], dark = '#2c5427';
    const S = 12;
    for (let k = 0; k < S; k++) {
      const t0 = k / S, t1 = (k + 1) / S, A = rib(t0), B = rib(t1);
      { const w = .035, q = [[A[0] - px * w, A[1], A[2] - pz * w], [A[0] + px * w, A[1], A[2] + pz * w], [B[0] + px * w, B[1], B[2] + pz * w], [B[0] - px * w, B[1], B[2] - pz * w]];
        mesh.polygon(q, '#4d6b33'); mesh.polygon([...q].reverse(), '#3a5328'); }   // flat midrib strip
      // paired leaflets, longest mid-frond, hanging outward and down
      const len = .62 * Math.sin(Math.PI * Math.min(1, t0 * 1.15 + .08)) + .1;
      for (const side of [-1, 1]) {
        const tip = [A[0] + px * side * len + dx * .25, A[1] - len * .55, A[2] + pz * side * len + dz * .25];
        const leaf = [A, [A[0] + (B[0] - A[0]) * .6, A[1] + (B[1] - A[1]) * .6, A[2] + (B[2] - A[2]) * .6], tip];   // slender leaflet
        mesh.polygon(leaf, col); mesh.polygon([...leaf].reverse(), dark);
      }
    }
  }
}

/* Royal palms keep their own silhouette but share the feathered crown. */
function royalPalm(mesh, x, z, height, seed) { palm(mesh, x, z, height, seed); }

/* v109 "ball" tree: short trunk and a rounded crown of smooth spheres, darker underneath. */
function shadeTree(mesh, x, z, seed) {
  const rng = random(seed), h = 2.4 + rng() * .8, r = 1.5 + rng() * .5;
  mesh.beam([x, -.05, z], [x, h, z], .16, '#5c4b3d', 7);
  const balls = [[0, h + r * .55, 0, r]];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + rng() * .5, d = r * (.55 + rng() * .25);
    balls.push([Math.cos(a) * d, h + r * (.25 + rng() * .6), Math.sin(a) * d, r * (.55 + rng() * .25)]);
  }
  balls.push([0, h + r * 1.15, 0, r * .7]);
  const greens = ['#4f8a3f', '#5d9a47', '#467d38', '#6aa74f'];
  balls.forEach(([bx, by, bz, br], i) => mesh.ellipsoid(x + bx, by, z + bz, br, br * .92, br, greens[i % greens.length], 12, 7, true));
}

/* v109 Bayshore condo tower: a blue glass curtain wall with a white balcony slab on every floor, glass
 * balustrades and white corner fins (the look of the legacy renderer's waterfront towers). */
function glassTower(mesh, windows, x, z, width, depth, floors, seed, heading = 0) {
  const rng = random(seed), level = 3.1, height = floors * level, c = Math.cos(heading), s = Math.sin(heading);
  const box = (target, u, y, v, w, h, d, color, top = color) => target.box(x + c * u + s * v, y, z + c * v - s * u, w, h, d, color, top, heading);
  const glass = ['#7fa8cc', '#88b2d4', '#729dc4'][Math.floor(rng() * 3)];
  box(windows, 0, -.05, 0, width, height, depth, glass, '#c9d6e0');                       // glazing (glossy blue)
  box(mesh, 0, -.05, 0, width + .3, 3.2, depth + .3, '#e9e6df');                          // podium
  for (let f = 1; f <= floors; f++) {
    const y = f * level - .22;
    box(mesh, 0, y, 0, width + 2.2, .22, depth + 2.2, '#f6f4ef');                         // balcony slab
    // glass balustrade on the slab edge (light blue), front and sides
    for (const sd of [-1, 1]) {
      box(windows, 0, y + .22, sd * (depth / 2 + 1.05), width + 2.1, .95, .05, '#a9c9e2');
      box(windows, sd * (width / 2 + 1.05), y + .22, 0, .05, .95, depth + 2.1, '#a9c9e2');
    }
  }
  for (const su of [-1, 1]) for (const sv of [-1, 1]) box(mesh, su * (width / 2 + .9), 0, sv * (depth / 2 + .9), .35, height + .3, .35, '#f6f4ef');
  box(mesh, 0, height + .1, 0, width + 2.4, .5, depth + 2.4, '#efece6');                  // roof cap
  box(mesh, (rng() - .5) * width * .4, height + .6, 0, width * .35, 2.2, depth * .35, '#dcd9d2');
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
      for (const du of [-.32, .32]) buildingBox(mesh, du * width, .0, side * (depth / 2 + .1), 1.1, 2.3, .06, '#2b3a44');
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
  for (let k = 0; k < 2 + Math.floor(rng() * 3); k++) buildingBox(mesh, (rng() - .5) * width * .7, height + .1, (rng() - .5) * depth * .6, 1.4, .9, 1.1, '#b9bcbd', '#d6d8d8');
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
}

function lamp(mesh, glow, pose, side) {
  const c = Math.cos(pose.heading), s = Math.sin(pose.heading);
  const p = (x, y, z) => [pose.x + c * x + s * z, y, pose.z - s * x + c * z];
  const points = [p(0, .013, 0), p(0, 5.7, 0), p(side * .22, 6.15, 0), p(side * 1.08, 6.2, 0)];
  mesh.box(pose.x, .005, pose.z, .35, .18, .35, '#8f8d88');
  for (let i = 1; i < points.length; i++) mesh.beam(points[i - 1], points[i], .045, '#4b5156', 5);
  mesh.box(points.at(-1)[0], 6.12, points.at(-1)[2], .37, .13, .24, '#5b6065', '#9aa0a5', pose.heading);
  glow.box(points.at(-1)[0], 6.10, points.at(-1)[2], .28, .025, .19, '#eac39c', '#ffe2bc', pose.heading);
}

function promenade(mesh, start, end) {
  for (let s = start + 4; s < end; s += 4) {
    const a = roadPose(s, 16.8), b = roadPose(Math.min(s + 4, end), 16.8);
    mesh.box(a.x, 0, a.z, .073, .97, .073, '#6b7277');
    if (s + 3 < end) {
      for (const height of [.43, .91]) {
        mesh.beam([a.x, height, a.z], [b.x, height, b.z], .027, '#6b7277', 4);
      }
    }
  }
}

export function buildWorld(app) {
  const device = app.graphicsDevice;
  // Windows: glossy and sun-lit by day (reflective glass), self-lit after dark.
  const surface = material(.06), asphalt = asphaltMaterial(device), bay = waterMaterial(), glow = timeOfDay === 'day' ? material(.92) : material(0, false);
  const chunks = new Map();
  const active = { triangles: 0, water: bay, update, obstacles };
  let center = NaN;

  function create(index) {
    const start = index * chunkSize, end = start + chunkSize;
    const land = new Geometry(), water = new Geometry(), boats = new Geometry();
    const colliders = [];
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

    const grove = modulo(index + 3, 17) < 4;   // v109 Bayshore mix: about a quarter low-rise Grove shops, the rest glass condos
    promenade(props, start, end);
    for (let s = start + 5; s < end; s += 13.5) {
      const i = Math.round(s * 13);
      const street = roadPose(s, 10.94), inner = roadPose(s + 2.2, -11.21);
      if (modulo(i, 3) === 0) royalPalm(props, street.x, street.z, 8.5 + modulo(i, 5) * .5, i);
      else palm(props, street.x, street.z, 5.9 + Math.sin(s * .31) * .7, i);
      if (i % 5 !== 0) shadeTree(props, inner.x, inner.z, i);
      else palm(props, inner.x, inner.z, 6.5, i + 1);
      obstacle(street, .31, .31);
      obstacle(inner, .36, .36);
      if (i % 2 === 0) lamp(props, windows, roadPose(s + 4.5, -9.95), -1);
      if (i % 3 === 0) {
        const bench = roadPose(s + 3, 12.6);
        props.box(bench.x, -.025, bench.z, .66, .43, 1.52, '#4e595e', '#8a6b4e', bench.heading);
        const back = roadPose(s + 3, 12.91);
        props.box(back.x, .41, back.z, .085, .4, 1.52, '#8a6b4e', '#9c7b5c', bench.heading);
      }
    }
    for (let s = start + 11; s < end; s += 24) {
      const p = roadPose(s, grove ? -21 : -26);
      const floors = grove ? 3 + modulo(Math.floor(s / 24), 3) : 6 + modulo(Math.floor(s / 24), 5);
      const width = 14.4 + modulo(s, 5), length = 13 + modulo(s, 3);
      p.heading += Math.PI / 2;
      if (grove) building(props, windows, p.x, p.z, width, length, floors, 'grove', Math.round(s), p.heading);
      else glassTower(props, windows, p.x, p.z, width, length, 12 + modulo(Math.floor(s / 24) * 7, 14), Math.round(s), p.heading);
      obstacle(p, width, length);
      if (s === start + 11) {
        const tower = roadPose(s, -56);
        glassTower(props, windows, tower.x, tower.z, 20, 17, 18 + modulo(index * 5, 16), Math.round(s) + 1, tower.heading);
        obstacle(tower, 20, 17);
      }
    }
    const surfaces = [[road, asphalt], [trim, surface], [land, surface], [water, bay],
      [windows, glow], [boats, surface]];
    const triangles = surfaces.reduce((sum, [shape]) => sum + shape.indices.length / 3, 0);
    const meshes = surfaces.filter(([shape]) => shape.indices.length).map(([shape, mat]) => [shape.mesh(device), mat]);
    const entity = attach(app, 'Bayshore section ' + index, meshes);
    entity.render.receiveShadows = true;
    const scenery = attach(app, 'Roadside geometry', [[props.mesh(device), surface]], entity);
    scenery.render.castShadows = true;
    scenery.render.receiveShadows = true;
    return { triangles: triangles + props.indices.length / 3, entity, colliders };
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
