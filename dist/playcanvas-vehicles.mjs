import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { realScale, scaleModel } from './vehicle-real.mjs';
import { Geometry, attach } from './playcanvas-world.mjs';
import { buildV109Traffic } from './playcanvas-traffic.mjs';
import { PANELS, ENGINE, panelFrame, panelOf } from './vehicle-panels.mjs';
import { dressBody } from './vehicle-bodywork.mjs';
import { HEAVY, loft } from './vehicle-heavy.mjs';
import { buildRider, riderBones, riderJoints } from './vehicle-rider.mjs';
import { onWeather } from './playcanvas-atmosphere.mjs';
import { installPanels } from './vehicle-damage-rig.mjs';

/* Vehicles for the PlayCanvas build: the player's Porsche 911 GT3 R Rennsport and the traffic.
 *
 * Every vehicle is a rig of separate entities so the driving code can animate the body and wheels
 * independently (see docs/V110-VISUAL-HANDOFF.md for the full contract):
 *
 *   root                      world position/heading of the car; origin on the ground, +Z forward, +Y up,
 *   │                         +X = driver's left (left-hand drive). Units are metres.
 *   ├─ bodyPivot              at the centre of gravity; roll (Z), pitch (X) and heave (Y) move the body only
 *   │   └─ body               body shell (and the cockpit, which is parented here) offset by -CG
 *   └─ wheels[i].mount        at the axle centre (wheel centre at rest); Y = suspension travel, yaw = steer
 *       ├─ wheels[i].caliper  fixed to the upright: steers with the wheel but never spins
 *       └─ wheels[i].spin     tyre, rim, spokes, centre-lock nut and brake rotor; rotate about local X
 *
 * Wheels keep their ground contact (mount Y = radius) while the body moves above them, so roll, dive
 * and squat show as the body moving relative to planted wheels.
 */

const DEG = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------------------------------------------------------------------- materials */
/* What the paint reflects: a small picture of the sky over dark ground, redrawn from the time-of-day palette. It is a
 * sphere map (the view of the surroundings in a mirror ball), so it costs one texture lookup and no extra passes. */
let reflection = null;
function skyReflection(device) {
  if (reflection) return reflection;
  const S = 128, canvas = document.createElement('canvas'); canvas.width = canvas.height = S;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const texture = new pc.Texture(device, { name: 'Paint reflection', width: S, height: S, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, flipY: false,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR });
  reflection = { texture, users: [], strength: 1 };
  // night and bad weather reflect less; the colours are already darker
  const STRENGTH = { day: 1, sunset: 1, night: .55, rain: .8, storm: .7, fog: .55, snow: .8 };
  onWeather((key, w, P) => {
    const img = g.createImageData(S, S), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const ground = P.asphaltNear.map(v => v * .55), low = P.skyHorizon, high = P.skyZenith;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + .5) / S * 2 - 1, y = (j + .5) / S * 2 - 1, r = Math.min(.999, x * x + y * y), nz = Math.sqrt(1 - r), up = 2 * nz * y;   // height of the reflected direction
      let c = mix(mix(low, high, step(.05, .8, up)), P.cloudLit, .35 * step(.3, .42, up) * (1 - step(.5, .7, up)));
      c = mix(ground, c, step(-.04, .03, up)); c = mix(c, P.sunGlow, .45 * Math.exp(-(((up - .06) / .07) ** 2)));
      const k = (j * S + i) * 4; for (let q = 0; q < 3; q++) img.data[k + q] = Math.round(255 * Math.max(0, Math.min(1, c[q]))); img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0); texture.setSource(canvas);
    reflection.strength = STRENGTH[key] ?? 1;
    for (const [m, base] of reflection.users) { m.reflectivity = base * reflection.strength; m.update(); }
  });
  return reflection;
}
function reflects(m, base) {
  const device = pc.Application.getApplication()?.graphicsDevice; if (!device) return;
  const r = skyReflection(device); m.sphereMap = r.texture; m.reflectivity = base * r.strength; r.users.push([m, base]);
}

const materialCache = new Map();
export function surface(kind, twoSided = false) {
  const key = kind + (twoSided ? '|2' : '');
  if (materialCache.has(key)) return materialCache.get(key);
  const m = new pc.StandardMaterial();
  if (twoSided) { m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = true; }
  m.diffuseVertexColor = true;
  m.useSkybox = false;
  const set = (gloss, spec) => { m.gloss = gloss; m.specular.set(spec, spec, spec); };
  switch (kind) {
    case 'paint': set(.84, .42); m.diffuse.set(.86, .86, .86); m.clearCoat = .65; m.clearCoatGloss = .9; reflects(m, .36); break;   // clear-coated paint: a deeper base under the reflections
    case 'glass': set(.96, .9); m.diffuseVertexColor = false; m.diffuse.set(.012, .014, .017); reflects(m, .28); break;   // shiny black glass
    case 'clear': set(.97, .95); m.diffuseVertexColor = false; m.diffuse.set(.7, .82, .9); m.opacity = .2; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false;
      m.cull = pc.CULLFACE_NONE; reflects(m, .5); break;   // v110.92: see-through glass (the glass ball), both sides drawn
    case 'metal': set(.72, .62); reflects(m, .4); break;                                               // rotors, lips, exhaust tips
    case 'satin': set(.48, .18); break;                                               // painted wheels, carbon
    case 'rubber': set(.18, .035); break;                                             // tyres
    case 'light':
    case 'tail':
      m.useLighting = false; m.diffuseVertexColor = false; m.diffuse.set(0, 0, 0);
      m.emissive.set(1, 1, 1); m.emissiveVertexColor = true; break;
    case 'decal': set(.2, .05); break;                                                // details painted on a face
    default: set(.26, .07);                                                           // trim, grille, plastics
  }
  // Surfaces that lie on another surface win the depth test cleanly (polygon offset toward the camera).
  if (kind === 'decal' || kind === 'light' || kind === 'tail' || kind === 'glass') { m.depthBias = -1; m.slopeDepthBias = -2; }
  if (kind === 'light' || kind === 'tail') { m.depthBias = -2; m.slopeDepthBias = -4; }   // lamps clearly over the paint around them
  m.update();
  materialCache.set(key, m);
  return m;
}
const KIND = {
  paint: 'paint', accent: 'paint', glass: 'glass', clear: 'clear', head: 'light', tail: 'tail', plate: 'light',
  metal: 'metal', wheel: 'satin', brake: 'metal', rubber: 'rubber'
};

/* Convert VehicleModels parts into one Geometry per material kind, skipping parts by predicate. */
export function partsToGeometry(source, model, skip = () => false, offset = [0, 0, 0], skipFace = null, singleSided = false, recolor = null) {
  const out = new Map();
  const all = source.faces(model);
  let k = 0;
  const [ox, oy, oz] = offset;
  // Livery layers in the model sit 0.6-0.8 mm apart (panel, stripe, keyline, letter), below 16-bit depth
  // precision at chase distance. Separate them in creation order (later decals drawn above earlier ones).
  // Every open (decal-like) part gets a layer: 1 + the highest layer of any earlier open part whose bounds
  // overlap it. Each layer is lifted 1.2 mm, so stacked decals (paint > hood band > carbon > vents > text)
  // always have clear depth between them, while non-overlapping decals stay close to the paint.
  const bounds = p => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const v of p.v) for (let i = 0; i < 3; i++) { if (v[i] < mn[i]) mn[i] = v[i]; if (v[i] > mx[i]) mx[i] = v[i]; } return [mn, mx]; };
  const decalParts = model.parts.filter(p => !p.closed && p.material !== 'glass' && p.component !== 'wheel');
  const layerOf = new Map(), placed = [];
  for (const p of decalParts) {
    const [mn, mx] = bounds(p); let layer = 1;
    for (const q of placed) if (mn[0] <= q.mx[0] + .002 && mx[0] >= q.mn[0] - .002 && mn[1] <= q.mx[1] + .002 && mx[1] >= q.mn[1] - .002 && mn[2] <= q.mx[2] + .002 && mx[2] >= q.mn[2] - .002) layer = Math.max(layer, q.layer + 1);
    layerOf.set(p, Math.min(layer, 12)); placed.push({ mn, mx, layer });
  }
  // Smooth per-vertex normals for glass, so a lifted window or lens stays one closed surface (no gaps).
  const vnormal = new Map();
  for (const part of model.parts) {
    const n = part.faces.length, skipped = skip(part);
    for (let j = 0; j < n; j++, k++) {
      if (skipped) continue;
      const face = all[k];
      if (!face.triangles.length) continue;
      if (skipFace && skipFace(face)) continue;
      if (globalThis.__onlyColor && face.color !== globalThis.__onlyColor) continue;   // dev: isolate one decal colour
      let kind = KIND[face.material] || 'trim', tint = source.material(model, face);
      const rc = recolor && recolor(face, part);                        // garage trim (garage-tune.mjs)
      if (rc) { tint = rc[0]; kind = rc[1]; }
      // Keep every mesh under 65,536 vertices (16-bit indices): start a new piece of the group when full.
      let key = kind, piece = 0;
      while (out.has(key) && out.get(key).positions.length / 3 > 60000) key = kind + '#' + (++piece);
      if (!out.has(key)) out.set(key, new Geometry());
      const g = out.get(key);
      // VehicleModels uses +X = the car's RIGHT side; PlayCanvas rigs use +X = LEFT (seen from behind, -X is
      // screen right). Mirror X on import so liveries read correctly and left-hand drive is on the left.
      const pts = face.points.map(p => [-(p[0] + ox), p[1] + oy, p[2] + oz]);
      let normals = face.vertexNormals.map(nm => [-nm[0], nm[1], nm[2]]);
      // Livery decals (thin patches) sometimes carry inward normals and would be culled: face them out.
      // Car windows: lifted 5 mm along each vertex's smooth normal (shared vertices move together, so no gaps
      // open between polygons). Lamp lenses are not moved at all.
      if (face.material === 'glass' && part.component !== 'lamp') {
        face.points.forEach((q, i) => {
          const key = q.map(v => v.toFixed(4)).join(',');
          let n = vnormal.get(key);
          if (!n) { const raw = face.vertexNormals[i]; const l = Math.hypot(...raw) || 1; n = [-raw[0] / l, raw[1] / l, raw[2] / l]; vnormal.set(key, n); }
          pts[i][0] += n[0] * .005; pts[i][1] += n[1] * .005; pts[i][2] += n[2] * .005;
        });
      }
      if (layerOf.has(part)) {
        // Decals are flat: use one Newell normal, pointed away from the car's centre, then lift the decal
        // off the paint by its layer rank.
        const c = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length], [0, 0, 0]);
        let n = [0, 0, 0];
        for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length];
          n[0] += (A[1] - B[1]) * (A[2] + B[2]); n[1] += (A[2] - B[2]) * (A[0] + B[0]); n[2] += (A[0] - B[0]) * (A[1] + B[1]); }
        const nl = Math.hypot(...n);
        if (nl < 1e-12) continue;
        n = n.map(v => v / nl);
        if (n[0] * c[0] + n[1] * (c[1] - .55) + n[2] * c[2] < 0) n = n.map(v => -v);
        const push = layerOf.get(part) * .0012;
        for (const p of pts) { p[0] += n[0] * push; p[1] += n[1] * push; p[2] += n[2] * push; }
        normals = pts.map(() => n);
      }
      g.polygon(pts, tint, normals, face.triangles);
      if (face.twoSided && !singleSided) g.polygon(pts, tint, normals.map(nm => nm.map(v => -v)), face.triangles);
    }
  }
  return out;
}

function geometryMeshes(device, groups, twoSided = false) {
  const meshes = [];
  let triangles = 0;
  for (const [kind, g] of groups) {
    if (!g.indices.length) continue;
    meshes.push([g.mesh(device), surface(kind.split('#')[0], twoSided)]);
    triangles += g.indices.length / 3;
  }
  return { meshes, triangles };
}

/* ---------------------------------------------------------------------------- wheel geometry */
/* Surface of revolution about the X axis. profile: [[x, r], ...] in order; colour per segment. */
function lathe(g, profile, sides, colors, phase = 0) {
  const ring = ([x, r]) => Array.from({ length: sides }, (_, i) => {
    const a = phase + i / sides * Math.PI * 2;
    return [x, Math.sin(a) * r, Math.cos(a) * r];
  });
  for (let s = 1; s < profile.length; s++) {
    const A = ring(profile[s - 1]), B = ring(profile[s]);
    const color = Array.isArray(colors) ? colors[(s - 1) % colors.length] : colors;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      g.polygon([A[i], A[j], B[j], B[i]], color);
    }
  }
}

/* Flat ring facing +X (dir = 1) or -X (dir = -1). */
function annulus(g, x, r0, r1, sides, color, dir) {
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
    const q = [[x, Math.sin(a) * r0, Math.cos(a) * r0], [x, Math.sin(a) * r1, Math.cos(a) * r1],
      [x, Math.sin(b) * r1, Math.cos(b) * r1], [x, Math.sin(b) * r0, Math.cos(b) * r0]];
    g.polygon(dir > 0 ? q : q.reverse(), color);
  }
}

/* A closed tapered bar between two points with rectangular section (spoke, caliper body). */
function bar(g, a, b, w0, w1, d, color, up = [1, 0, 0]) {
  const ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ax), t = ax.map(v => v / L);
  let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
  const sl = Math.hypot(...s) || 1; s = s.map(v => v / sl);
  const c = (p, w, sd, ud) => [p[0] + s[0] * w * sd + up[0] * d * ud, p[1] + s[1] * w * sd + up[1] * d * ud, p[2] + s[2] * w * sd + up[2] * d * ud];
  const A = [c(a, w0 / 2, -1, -.5), c(a, w0 / 2, 1, -.5), c(a, w0 / 2, 1, .5), c(a, w0 / 2, -1, .5)];
  const B = [c(b, w1 / 2, -1, -.5), c(b, w1 / 2, 1, -.5), c(b, w1 / 2, 1, .5), c(b, w1 / 2, -1, .5)];
  const cap = Array.isArray(color) ? color[0] : color;
  g.polygon([...A].reverse(), cap);
  g.polygon(B, cap);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    g.polygon([A[i], A[j], B[j], B[i]], Array.isArray(color) ? color[i % color.length] : color);
  }
}

/* Rim designs (remodel). n: how many times the pattern repeats; arms: the bars in one repeat, each a path of
 * [share of the way from hub to lip, angle (radians), half width (m)]. */
const RIM_STYLES = {
  multi: { n: 10, arms: [[[0, 0, .017], [.5, .02, .013], [1, .05, .016]]] },
  y: { n: 5, arms: [[[0, 0, .034], [.48, 0, .024]], [[.4, 0, .02], [.7, .13, .014], [1, .24, .017]], [[.4, 0, .02], [.7, -.13, .014], [1, -.24, .017]]] },
  twin: { n: 5, arms: [[[0, .2, .015], [.5, .13, .013], [1, .12, .017]], [[0, -.2, .015], [.5, -.13, .013], [1, -.12, .017]]] },
  blade: { n: 7, arms: [[[0, -.06, .024], [.35, .02, .026], [.7, .13, .024], [1, .26, .032]]] },
  mesh: { n: 10, arms: [[[0, 0, .013], [.5, .1, .0095], [1, .31, .011]], [[0, 0, .013], [.5, -.1, .0095], [1, -.31, .011]]] },
  offroad: { n: 6, arms: [[[0, 0, .038], [.55, 0, .028], [1, 0, .044]]] },
  six: { n: 6, arms: [[[0, 0, .022], [.35, 0, .034], [.8, 0, .042], [1, 0, .05]]] }
};
const WHEEL_STYLE = { porsche: 'twin', mustang: 'multi', corvette: 'y', amg: 'twin', revuelto: 'y', gtr: 'mesh', supra: 'twin', civic: 'multi', rsq8: 'blade', g63: 'offroad',
  raptor: 'offroad', chiron: 'blade', jesko: 'y', zonda: 'mesh', miata: 'blade', hellcat: 'multi', roadster: 'six', gt40: 'multi', batmobile: 'offroad', c6z06: 'six', g35: 'blade', delorean: 'multi', beetle: 'mesh', camaro: 'y',
  f150: 'offroad', towtruck: 'six', schoolbus: 'six', jeep: 'offroad', bronco: 'twin', hummerev: 'offroad', limo: 'multi', paddywagon: 'six', coachcar: 'six', lowrider: 'mesh', golfcart: 'six', tank: 'offroad', gokart: 'six', gokart_weighted: 'six', baller: 'six', prime: 'six', mcqueen: 'blade', parkedcar: 'y', mysterymachine: 'six', tcar: 'blade' };
const TRAFFIC_WHEEL = { sedan: 'multi', hatch: 'blade', suv: 'twin', van: 'blade', kei: 'twin', pickup: 'offroad', sport: 'y' };

/* one tapered, bevelled bar along a path; xAt(t) is the face's depth, so the rim can be dished toward the hub */
function rimArm(g, path, base, r0, r1, xAt, side, depth, color, face, steps) {
  const at = t => { let i = 1; while (i < path.length - 1 && path[i][0] < t) i++; const a = path[i - 1], b = path[i], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1))), e = k * k * (3 - 2 * k);
    return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * k]; };
  const ring = t => {
    const [da, hw] = at(t), a = base + da, r = r0 + (r1 - r0) * t, x = xAt(t), cy = Math.sin(a), cz = Math.cos(a);
    const P = (u, dx) => [(x - dx) * side, cy * r + cz * u, cz * r - cy * u];       // u runs round the wheel
    return { p: [P(-hw, depth), P(-hw, .005), P(-hw * .68, 0), P(hw * .68, 0), P(hw, .005), P(hw, depth)], tan: [0, cz, -cy] };
  };
  const t0 = path[0][0], t1 = path.at(-1)[0];
  for (let k = 0; k < steps; k++) {
    const A = ring(t0 + (t1 - t0) * k / steps), B = ring(t0 + (t1 - t0) * (k + 1) / steps);
    for (let i = 0; i < 5; i++) {
      const q = [A.p[i], A.p[i + 1], B.p[i + 1], B.p[i]], w = [-1, -.6, 0, .6, 1][i], out = [side * (1 - Math.abs(w)), A.tan[1] * w, A.tan[2] * w];
      const u = [0, 1, 2].map(j => q[1][j] - q[0][j]), v = [0, 1, 2].map(j => q[3][j] - q[0][j]);
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(c => c / l);
      if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map(c => -c);
      g.polygon(q, i === 0 || i === 4 ? color : face, [n, n, n, n]);
    }
  }
}

/* One wheel in local space: axle along X, centred on the origin, outer face toward +X * side.
 * Returns separate geometry for the spinning assembly and the fixed caliper.
 * spec: {R, width, rim, disc, spokes, style (RIM_STYLES), tread: 'road' | 'slick' | 'offroad', caliperA, colors{...},
 *        detail: 2 full / 1 traffic / 0 far} */
export function wheelGeometry(spec) {
  const { R, width: w, rim, disc = rim * .82, spokes = 10, side = 1, detail = 2 } = spec;
  const col = { tread: '#1f2124', wall: '#17191b', wallBand: '#25282b', barrel: '#191c20', spoke: '#2a2e33',
    spokeFace: '#3e444b', lip: '#565d63', nut: '#d82637', slot2: '#0c0d0e', rotor: '#8a9095', rotorHat: '#454a50', slot: '#3a3e42',
    caliper: '#3a4047', caliperFace: '#4b525a', ...spec.colors };
  const sides = detail >= 2 ? 40 : detail === 1 ? 18 : 10;
  // merge: one mesh and one material per wheel (traffic), so each wheel costs a single draw call.
  const one = spec.merge ? new Geometry() : null;
  const spin = one ? { rubber: one, satin: one, metal: one, paint: one }
    : { rubber: new Geometry(), satin: new Geometry(), metal: new Geometry(), paint: new Geometry() };
  const fixed = { satin: new Geometry() };
  const X = x => x * side; // mirror so +X*side is the outer face
  const P = (x, r) => [X(x), r];
  // Slick tyre: rounded shoulders, flat tread, sidewalls down to the rim flange (closed on both sides).
  const hw = w / 2, sh = Math.min(.045, (R - rim) * .38);
  const offroad = spec.tread === 'offroad' && detail >= 2, grooved = detail >= 2 && spec.tread !== 'slick' && !offroad;
  const Rt = offroad ? R - .016 : R, flat = hw - sh, half = [[-hw * .93, rim + .006, col.wall], [-hw, rim + .035, col.wallBand], [-hw, (rim + R) / 2, col.wall], [-hw, R - sh, col.wallBand], [-hw + sh * .35, Rt - sh * .28, col.wall], [-flat, Rt, col.tread]];
  if (grooved) for (const f of [-.62, -.2]) half.push([flat * f - .005, R, col.slot2], [flat * f - .003, R - .007, col.slot2], [flat * f + .003, R - .007, col.slot2], [flat * f + .005, R, col.tread]);
  // each entry's colour is for the band after it; mirrored, a band keeps the colour it has on the near side
  const pts = [...half.map(([x, r]) => [x, r]), ...[...half].reverse().map(([x, r]) => [-x, r])], near = half.map(h => h[2]);
  const bands = [...near, ...near.slice(0, -1).reverse()], profile = pts.map(([x, r]) => P(x, r));
  if (side < 0) profile.reverse();
  lathe(spin.rubber, profile, sides, bands);
  if (offroad) {
    // staggered tread blocks out to the full radius, the outer rows wrapping onto the shoulders
    const n = 26, block = (x0, x1, a0, a1) => {
      const q = (x, r, t) => [x, Math.sin(t) * r, Math.cos(t) * r], i = .012, o = [q(x0 + i * .4, R, a0 + i), q(x1 - i * .4, R, a0 + i), q(x1 - i * .4, R, a1 - i), q(x0 + i * .4, R, a1 - i)], d = [q(x0, Rt - .004, a0), q(x1, Rt - .004, a0), q(x1, Rt - .004, a1), q(x0, Rt - .004, a1)];
      const m = (a0 + a1) / 2, up = [0, Math.sin(m), Math.cos(m)], tan = [0, Math.cos(m), -Math.sin(m)];
      spin.rubber.polygon(o, '#26292c', Array(4).fill(up));
      [[0, 1, tan.map(v => -v)], [1, 2, [1, 0, 0]], [2, 3, tan], [3, 0, [-1, 0, 0]]].forEach(([j, k, nrm]) => spin.rubber.polygon([d[j], d[k], o[k], o[j]], col.tread, Array(4).fill(nrm)));
    };
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, st = Math.PI * 2 / n;
      block(-hw + .004, -hw * .5, t, t + st * .62); block(hw * .5, hw - .004, t + st * .5, t + st * 1.12); block(-hw * .4, -.008, t + st * .5, t + st * 1.08); block(.008, hw * .4, t, t + st * .58); }
  }
  // Rim barrel (seen through the spokes) and the outer lip.
  const barrel = [P(hw * .93, rim + .004), P(hw * .86, rim - .004), P(-hw * .86, rim - .004), P(-hw * .93, rim + .004)];
  lathe(spin.satin, side < 0 ? barrel : barrel, sides, col.barrel);
  annulus(spin.metal, X(hw * .935), rim - .012, rim + .008, sides, col.lip, side);
  annulus(spin.satin, X(-hw * .9), .05, rim - .004, Math.max(8, sides / 2), col.barrel, -side); // inner closure behind the rotor
  // Brake rotor: vented disc with a dark hat, radial slots on the outer face. Spins with the wheel.
  if (detail >= 1) {
    const rx = hw * .18, t = .032;
    annulus(spin.metal, X(rx), disc * .58, disc, sides, col.rotor, side);
    annulus(spin.metal, X(rx - t), disc * .58, disc, sides, col.rotor, -side);
    lathe(spin.metal, [P(rx - t, disc), P(rx, disc)], sides, col.slot);
    annulus(spin.satin, X(rx + .004), .06, disc * .58, Math.max(8, sides / 2), col.rotorHat, side);
    if (detail >= 2) {
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2, b = a + .05, r0 = disc * .66, r1 = disc * .95, x = X(rx + .0015);
        const q = [[x, Math.sin(a) * r0, Math.cos(a) * r0], [x, Math.sin(a + .1) * r1, Math.cos(a + .1) * r1],
          [x, Math.sin(b + .1) * r1, Math.cos(b + .1) * r1], [x, Math.sin(b) * r0, Math.cos(b) * r0]];
        if (i % 2 === 0) spin.metal.polygon(side > 0 ? q : q.reverse(), col.slot);
        else for (const f of [.7, .8, .9]) { const t = a + f * .12, r = disc * f, hole = Array.from({ length: 6 }, (_, k) => { const h = k / 6 * Math.PI * 2; return [x, Math.sin(t) * r + Math.sin(h) * .0048, Math.cos(t) * r + Math.cos(h) * .0048]; }); spin.metal.polygon(hole, '#1b1d20', hole.map(() => [side, 0, 0])); }
      }
    }
  }
  // Forged spokes from the centre-lock hub out to the lip, dished inward at the hub.
  const xHub = hw * .58, xLip = hw * .9, hub = detail >= 2 ? .062 : .07;
  const style = detail >= 1 ? RIM_STYLES[spec.style] : null;
  if (style) {
    // dished: deep at the hub, rising steeply to the lip
    const xAt = t => xHub + (xLip - xHub) * t ** 1.7, steps = detail >= 2 ? 5 : 2, k = Math.min(1.25, rim / .24);
    for (let i = 0; i < style.n; i++) for (const arm of style.arms) rimArm(spin.satin, arm.map(([t, a0, h]) => [t, a0, h * k]), i / style.n * Math.PI * 2, hub * .9, rim - .004, xAt, side, detail >= 2 ? .032 : .024, col.spoke, col.spokeFace, Math.max(1, Math.ceil(steps * (arm.at(-1)[0] - arm[0][0]))));
    if (detail >= 2) {
      const dot = (r, t, x, size, color) => { const q = Array.from({ length: 6 }, (_, j) => { const h = j / 6 * Math.PI * 2; return [X(x), Math.sin(t) * r + Math.sin(h) * size, Math.cos(t) * r + Math.cos(h) * size]; }); spin.metal.polygon(q, color, q.map(() => [side, 0, 0])); };
      if (spec.style === 'offroad') for (let i = 0; i < 18; i++) dot(rim - .002, i / 18 * Math.PI * 2, hw * .94, .0055, '#b4babf');   // beadlock bolts
      dot(rim - .016, .31, hw * .93, .004, '#b4babf');                                                                                // tyre valve
    }
  } else for (let i = 0; i < (detail >= 1 ? spokes : 5); i++) {
    const a = i / (detail >= 1 ? spokes : 5) * Math.PI * 2;
    const dirY = Math.sin(a), dirZ = Math.cos(a);
    const A = [X(xHub), dirY * hub, dirZ * hub], B = [X(xLip), dirY * (rim - .006), dirZ * (rim - .006)];
    bar(spin.satin, A, B, detail >= 2 ? .032 : .04, .022, .028, [col.spoke, col.spokeFace, col.spoke, col.spoke], [side, 0, 0]);
  }
  // Hub, centre-lock nut (accent red) and its cap.
  lathe(spin.satin, [P(xHub - .03, .072), P(xHub + .01, .072), P(xHub + .012, .066)], Math.max(8, sides / 2), col.spoke);
  annulus(spin.satin, X(xHub + .012), .045, .066, Math.max(8, sides / 2), col.spokeFace, side);
  if (detail >= 1) {
    lathe(spin.paint, [P(xHub + .012, .043), P(xHub + .04, .04), P(xHub + .042, .03)], 6, col.nut);
    annulus(spin.paint, X(xHub + .042), 0, .03, 6, col.nut, side);
  }
  // Caliper: a curved block straddling the rotor at caliperA (radians about X; 0 = top, +pi/2 = front).
  if (detail >= 1 && !spec.noCaliper) {
    const a0 = spec.caliperA ?? -2.1, span = .62, n = detail >= 2 ? 6 : 3, r0 = disc - .055, r1 = disc + .022;
    const xi = X(hw * .18 - .032 - .022), xo = X(hw * .18 + .024);
    const pt = (a, r, x) => [x, Math.cos(a) * r, Math.sin(a) * r];
    for (let k = 0; k < n; k++) {
      const a = a0 - span / 2 + span * k / n, b = a0 - span / 2 + span * (k + 1) / n;
      const faces = [
        [pt(a, r1, xi), pt(b, r1, xi), pt(b, r1, xo), pt(a, r1, xo)],          // outer curve
        [pt(a, r0, xo), pt(b, r0, xo), pt(b, r0, xi), pt(a, r0, xi)],          // inner curve
        [pt(a, r0, xo), pt(a, r1, xo), pt(b, r1, xo), pt(b, r0, xo)]           // outer face
      ];
      fixed.satin.polygon(side > 0 ? faces[0] : faces[0].reverse(), col.caliper);
      fixed.satin.polygon(side > 0 ? faces[1] : faces[1].reverse(), col.caliper);
      fixed.satin.polygon(side > 0 ? faces[2].reverse() : faces[2], col.caliperFace);
    }
    if (detail >= 2) for (let k = 0; k < 3; k++) {
      const a = a0 + (k - 1) * span * .29, r = (r0 + r1) / 2, size = (r1 - r0) * .27, ring = (x, f) => Array.from({ length: 10 }, (_, j) => { const h = j / 10 * Math.PI * 2, c = pt(a, r, x); return [c[0], c[1] + Math.sin(h) * size * f, c[2] + Math.cos(h) * size * f]; });
      const lo = ring(xo, 1), hi = ring(xo + X(.007), .82); fixed.satin.polygon(hi, col.caliperFace, hi.map(() => [side, 0, 0]));
      for (let j = 0; j < 10; j++) { const m = (j + .5) / 10 * Math.PI * 2, n = [0, Math.sin(m), Math.cos(m)]; fixed.satin.polygon([lo[j], lo[(j + 1) % 10], hi[(j + 1) % 10], hi[j]], col.caliper, [n, n, n, n]); }
    }
    for (const a of [a0 - span / 2, a0 + span / 2]) {
      const q = [pt(a, r0, xi), pt(a, r1, xi), pt(a, r1, xo), pt(a, r0, xo)];
      fixed.satin.polygon(q, col.caliper);
      fixed.satin.polygon([...q].reverse(), col.caliper);
    }
  }
  // v110.91: spiked lug nuts (the F-150): a chrome cone on each of six lugs and a long one on the hub, pointing out
  if (spec.spikes) {
    const cone = (cy, cz, r, len) => { const n = 10, x0 = X(hw * .9), tip = [X(hw * .9 + len), cy, cz];
      for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, b = (j + 1) / n * Math.PI * 2, p = t => [x0, cy + Math.sin(t) * r, cz + Math.cos(t) * r], tri = [p(a), p(b), tip];
        spin.metal.polygon(tri, '#dfe3e6'); spin.metal.polygon([...tri].reverse(), '#dfe3e6'); } };
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; cone(Math.sin(a) * .095, Math.cos(a) * .095, .022, .16); }
    cone(0, 0, .05, .26);
  }
  return { spin: one ? { satin: one } : spin, fixed };
}

const wheelCache = new Map();
function wheelMeshes(device, spec) {
  const key = JSON.stringify(spec);
  if (wheelCache.has(key)) return wheelCache.get(key);
  const { spin, fixed } = wheelGeometry(spec);
  const result = { spin: geometryMeshes(device, Object.entries(spin), true), fixed: geometryMeshes(device, Object.entries(fixed), true) };
  // v110.80: cars share these, so the cache holds a reference of its own: removing one car never frees another's wheels
  for (const set of [result.spin, result.fixed]) for (const [mesh] of set.meshes) mesh.incRefCount();
  wheelCache.set(key, result);
  return result;
}

/* ---------------------------------------------------------------------------- rig */
function makeRig(app, name, body, wheelSpecs, cg, parent = app.root) {
  const device = app.graphicsDevice;
  const root = new pc.Entity(name);
  parent.addChild(root);
  const bodyPivot = new pc.Entity(name + ' body pivot');
  root.addChild(bodyPivot);
  bodyPivot.setLocalPosition(...cg);
  const bodyEntity = attach(app, name + ' body', body.meshes, bodyPivot);
  bodyEntity.render.castShadows = true;
  bodyEntity.setLocalPosition(-cg[0], -cg[1], -cg[2]);
  let triangles = body.triangles;
  const wheels = wheelSpecs.map(spec => {
    const mesh = spec.mesh || wheelMeshes(device, spec.geometry);
    const mount = new pc.Entity(name + ' wheel ' + spec.id);
    root.addChild(mount);
    mount.setLocalPosition(...spec.center);
    const spin = attach(app, name + ' wheel ' + spec.id + ' spin', mesh.spin.meshes, mount);
    spin.render.castShadows = true;
    let caliper = null;
    if (mesh.fixed.meshes.length) caliper = attach(app, name + ' wheel ' + spec.id + ' caliper', mesh.fixed.meshes, mount);
    triangles += mesh.spin.triangles + mesh.fixed.triangles;
    return { id: spec.id, front: spec.front, side: spec.side, center: spec.center, radius: spec.geometry.R,
      width: spec.geometry.width, mount, spin, caliper, angle: 0, steer: 0, travel: 0 };
  });
  return { root, bodyPivot, body: bodyEntity, wheels, triangles, cg };
}

/* Apply a pose. All fields optional:
 *  steer    front road-wheel angle, radians, +left (yaw about +Y)
 *  spin     per-wheel rotation angle in radians (array of 4) or one number for all
 *  travel   per-wheel suspension travel, metres, + = compression (wheel moves up relative to the root)
 *  roll     body roll, radians, + = body leans to its right (+X side rises)
 *  pitch    body pitch, radians, + = nose down (dive)
 *  heave    body vertical offset, metres                                                         */
export function poseRig(rig, pose) {
  if (pose.roll !== undefined || pose.pitch !== undefined || pose.heave !== undefined) {
    rig.bodyPivot.setLocalPosition(rig.cg[0], rig.cg[1] + (pose.heave || 0), rig.cg[2]);
    rig.bodyPivot.setLocalEulerAngles((pose.pitch || 0) * DEG, 0, (pose.roll || 0) * DEG);
  }
  rig.wheels.forEach((w, i) => {
    // Visual lock is capped where the tyre still clears the arch and bumper (rig.maxSteer).
    if (pose.steer !== undefined && w.front) w.steer = rig.maxSteer ? clamp(pose.steer, -rig.maxSteer, rig.maxSteer) : pose.steer;
    if (pose.travel !== undefined) w.travel = Array.isArray(pose.travel) ? pose.travel[i] : pose.travel;
    if (pose.spin !== undefined) w.angle = Array.isArray(pose.spin) ? pose.spin[i] : pose.spin;
    if (w.front && rig.fork) { rig.fork.pose(w); w.spin.setLocalEulerAngles(w.angle * DEG, 0, 0); return; }   // v110.71: a bike's wheel turns with its fork
    w.mount.setLocalPosition(w.center[0], w.center[1] + w.travel, w.center[2]);
    w.mount.setLocalEulerAngles(0, w.steer * DEG, 0);
    w.spin.setLocalEulerAngles(w.angle * DEG, 0, 0);
  });
}

/* Placeholder motion until the driving model drives the rig: spins wheels from distance travelled,
 * steers the fronts from the steering input, and rolls/dives/squats the body from the accelerations.
 * Codex replaces this with poseRig() calls from the real vehicle state. */
export function demoMotion(rig, limits) {
  let roll = 0, pitch = 0, lastSpeed = 0, spin = 0;
  return (dt, { speed, steering, lateralAccel }) => {
    if (dt <= 0) return;
    const longAccel = (speed - lastSpeed) / dt;
    lastSpeed = speed;
    spin = (spin + speed * dt / rig.wheels[0].radius) % (Math.PI * 2);
    const k = 1 - Math.exp(-dt * 6);
    roll += (clamp(lateralAccel * limits.rollPerG / 9.81, -limits.roll, limits.roll) - roll) * k;   // lean away from the turn
    pitch += (clamp(-longAccel * limits.pitchPerG / 9.81, -limits.pitch, limits.pitch) - pitch) * k;
    const steer = -steering * limits.steer * clamp(1 - speed / 70, .35, 1);
    // Wheels stay on the road (travel 0 = resting contact); only the body rolls and pitches above them.
    poseRig(rig, { steer, spin, roll, pitch, travel: 0, heave: 0 });
  };
}

/* ---------------------------------------------------------------------------- player: GT3 R Rennsport */
export const RENNSPORT = {
  // Measured from the model's tyre and rotor geometry (VehicleModels 'porsche' edition), metres.
  wheels: [
    { id: 'FL', front: true, side: 1, center: [.845, .34, 1.425], R: .34, width: .30, disc: .19 },
    { id: 'FR', front: true, side: -1, center: [-.845, .34, 1.425], R: .34, width: .30, disc: .19 },
    { id: 'RL', front: false, side: 1, center: [.86, .355, -1.082], R: .355, width: .32, disc: .18 },
    { id: 'RR', front: false, side: -1, center: [-.86, .355, -1.082], R: .355, width: .32, disc: .18 }
  ],
  rim: .2286,                     // 18-inch centre-lock wheels
  cg: [0, .46, .12],              // body pivot: centre of gravity (between the axles, slightly rear-biased engine mass)
  limits: { steer: .42, roll: .045, rollPerG: .035, pitch: .025, pitchPerG: .022, travel: .045 }
};

/* v110.80: one answer per face. The body is drawn in a dozen passes over the same face objects, and each pass used to
 * work out every face's glass and panel again (up to half a minute for the most detailed cars). */
const perFace = test => { const seen = new Map(); return face => { let r = seen.get(face); if (r === undefined) { r = test(face); seen.set(face, r); } return r; }; };

/* Faces of the body that lie under a window's glass (the model layers glass over a closed shell). Used to
 * open the windows for the cockpit view's inner-shell pass. */
function underGlass(source, model, whole = false) {   // whole: only faces entirely under a pane
  const panes = [], floor = model.glassFloor ?? .8;   // v110.74: a very low car can say where its glass starts
  let k = 0;
  const all = source.faces(model);
  for (const part of model.parts) {
    for (let j = 0; j < part.faces.length; j++, k++) {
      if (part.material !== 'glass' || part.component === 'lamp') continue;
      const f = all[k], pts = f.points;
      if (pts.length < 3 || pts.every(p => p[1] < floor)) continue;
      const n = f.normal, p0 = pts[0];
      let u = [pts[1][0] - p0[0], pts[1][1] - p0[1], pts[1][2] - p0[2]];
      const ul = Math.hypot(...u); if (!ul) continue; u = u.map(x => x / ul);
      const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      const P2 = q => { const d = [q[0] - p0[0], q[1] - p0[1], q[2] - p0[2]]; return [d[0] * u[0] + d[1] * u[1] + d[2] * u[2], d[0] * v[0] + d[1] * v[1] + d[2] * v[2]]; };
      const poly = pts.map(P2), mn = [0, 1, 2].map(i => Math.min(...pts.map(p => p[i])) - .05), mx = [0, 1, 2].map(i => Math.max(...pts.map(p => p[i])) + .05);
      panes.push({ n, p0, P2, poly, mn, mx });
    }
  }
  // the box round every pane: a face whose middle is outside it is under none of them
  const lo = [0, 1, 2].map(i => panes.reduce((m, g) => Math.min(m, g.mn[i]), Infinity)), hi = [0, 1, 2].map(i => panes.reduce((m, g) => Math.max(m, g.mx[i]), -Infinity));
  const inside = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  return face => {
    if (face.material === 'glass') return true;
    const c = face.points.reduce((m, p) => [m[0] + p[0] / face.points.length, m[1] + p[1] / face.points.length, m[2] + p[2] / face.points.length], [0, 0, 0]);
    if (c[1] < floor || c[0] < lo[0] || c[0] > hi[0] || c[1] < lo[1] || c[1] > hi[1] || c[2] < lo[2] || c[2] > hi[2]) return false;
    const under = (g, q) => q[0] >= g.mn[0] && q[0] <= g.mx[0] && q[1] >= g.mn[1] && q[1] <= g.mx[1] && q[2] >= g.mn[2] && q[2] <= g.mx[2]
      && Math.abs((q[0] - g.p0[0]) * g.n[0] + (q[1] - g.p0[1]) * g.n[1] + (q[2] - g.p0[2]) * g.n[2]) < .045 && inside(g.poly, g.P2(q));
    for (const g of panes) {
      if (!under(g, c)) continue;
      // The exterior removes only faces wholly covered by glass: removing partly covered ones left jagged holes
      // around the panes (e.g. the Mustang's rear quarter windows); the lifted glass covers the rest.
      if (!whole || face.points.every(q => panes.some(h => under(h, q)))) return true;
    }
    return false;
  };
}

/* Bigger door mirrors for playability: the player car's mirror housings, glass and stalks are scaled up
 * about their inner (door) edge and lifted a little, on a copy of the cached model (traffic shares it).
 * Records each mirror glass ellipse (cabin coordinates: X mirrored, +X = the car's left) so the cockpit's
 * live feeds can fill it exactly. */
export const MIRROR_SCALE = 1.5, MIRROR_LIFT = .035;
function enlargeMirrors(model) {
  const parts = model.parts.map(p => p.component === 'mirror' ? { ...p, v: p.v.map(q => q.slice()) } : p);
  const glass = [];
  for (const side of [-1, 1]) {
    const mine = parts.filter(p => p.component === 'mirror' && Math.sign(p.v.reduce((a, q) => a + q[0], 0)) === side);
    if (!mine.length) continue;
    const pts = mine.flatMap(p => p.v), ax = side * Math.min(...pts.map(q => Math.abs(q[0])));
    const ay = Math.min(...pts.map(q => q[1])), az = pts.reduce((a, q) => a + q[2], 0) / pts.length;
    const seen = new Set();
    for (const p of mine) for (const q of p.v) {
      if (seen.has(q)) continue; seen.add(q);
      q[0] = ax + (q[0] - ax) * MIRROR_SCALE; q[1] = ay + (q[1] - ay) * MIRROR_SCALE + MIRROR_LIFT; q[2] = az + (q[2] - az) * MIRROR_SCALE;
    }
    const g = mine.find(p => p.material === 'glass');
    if (g) {
      const xs = g.v.map(q => q[0]), ys = g.v.map(q => q[1]), zs = g.v.map(q => q[2]);
      const mid = v => (Math.min(...v) + Math.max(...v)) / 2;
      glass.push({ side: -side, center: [-mid(xs), mid(ys), mid(zs)], w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
    }
  }
  return { ...model, parts, mirrorGlass: glass, _faces: null, _triangles: null, _gpuData: null, _vbo: null, _glow: null, _shadeCache: null, _treadVariants: null };
}

/* ---------------------------------------------------------------------------- the garage (v109 cars) */
/* Every v109 car, with its v109 stats (mass kg, power W, traction, brake, top km/h) and its special edition.
 * Bikes are left out (no rider/lean in 3D yet), as is the RaptorTrax edition (tracks, not wheels). */
export const GARAGE = {
  rennsport: { name: 'Porsche 911 GT3 R Rennsport', model: 'porsche', special: true, livery: true },
  porsche: { name: 'Porsche 911 Turbo S', mass: 1640, power: 478000, traction: 10.65, brake: 12, top: 330, noEdition: true },   // its edition is the Rennsport entry
  mustang: { name: 'Mustang GT500 (cammed)', mass: 1900, power: 567000, traction: 8.6, brake: 11.4, top: 310 },
  corvette: { name: 'C8 Corvette Stingray', mass: 1530, power: 369000, traction: 10.1, brake: 12.1, top: 312 },
  amg: { name: 'Mercedes-AMG GT 63 PRO', mass: 1960, power: 430000, traction: 9.4, brake: 12, top: 315 },
  revuelto: { name: 'Lamborghini Revuelto', mass: 1870, power: 747000, traction: 12.1, brake: 12.8, top: 355 },
  gtr: { name: 'Nissan GT-R Nismo', mass: 1800, power: 441000, traction: 11.2, brake: 12.3, top: 315 },
  supra: { name: 'Toyota GR Supra', mass: 1620, power: 285000, traction: 9, brake: 11.6, top: 263 },
  civic: { name: 'Honda Civic Type R', mass: 1500, power: 235000, traction: 8, brake: 11.8, top: 275 },
  rsq8: { name: 'Audi RS Q8', mass: 2180, power: 463000, traction: 10.6, brake: 11.9, top: 305 },
  g63: { name: 'Mercedes-AMG G 63', mass: 2640, power: 430000, traction: 8, brake: 9.6, top: 220 },
  raptor: { name: 'Ford F-150 Raptor R', mass: 2960, power: 537000, traction: 7.4, brake: 9, top: 180, editionName: 'RaptorTrax' },   // edition: RaptorTrax (tracks)
  chiron: { name: 'Bugatti Chiron Super Sport', mass: 2070, power: 1176000, traction: 13.5, brake: 13.5, top: 440 },
  jesko: { name: 'Koenigsegg Jesko Absolut', mass: 1470, power: 1193000, traction: 12.5, brake: 13.2, top: 531 },
  zonda: { name: 'Pagani Zonda F', mass: 1330, power: 443000, traction: 8.4, brake: 12.8, top: 345 },
  miata: { name: 'Mazda MX-5 Miata', mass: 1140, power: 135000, traction: 8.3, brake: 11, top: 220 },
  hellcat: { name: 'Dodge Challenger SRT Hellcat', mass: 2010, power: 527000, traction: 8.6, brake: 11.4, top: 320 },
  roadster: { name: 'Tesla Roadster', mass: 1850, power: 1100000, traction: 17.5, brake: 13, top: 430 },
  // v110.74: gameplay estimates. The power often quoted (485 hp) was not confirmed for this car; the rest is tuned for play.
  gt40: { name: 'Ford GT40 Mk II', mass: 1210, power: 362000, traction: 9.1, brake: 10.9, top: 330, noEdition: true },
  // v110.81: power, weight, grip, brakes and top speed are gameplay estimates. `paint` is the colour until one is chosen
  c6z06: { name: 'Corvette C6 Z06 (cammed)', mass: 1440, power: 425000, traction: 9.4, brake: 11.9, top: 318, noEdition: true, paint: 'red' },
  g35: { name: 'Infiniti G35 Coupe', mass: 1570, power: 209000, traction: 8.4, brake: 11.2, top: 250, noEdition: true, paint: 'silver' },
  delorean: { name: 'DeLorean DMC-12', mass: 1290, power: 97000, traction: 7.9, brake: 10.2, top: 209, noEdition: true, paint: 'silver' },
  beetle: { name: 'Volkswagen Beetle', mass: 840, power: 40000, traction: 7.2, brake: 9.0, top: 135, paint: 'blue', editionName: 'Bumblebee' },
  camaro: { name: 'Chevrolet Camaro', mass: 1750, power: 318000, traction: 8.7, brake: 11.4, top: 285, paint: 'red', editionName: 'Bumblebee' },   // v110.84: Bumblebee is its special edition
  // v110.84: a Formula One car (no team): high grip and downforce, light and very quick; stats are gameplay estimates
  f1: { name: 'Formula One car', mass: 798, power: 740000, traction: 17.5, brake: 16, top: 345, noEdition: true, paint: '#c3202b' },
  // Bike: wheels found by geometry, a rider, and lean (playcanvas-physics leans it into turns).
  ninja: { name: 'Kawasaki Ninja H2', mass: 318, power: 179000, traction: 10.8, brake: 11.5, top: 330, bike: true, noEdition: true },
  // v110.84: back in the garage, finished as 3D bikes (vehicle-models.js); power, mass and top speed are gameplay estimates
  panigale: { name: 'Ducati Panigale V4 R', mass: 280, power: 162000, traction: 10.9, brake: 11.6, top: 315, bike: true, noEdition: true, pose: 'superbike', paint: '#c3202b' },
  fatboy: { name: 'Harley-Davidson Fat Boy', mass: 400, power: 70000, traction: 7.2, brake: 9.4, top: 190, bike: true, noEdition: true, pose: 'cruiser', paint: 'black' },
  vespa: { name: 'Vespa GTS 310', mass: 250, power: 18000, traction: 5.6, brake: 8.0, top: 129, bike: true, noEdition: true, pose: 'scooter', paint: '#9cc9c2' },
  // Secret (v109): unlocked by typing "bat" three times in a row; the classic edition has no wheel parts.
  batmobile: { name: 'Batmobile · The Batman (2022)', mass: 2000, power: 567000, traction: 8.6, brake: 11.4, top: 320, noEdition: true },
  // v110.91: utility vehicles (vehicle-models.js); built to size, so none of them is in vehicle-real.mjs
  f150: { name: 'Ford F-150 (spiked rims)', mass: 2300, power: 298000, traction: 8.2, brake: 10, top: 180, noEdition: true, paint: 'black' },
  towtruck: { name: 'Tow truck (motorcycle ramp)', mass: 4200, power: 261000, traction: 7, brake: 8.5, top: 150, noEdition: true, paint: '#e7e9ea' },
  schoolbus: { name: 'School bus', mass: 6500, power: 224000, traction: 6.5, brake: 7.5, top: 120, paint: '#f4b320', editionName: 'Battle Bus' },
  bronco: { name: "Penelope's Bronco", mass: 2400, power: 640000, traction: 9.6, brake: 10.5, top: 215, paint: '#6f93a6', noEdition: true },   // v110.110: plows through traffic like the RaptorTrax, cannot be damaged, faster and quicker to turn
  jeep: { name: 'Jeep Wrangler', mass: 1950, power: 213000, traction: 7.8, brake: 9.6, top: 170, paint: '#2c4a7a', editionName: 'Jurassic Park' },
  hummerev: { name: 'GMC Hummer EV', mass: 4100, power: 745000, traction: 9.5, brake: 10, top: 170, paint: '#e7e9ea', editionName: 'Cybertruck' },
  limo: { name: 'Presidential limousine', mass: 6000, power: 330000, traction: 7.5, brake: 9, top: 160, noEdition: true, paint: 'black' },
  paddywagon: { name: 'Paddy wagon', mass: 3600, power: 260000, traction: 7.2, brake: 9, top: 150, noEdition: true, paint: '#e7e9ea' },
  coachcar: { name: "Coach's car + TGS trailer", mass: 2300, power: 202000, traction: 8, brake: 10, top: 180, noEdition: true, paint: 'silver' },
  lowrider: { name: "Lowrider ('64 hardtop)", mass: 1650, power: 224000, traction: 7.6, brake: 9.5, top: 190, noEdition: true, paint: '#6d1f9c' },
  golfcart: { name: 'Golf cart', mass: 360, power: 3700, traction: 6, brake: 7, top: 32, noEdition: true, paint: '#e7e9ea' },
  tank: { name: 'Battle tank', mass: 6500, power: 1100000, traction: 9, brake: 8, top: 70, noEdition: true, paint: '#5b6340' },
  // v110.92: small vehicles. An entry with editionOf is the special edition of that vehicle (a tick in the garage, not a list
  // entry); wheelbase: the handling wheelbase for one-wheeled rides (their bike rig stands on two tyres in one place)
  scooter: { name: 'Electric scooter', mass: 110, power: 3500, traction: 6, brake: 7, top: 40, bike: true, noEdition: true, pose: 'stand', paint: 'black', editionName: 'OneWheel' },
  onewheel: { name: 'OneWheel board', mass: 100, power: 3000, traction: 6, brake: 6, top: 32, bike: true, noEdition: true, pose: 'board', paint: 'black', editionOf: 'scooter', wheelbase: .9 },
  vespa_pizza: { name: 'Vespa GTS 310 · pizza delivery', mass: 260, power: 18000, traction: 5.6, brake: 8.0, top: 125, bike: true, noEdition: true, pose: 'scooter', paint: '#9cc9c2', editionOf: 'vespa' },
  gokart: { name: 'Go-kart', mass: 165, power: 11000, traction: 9.5, brake: 9, top: 95, noEdition: true, paint: '#c3202b', noPanels: true, editionName: 'Weighted' },
  gokart_weighted: { name: 'Go-kart · weighted', mass: 240, power: 11000, traction: 10.5, brake: 9, top: 90, noEdition: true, paint: '#c3202b', noPanels: true, editionOf: 'gokart' },
  baller: { name: 'Glass ball', mass: 420, power: 60000, traction: 8, brake: 8, top: 110, noEdition: true, paint: '#ffb020', noPanels: true, editionName: 'Hamster wheel' },
  // v110.94: fantasy vehicles (look-alikes for this private game; to be renamed before any public release)
  prime: { name: 'Optimus Prime (truck)', mass: 8500, power: 450000, traction: 7, brake: 8, top: 160, noEdition: true, paint: '#c3202b' },
  mcqueen: { name: 'Lightning McQueen', mass: 1500, power: 560000, traction: 10, brake: 11, top: 320, noEdition: true, paint: '#d0141c' },
  parkedcar: { name: 'Peter Parkedcar', mass: 1550, power: 300000, traction: 9, brake: 11, top: 260, noEdition: true, paint: '#c3202b' },
  mysterymachine: { name: 'Mystery Machine', mass: 2100, power: 110000, traction: 7, brake: 8.5, top: 150, noEdition: true, paint: '#3fb7a8' },
  ghostrider: { name: 'Ghost Rider', mass: 380, power: 90000, traction: 8, brake: 9.5, top: 230, bike: true, noEdition: true, pose: 'cruiser', paint: 'black' },
  tcar: { name: 'T-Car', mass: 1500, power: 520000, traction: 11, brake: 12, top: 330, noEdition: true, paint: '#eef1f4' },
  hamster: { name: 'Hamster wheel', mass: 120, power: 2500, traction: 6, brake: 6, top: 28, bike: true, noEdition: true, pose: 'run', paint: '#ffb020', editionOf: 'baller', wheelbase: 1.4 }
};
GARAGE.rennsport = { ...GARAGE.porsche, ...GARAGE.rennsport, noEdition: false, editionOf: 'porsche' };
GARAGE.vespa.editionName = 'Pizza delivery';   // v110.92: its edition is the vespa_pizza entry
export const variantOf = base => Object.keys(GARAGE).find(k => GARAGE[k].editionOf === base);   // v110.84: the 911's special edition, not a car of its own in the list
/* v110.84: the garage tabs */
export const CATEGORY = { raptor: 'trucks', rsq8: 'suvs', g63: 'suvs', ninja: 'bikes', panigale: 'bikes', fatboy: 'bikes', vespa: 'bikes',
  f150: 'trucks', hummerev: 'trucks', towtruck: 'utility', jeep: 'suvs', bronco: 'suvs', coachcar: 'suvs', schoolbus: 'utility', limo: 'utility', paddywagon: 'utility', tank: 'utility', golfcart: 'small', scooter: 'small', gokart: 'small', baller: 'small',
  batmobile: 'fantasy', prime: 'fantasy', mcqueen: 'fantasy', parkedcar: 'fantasy', mysterymachine: 'fantasy', tcar: 'fantasy', ghostrider: 'fantasy' };
export const categoryOf = id => CATEGORY[GARAGE[id]?.editionOf || id] || 'cars';
export const CATEGORIES = [['cars', 'Cars'], ['trucks', 'Trucks'], ['suvs', 'SUVs'], ['bikes', 'Bikes'], ['utility', 'Utility'], ['small', 'Small'], ['fantasy', 'Fantasy']];
export const PAINTS = { silver: '#c8d3d2', red: '#c8261d', blue: '#75a7c6', yellow: '#ffe476', lime: '#c4ef6a', purple: '#c09aef',
  black: '#0d0e10', navy: '#2c4a7a', pink: '#f06aa8' };

/* Wheel assemblies measured from the model's own wheel parts (one cluster per corner, ground-touching
 * parts only, so a spare wheel is ignored). Returned in rig space (X mirrored). */
export function measureWheels(model) {
  const corners = {};
  for (const p of model.parts) {
    if (p.component !== 'wheel' || !p.v.length) continue;
    const c = p.v.reduce((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]], [0, 0, 0]).map(x => x / p.v.length);
    if (Math.abs(c[0]) < .2) continue;
    const k = (c[0] > 0 ? 1 : -1) + ':' + (c[2] > 0 ? 'F' : 'R');
    (corners[k] ||= []).push(...p.v);
  }
  const out = [];
  for (const [k, vs] of Object.entries(corners)) {
    const mn = [0, 1, 2].map(i => Math.min(...vs.map(v => v[i]))), mx = [0, 1, 2].map(i => Math.max(...vs.map(v => v[i])));
    if (mn[1] > .08) continue;                                   // not on the ground (spare wheel)
    const [sx, fr] = k.split(':'), side = -Number(sx);         // X is mirrored on import
    const R = (mx[1] - mn[1]) / 2;
    out.push({ id: (fr === 'F' ? 'F' : 'R') + (side > 0 ? 'L' : 'R'), front: fr === 'F', side,
      center: [-(mn[0] + mx[0]) / 2, R, (mn[2] + mx[2]) / 2], R, width: mx[0] - mn[0], disc: R * .55 });
  }
  return out;
}

/* Reference points for fitting the cockpit to a car: half width, roof (top of the glass), and the
 * windscreen base (lowest point of the forward-facing glass). */
export function cockpitFit(model) {
  let roof = 0, wsY = Infinity, wsZ = 0, wsTopY = -Infinity, wsTopZ = 0, halfW = model.bounds ? model.bounds.max[0] : 1;
  for (const p of model.parts) {
    if (p.material !== 'glass' || p.component === 'lamp' || p.component === 'mirror') continue;
    for (const v of p.v) if (Math.abs(v[0]) < halfW * .8) roof = Math.max(roof, v[1]);
  }
  // windscreen: forward-facing glass that reaches up to the roof; its lowest point is the dash line
  for (const p of model.parts) {
    if (p.material !== 'glass' || p.component === 'lamp' || p.component === 'mirror') continue;
    if (Math.max(...p.v.map(v => v[1])) < roof - .25) continue;        // the windscreen part reaches the roof line
    for (const f of p.faces) {
      const n = f.normal || [0, 0, 0], pts = f.i.map(i => p.v[i]);
      if (n[2] < .3 || n[1] < .1) continue;                             // its faces look forward and up
      for (const v of pts) {
        if (v[1] > .55 && v[1] < wsY && Math.abs(v[0]) < halfW * .7) { wsY = v[1]; wsZ = v[2]; }
        if (v[1] > wsTopY && Math.abs(v[0]) < halfW * .5) { wsTopY = v[1]; wsTopZ = v[2]; }   // top edge (header rail)
      }
    }
  }
  if (!Number.isFinite(wsY) || roof - wsY < .15) {
    // convertibles (windscreen frame only) and odd glass: lowest forward-and-up facing glass point
    wsY = Infinity;
    for (const p of model.parts) {
      if (p.material !== 'glass' || p.component === 'lamp' || p.component === 'mirror') continue;
      for (const f of p.faces) { const n = f.normal || [0, 0, 0]; if (n[2] < .3 || n[1] < .15) continue;
        for (const i of f.i) { const v = p.v[i]; if (v[1] > .6 && v[1] < wsY) { wsY = v[1]; wsZ = v[2]; } } }
    }
    if (!Number.isFinite(wsY)) { wsY = roof * .68; wsZ = 0; }
  }
  if (!Number.isFinite(wsTopY)) { wsTopY = roof; wsTopZ = wsZ - .5; }
  return { roof, wsY, wsZ, wsTopY, wsTopZ, halfW, pillar: windscreenEdge(model, roof) };
}
/* v110.66: the windscreen's left or right edge from its base to its top: up to six [x, y, z] points (x positive), for the
 * cockpit's pillar trims. null when there is no closed windscreen to follow. */
function windscreenEdge(model, roof) {
  let best = null;
  for (const p of model.parts) {
    if (p.material !== 'glass' || p.component === 'lamp' || p.component === 'mirror' || Math.max(...p.v.map(v => v[1])) < roof - .25) continue;
    const segs = []; let lo = Infinity, hi = -Infinity;
    for (const f of p.faces) { const n = f.normal || [0, 0, 0]; if (n[2] < .2 || n[1] < .1) continue;
      f.i.forEach((i, k) => { const a = p.v[i], c = p.v[f.i[(k + 1) % f.i.length]]; segs.push([a, c]); lo = Math.min(lo, a[1]); hi = Math.max(hi, a[1]); }); }
    if (hi - lo < .15 || best && hi - lo < best.hi - best.lo) continue;
    best = { segs, lo, hi };
  }
  if (!best) return null;
  const out = [];
  for (let k = 0; k <= 5; k++) {
    const y = best.lo + (best.hi - best.lo) * (.02 + .95 * k / 5); let hit = null;
    for (const [a, c] of best.segs) { if ((a[1] - y) * (c[1] - y) > 0 || a[1] === c[1]) continue; const t = (y - a[1]) / (c[1] - a[1]), x = Math.abs(a[0] + (c[0] - a[0]) * t); if (!hit || x > hit[0]) hit = [x, y, a[2] + (c[2] - a[2]) * t]; }
    if (hit) out.push(hit);
  }
  // leave out the rounded top corner, and any point narrower than the one above it (a pillar only gets wider downwards)
  const all = out.length; while (out.length > 2 && out.at(-2)[0] - out.at(-1)[0] > .11) out.pop();
  if (out.length < all) { const [a, c] = out.slice(-2), k = Math.min(1, Math.max(0, (roof - .025 - c[1]) / Math.max(.01, c[1] - a[1]))); out.push(c.map((v, i) => v + (v - a[i]) * k)); }   // carry on to the roof
  const edge = []; for (const q of out.slice().reverse()) if (!edge.length || q[0] >= edge[0][0] - .02) edge.unshift(q);
  return edge.length > 1 ? edge : null;
}

/* Per-car performance from the v109 stats, relative to the Rennsport tune (which keeps its own values):
 * power-to-weight scales the power-limited acceleration, traction the grip, brake the braking, and the drag
 * is solved so the car tops out at its v109 top speed. */
// v110.39 drivetrains (physics: drift sustain, power understeer); everything else is rear drive
export const DRIVETRAIN = { gtr: 'awd', chiron: 'awd', revuelto: 'awd', rsq8: 'awd', g63: 'awd', raptor: 'awd', bronco: 'awd', roadster: 'awd', porsche: 'awd', civic: 'fwd' };
export function performance(e) {
  const base = 478000 / 1640, power = (e.power / e.mass) / base, top = e.top / 3.6;
  // multiplier on the speed-dependent resistance (.035 u + .00035 u^2) so drive = resistance at the top speed
  const resist = clamp((360 * power / top - .48) / (.035 * top + .00035 * top * top), .2, 3);
  return { power, top, resist, grip: clamp(e.traction / 10.65, .75, 1.3), brake: e.brake / 12, mass: e.mass, electric: !!e.electric };
}

export function buildRennsport(app, opts = {}) { return buildCar(app, { ...opts, id: 'rennsport' }); }

/* Any garage car as a 3D rig: body (with livery), measured wheel assemblies with brakes, bigger door
 * mirrors, a window-cut shell for the cockpit view, brake lights, crash dents and repair. */
/* Bike wheels: the tyres are plain rubber parts touching the ground; every part inside a tyre's bounds
 * (rim, spokes, disc, hub) belongs to that wheel. Returns rig-space specs and the set of wheel parts. */
function bikeWheels(model) {
  const bb = p => { const mn = [0, 1, 2].map(k => Math.min(...p.v.map(v => v[k]))), mx = [0, 1, 2].map(k => Math.max(...p.v.map(v => v[k]))); return { mn, mx }; };
  const tyres = model.parts.filter(p => p.material === 'rubber' && p.v.length).map(p => ({ p, ...bb(p) }))
    .filter(t => t.mn[1] < .03 && t.mx[1] - t.mn[1] > .2);   // v110.92: down to a kick scooter's 10 in tyres
  const parts = new Set(), specs = [];
  for (const t of tyres) {
    const mine = new Set();
    for (const q of model.parts) {
      if (!q.v.length) continue;
      const b = bb(q), inside = [0, 1, 2].every(k => b.mn[k] >= t.mn[k] - .02 && b.mx[k] <= t.mx[k] + .02);
      if (inside && Math.abs((b.mn[0] + b.mx[0]) / 2) < .12) { parts.add(q); mine.add(q); }
    }
    const R = (t.mx[1] - t.mn[1]) / 2, zc = (t.mn[2] + t.mx[2]) / 2;
    specs.push({ id: zc > 0 ? 'F' : 'R', front: zc > 0, side: 1, center: [0, R, zc], R, width: t.mx[0] - t.mn[0], disc: R * .62, parts: mine });
  }
  return { specs, parts };
}

function buildBike(app, entry, id, paint, parent, rims = null) {
  const source = globalThis.VehicleModels, device = app.graphicsDevice;
  const raw = source.get(id, PAINTS[paint] || paint, false, 2), model = scaleModel(raw, realScale(id, raw)), poseName = entry.pose || 'sport', rider = buildRider(source.riderPose(poseName), '#c4ef6a');
  const { specs, parts } = bikeWheels(model);
  const body = geometryMeshes(device, partsToGeometry(source, model, p => parts.has(p) || p.steer));
  // the bike's own wheels (five twin spokes and drilled-through hubs), not the car wheels with their deep barrels
  const rimColor = rims && rims.spokeFace ? face => face.color === '#151719' ? [rims.spokeFace, 'satin'] : null : null;
  const wheels = specs.map(({ parts: mine, ...w }) => ({ ...w, geometry: { R: w.R, width: w.width },
    mesh: { spin: geometryMeshes(device, partsToGeometry(source, model, p => !mine.has(p), [0, -w.R, -w.center[2]], null, false, rimColor)), fixed: { meshes: [], triangles: 0 } } }));
  // Pivot on the ground: the whole bike (wheels and rider too) leans about its contact line.
  const cg = [0, 0, 0];
  const rig = makeRig(app, model.name || entry.name, body, wheels, cg, parent);
  for (const w of rig.wheels) w.mount.reparent(rig.bodyPivot);      // wheels lean with the bike (pivot at the origin)
  rig.maxSteer = .5;
  brakeLights(rig);
  // v110.71: the fork, bars and front wheel turn together about the fork's own line; the sliders, calipers and fender
  // slide along it with the wheel's suspension travel
  const front = rig.wheels.find(w => w.front), sy = realScale(id, raw)?.sy || 1, axle = front.center;
  const line = [0, (raw.fork.top[1] - raw.fork.axle[1]) * sy, raw.fork.top[2] - raw.fork.axle[2]], size = Math.hypot(...line), axis = new pc.Vec3(0, line[1] / size, line[2] / size);
  const turn = new pc.Entity('Fork'), slide = new pc.Entity('Fork sliders'), swing = new pc.Quat();
  rig.bodyPivot.addChild(turn); turn.setLocalPosition(...axle); turn.addChild(slide);
  for (const [kind, parent2] of [['upper', turn], ['lower', slide]]) {
    const made = geometryMeshes(device, partsToGeometry(source, model, p => p.steer !== kind, [0, -axle[1], -axle[2]]));
    attach(app, 'Fork ' + kind, made.meshes, parent2).render.castShadows = true; rig.triangles += made.triangles;
  }
  front.mount.reparent(slide); front.mount.setLocalPosition(0, 0, 0); front.mount.setLocalEulerAngles(0, 0, 0);
  rig.fork = { axis, axle, pose(w) {
    swing.setFromAxisAngle(axis, w.steer * DEG); turn.setLocalRotation(swing);
    const t = w.travel / axis.y; slide.setLocalPosition(0, axis.y * t, axis.z * t);
  } };
  // the rider: one mesh for each bone (vehicle-rider.mjs)
  const riderEntity = new pc.Entity('Rider'), bones = {}, joints = riderJoints(source.riderPose(poseName)); rig.bodyPivot.addChild(riderEntity);
  for (const name of new Set(rider.parts.map(p => p.bone))) {
    bones[name] = attach(app, 'Rider ' + name, geometryMeshes(device, partsToGeometry(source, rider, p => p.bone !== name)).meshes, riderEntity); bones[name].render.castShadows = true;
  }
  const point = new pc.Vec3(), spinQ = new pc.Quat(), seen = { tuck: 0, lean: 0, speed: null, accel: 0 };
  const onBars = p => { swing.setFromAxisAngle(axis, front.steer * DEG); point.set(p[0] - axle[0], p[1] - axle[1], p[2] - axle[2]); swing.transformVector(point, point); return [point.x + axle[0], point.y + axle[1], point.z + axle[2]]; };
  /* call each frame after poseRig: tucks in with speed, eases back under braking and leans with the bike */
  const ride = (dt, { speed = 0, lean = 0 } = {}) => {
    if (!riderEntity.enabled || !(dt > 0)) { seen.speed = null; return; }
    const ease = rate => 1 - Math.exp(-dt * rate);
    seen.accel += ((seen.speed === null ? 0 : Math.max(-15, Math.min(15, (speed - seen.speed) / dt))) - seen.accel) * ease(6); seen.speed = speed;
    const want = Math.max(0, Math.min(1, (speed - 14) / 34)) * Math.max(0, Math.min(1, 1 + (seen.accel + 1.5) / 4));
    seen.tuck += (want - seen.tuck) * ease(3); seen.lean += (lean - seen.lean) * ease(9);
    const pose = riderBones(joints, { hand: onBars, tuck: seen.tuck, lean: seen.lean, steer: front.steer });
    for (const [name, b] of Object.entries(pose.bones)) {
      const e = bones[name]; if (!e) continue; spinQ.set(...b.q); point.set(...b.pivot); spinQ.transformVector(point, point);
      e.setLocalRotation(spinQ); e.setLocalPosition(b.to[0] - point.x, b.to[1] - point.y, b.to[2] - point.z);
    }
  };
  // the side stand (shown while the bike is parked): its foot meets the ground when the bike leans left by standLean
  const standLean = .2, out = .32, foot = out * Math.tan(standLean), leg = { id: 'stand', parts: [], paint: '#1d2024' };
  const ring = (x, y, z, r) => Array.from({ length: 8 }, (_, k) => { const a = k / 8 * Math.PI * 2; return [x + Math.cos(a) * r * .5, y + Math.cos(a) * r, z + Math.sin(a) * r]; });
  loft(leg, [ring(-.12, .27, -.02, .014), ring(-out, foot + .02, -.1, .011)], () => ['trim', '#23272c']);
  loft(leg, [0, .012].map(h => [[-out - .03, foot + h, -.14], [-out + .03, foot + h, -.14], [-out + .03, foot + h, -.06], [-out - .03, foot + h, -.06]]), () => ['trim', '#14171a']);
  const stand = attach(app, 'Side stand', geometryMeshes(device, partsToGeometry(source, leg)).meshes, rig.bodyPivot); stand.enabled = false;
  rig.dent = () => {}; rig.repair = () => {};
  const b = model.bounds;
  // v110.84: the first-person eye is the rider's own: just ahead of the pose's head point (the head itself is hidden then)
  const hp = source.riderPose(poseName).head, eyeAt = [hp[0], hp[1] - .01, hp[2] + .07];
  return { ...rig, model, bounds: b, carId: id, entry, special: false, bike: true, rider: riderEntity, riderBones: bones, eyeAt, ride, stand, standLean, paint: PAINTS[paint] || paint,
    seat: model.seat, mass: entry.mass, perf: performance(entry), width: Math.max(.35, b.max[0]), length: b.max[2] - b.min[2] };
}

export function buildCar(app, { id = 'rennsport', paint = 'silver', special = false, detail = 1, parent, livery = 'full', rims = null, recolor = null, calipers = null } = {}) {
  const source = globalThis.VehicleModels;
  const entry = GARAGE[id] || GARAGE.rennsport;
  if (entry.bike) return buildBike(app, entry, id, paint, parent, rims);
  const modelId = entry.model || id, rennsport = id === 'rennsport';
  const edition = rennsport ? (livery === 'clean' ? 'clean' : true) : special && !entry.noEdition && source.editions[modelId] ? true : false;
  // v110.46: scaled to the real car's body (vehicle-real.mjs); the Rennsport keeps its tuned race-car constants
  const raw = source.get(modelId, rennsport ? null : PAINTS[paint] || paint, edition, Math.max(detail, 2)), realS = rennsport ? null : realScale(modelId, raw);
  const plain = enlargeMirrors(scaleModel(raw, realS));
  // Windows and windscreen stay plain shiny black: livery decals lying on the glass are left out.
  // v110.59 bodywork (vehicle-bodywork.mjs): the plain model is what everything is measured from; the dressed one is drawn
  const model = plain, fit59 = cockpitFit(plain), wheels59 = rennsport ? RENNSPORT.wheels : measureWheels(plain);
  const shown = dressBody(plain, { id, wheels: wheels59, F: panelFrame(plain, wheels59, fit59) });
  const onGlass = perFace(underGlass(source, model, true));
  // Tracked vehicles (RaptorTrax): the rollers stay in the body; the tread belts are animated separately.
  const tracked = !!(model.treads && model.treads.length);
  // v110.47 (QA): a tracked vehicle's track units (rollers and belts) are not part of the sprung body either: each one
  // hangs on its own corner's suspension (below)
  const skipPart = part => part.component === 'wheel';
  // v110.41: the painted shell is cut into body panels (vehicle-panels.mjs): each face goes to the panel it sits on,
  // measured from this car's axles, wheels, beltline and glass; the shell keeps the rest (roof, pillars, sills, glass)
  const fitP = cockpitFit(model), wheelsP = rennsport ? RENNSPORT.wheels : measureWheels(model), PFR = panelFrame(model, wheelsP, fitP);
  const panelKey = perFace(face => { const pts = face.points || [], n = face.normal || [0, 0, 0]; if (!pts.length || face.fixed) return null;   // v110.91: a towed trailer stays on
    // faces are in the model's own frame (+x = the car's right); the rig mirrors x (+x = left), and so do the panels
    const c = [0, 0, 0]; for (const q of pts) { c[0] -= q[0] / pts.length; c[1] += q[1] / pts.length; c[2] += q[2] / pts.length; }
    const own = panelOf(c, [-n[0], n[1], n[2]], PFR); if (own !== null || face.material === 'glass' || n[1] < .5) return own;
    // v110.84: a stripe lying across a lid and the roof goes with the lid when half its corners are on it, so it never
    // floats over an open bay
    const on = { hood: 0, lidR: 0 }; for (const q of pts) { const k = panelOf([-q[0], q[1], q[2]], [-n[0], n[1], n[2]], PFR); if (k in on) on[k]++; }
    return on.hood * 2 >= pts.length ? 'hood' : on.lidR * 2 >= pts.length ? 'lidR' : null; });
  const baseSkip = face => face.material !== 'glass' && onGlass(face);   // nothing at all under the windows: no depth fight in sunlight
  const groups = partsToGeometry(source, shown, skipPart, [0, 0, 0], face => baseSkip(face) || panelKey(face) !== null, false, recolor);
  const panelGroups = PANELS.map(p => [p, partsToGeometry(source, shown, skipPart, [0, 0, 0], face => baseSkip(face) || panelKey(face) !== p, false, recolor)]);
  const body = geometryMeshes(app.graphicsDevice, groups);
  // Cockpit shell: the same body with the window areas opened (inner surfaces are drawn from inside).
  // Single-sided, so from inside only the inner pass (cabin) shows the shell; the outer pass still shows the
  // hood, wings and mirror housings through the open windows.
  // Open-top cars (the MX-5): the model is closed over the cockpit (the 2D renderer never needed it open), so in
  // the cockpit view the deck over the cabin opening is cut away as well.
  const fit0 = cockpitFit(model), glassCut = underGlass(source, model);
  // open tops: the MX-5, and open special editions (the Zonda Roadster Special)
  const openTop = ['miata'].includes(modelId) || !!(edition === true && source.editions[modelId]?.model?.open);
  const deck = face => {
    if (!openTop) return false;
    const n = face.normal, c = face.points.reduce((m, p) => [m[0] + p[0] / face.points.length, m[1] + p[1] / face.points.length, m[2] + p[2] / face.points.length], [0, 0, 0]);
    // the deck over the opening, and any solid the 2D-era model kept inside the cabin volume
    return (n[1] > .55 && c[1] > .6 && Math.abs(c[0]) < fit0.halfW * .82 || c[1] > .4 && Math.abs(c[0]) < fit0.halfW * .74)
      && c[2] < fit0.wsZ + .05 && c[2] > fit0.wsZ - 1.85;
  };
  const shellGroups = partsToGeometry(source, shown, skipPart, [0, 0, 0], face => glassCut(face) || deck(face), true, recolor);
  const shellOuter = geometryMeshes(app.graphicsDevice, shellGroups);
  const cockpitShell = shellOuter.meshes.map(([mesh]) => mesh);
  const offroad = ['g63', 'raptor', 'rsq8', 'f150', 'jeep', 'bronco', 'hummerev', 'tank'].includes(modelId), measured = rennsport ? RENNSPORT.wheels : measureWheels(model);
  const specs = measured.map(w => ({
    ...w,
    geometry: { R: w.R, width: w.width, rim: rennsport ? RENNSPORT.rim : w.R * (offroad ? .58 : .66), disc: w.disc,
      spokes: rennsport || modelId === 'porsche' ? 10 : offroad ? 6 : 5, side: w.side, detail: 2,
      style: rennsport ? 'multi' : WHEEL_STYLE[modelId] || 'multi', tread: rennsport ? 'slick' : ['g63', 'raptor', 'f150', 'jeep', 'bronco', 'hummerev'].includes(modelId) ? 'offroad' : 'road', spikes: modelId === 'f150',
      caliperA: w.front ? -2.05 : -2.15,
      colors: { ...(offroad ? { caliper: '#3a3f44', caliperFace: '#4d5359' } : { caliper: '#c4232f', caliperFace: '#de3a43' }), ...(modelId === 'bronco' ? { spoke: '#121316', spokeFace: '#1d1f23', lip: '#2a2d31', barrel: '#121316', nut: '#24272b' } : {}), ...(rims || {}), ...(calipers || {}) } }
  }));
  const axleZ = measured.map(w => w.center[2]), height = model.bounds ? model.bounds.max[1] : 1.36;
  const cg = rennsport ? RENNSPORT.cg : [0, Math.min(.75, height * .34), (Math.max(...axleZ) + Math.min(...axleZ)) / 2 + .05];
  const rig = makeRig(app, model.name || entry.name, body, specs, cg, parent);
  rig.maxSteer = RENNSPORT.limits.steer;
  brakeLights(rig);
  if (tracked) {
    // Track units, not wheels: hide the wheel assemblies (kept for the physics' axle layout) and cycle the
    // eight phase-shifted tread meshes of v109's trackVariant by distance travelled.
    for (const w of rig.wheels) { w.spin.enabled = false; if (w.caliper) w.caliper.enabled = false; }
    // v110.47 (QA): each track unit (its rollers and its belt) belongs to the hidden wheel assembly at its corner and
    // hangs on that wheel's mount, so it follows that corner's suspension travel (and the front units steer with the
    // wheels). Before, the belts rode on the rolling body: in a turn one side lifted ~45 cm while the other sank into
    // the road. The model's parts are in its own frame (+x right); the rig's +x is the left.
    const cornerOf = new WeakMap(), corner = part => { if (!cornerOf.has(part)) { let cx = 0, cz = 0; for (const v of part.v) { cx += v[0]; cz += v[2]; } cx /= part.v.length; cz /= part.v.length;
      let bi = 0, bd = Infinity; rig.wheels.forEach((w, i) => { const d = Math.hypot(w.center[0] + cx, w.center[2] - cz); if (d < bd) { bd = d; bi = i; } }); cornerOf.set(part, bi); } return cornerOf.get(part); };
    const onMount = (name, geo, i) => { const w = rig.wheels[i], e = attach(app, name, geometryMeshes(app.graphicsDevice, geo).meshes, w.mount); e.setLocalPosition(-w.center[0], -w.center[1], -w.center[2]); e.render.castShadows = true; return e; };
    rig.wheels.forEach((w, i) => onMount('Track rollers ' + w.id, partsToGeometry(source, model, part => part.component !== 'wheel' || !!part.tread || corner(part) !== i), i));
    const phases = Array.from({ length: 8 }, (_, k) => {
      const variant = k ? scaleModel(source.trackVariant(raw, k, 8), realS) : model;
      return rig.wheels.map((w, i) => { const e = onMount('Tread phase ' + k + ' ' + w.id, partsToGeometry(source, variant, part => !part.tread || corner(part) !== i), i); e.enabled = k === 0; return e; });
    });
    let shown = 0;
    rig.setTreads = travel => {
      const k = ((Math.floor(travel / .0125) % 8) + 8) % 8;              // ~0.1 m tread pitch, as in v109
      if (k === shown) return; for (const e of phases[shown]) e.enabled = false; for (const e of phases[k]) e.enabled = true; shown = k;
    };
  }
  /* Crash damage: dent the body around an impact (rig space: lx, lz on the ground plane, j = impulse).
   * Vertices within the dent radius are pushed in toward the car, most at the centre of the hit. */
  const originals = new Map();
  rig.dent = (lx, lz, j) => {
    const k = Math.max(0, Math.min(1, j / 22000)), R = .3 + .55 * k, depth = .03 + .24 * k;
    const ol = Math.hypot(lx, lz * .45) || 1, ox = lx / ol, oz = lz * .45 / ol;   // outward from the car's centre
    for (const mi of rig.body.render.meshInstances) {
      const mesh = mi.mesh, pos = [];
      mesh.getPositions(pos);
      if (!originals.has(mesh)) originals.set(mesh, pos.slice());
      let changed = false;
      for (let i = 0; i < pos.length; i += 3) {
        const dx = pos[i] - lx, dy = (pos[i + 1] - .55) * .8, dz = pos[i + 2] - lz, d = Math.hypot(dx, dy, dz);
        if (d >= R) continue;
        const f = (1 - d / R) ** 2 * depth;
        pos[i] -= ox * f; pos[i + 2] -= oz * f; pos[i + 1] -= f * .15; changed = true;
      }
      if (changed) { mesh.setPositions(pos); mesh.update(); }
    }
  };
  rig.repair = () => { for (const [mesh, pos] of originals) { mesh.setPositions(pos); mesh.update(); } originals.clear(); };
  // local panel damage, debris, exposed structure, breakdown and wrecks (vehicle-damage-rig.mjs); replaces rig.dent's
  // whole-body squish for driving hits (rig.dent stays for the legacy callers)
  installPanels(app, rig, { id, panelGroups, shell: groups, F: PFR, layout: ENGINE[id] || 'front', meshesOf: g => geometryMeshes(app.graphicsDevice, g), wheels: wheelsP });
  const cockpitOuter = attach(app, 'Rennsport shell (cockpit view)', shellOuter.meshes, rig.bodyPivot);
  cockpitOuter.setLocalPosition(-cg[0], -cg[1], -cg[2]);
  cockpitOuter.enabled = false;
  const b = model.bounds;
  if (!entry.bike) source.forget?.(raw);   // v110.80: the drawn meshes are made; a full garage kept every source model
  return {
    ...rig, bounds: b, cockpitShell, cockpitOuter, mirrorGlass: model.mirrorGlass, carId: id, entry, special: !rennsport && edition === true,
    eye: model.eye,   // v110.92: open single seats (go-kart, cage ball) take the F1 cockpit view from this eye
    fit: cockpitFit(model), openTop, plow: (modelId === 'raptor' && edition === true) || modelId === 'bronco', indestructible: modelId === 'bronco',   // RaptorTrax plows through traffic (v109)
    mass: rennsport ? undefined : entry.mass, perf: rennsport ? null : performance(entry),
    width: b.max[0], length: b.max[2] - b.min[2], drive: DRIVETRAIN[id] || 'rwd', lockMax: id === 'bronco' ? .72 : id === 'raptor' || id === 'g63' ? .52 : id === 'batmobile' ? .5 : .6,
    animate: demoMotion(rig, RENNSPORT.limits)
  };
}

/* ---------------------------------------------------------------------------- traffic */
/* The v109 Bayshore lineup (playcanvas-traffic.mjs port of the legacy parametric models), with each
 * wheel as its own assembly (one merged mesh and one draw per wheel; no calipers at traffic range). */
export function trafficStyle(app, type, colorName = 'white', detail = 1) {
  const built = buildV109Traffic(type, colorName);
  const heavy = type === 'truck' || type === 'bus';
  const body = geometryMeshes(app.graphicsDevice, Object.entries(built.groups));
  const wheels = built.wheels.map(w => ({ ...w,
    geometry: { R: w.R, width: w.width, rim: w.R * (heavy ? .6 : .64), disc: w.R * .5, spokes: heavy ? 8 : 5, side: w.side,
      detail, merge: true, noCaliper: true,
      colors: heavy ? { spoke: '#a3a9ae', spokeFace: '#bcc2c6', barrel: '#585e63', lip: '#aeb4b8', nut: '#6c7277' }
        : { spoke: '#a9b4b7', spokeFace: '#c3ccce', barrel: '#262d31', lip: '#b4bec1', nut: '#7f8a8e' } } }));
  return { type, colorName, body, wheels, width: built.width, length: built.length, height: built.height,
    triangles: body.triangles };
}

/* Realistic traffic: the detailed VehicleModels street cars (and a few garage cars as the sporty ones),
 * built through the same pipeline as the player car (livery, lamps, glass, measured wheel assemblies).
 * Detail 1 up close and detail 0 beyond 60 m (swapped by trafficRig's lod). */
export const TRAFFIC_MODELS = { sedan: 'ev_sedan', hatch: 'ev_hatch', suv: 'ev_suv', van: 'ev_minivan', kei: 'ev_kei',
  pickup: 'ev_pickup', bus: 'ev_bus' };
export function modelTrafficStyle(app, type, color, modelId = TRAFFIC_MODELS[type], models = null) {
  const source = globalThis.VehicleModels, device = app.graphicsDevice;
  const make = d => { const base = source.get(modelId, color, false, d); return HEAVY[modelId] ? HEAVY[modelId](base, color, d) : base; };
  const near0 = models ? models.near : make(1), sN = models ? null : realScale(modelId, near0);   // garage-model traffic: real size too
  const near = scaleModel(near0, sN), far = models ? models.far : scaleModel(make(0), sN);
  const skip = part => part.component === 'wheel';
  const body = geometryMeshes(device, partsToGeometry(source, dressBody(near, { wheels: measureWheels(near), light: true }), skip));
  const bodyFar = geometryMeshes(device, partsToGeometry(source, far, skip));
  const heavy = type === 'bus' || type === 'truck';
  const wheels = measureWheels(near).map(w => ({ ...w,
    geometry: { R: w.R, width: w.width, rim: w.R * (heavy ? .6 : .66), disc: w.R * .5, spokes: heavy ? 8 : 5, side: w.side, style: heavy ? undefined : TRAFFIC_WHEEL[type] || 'multi',
      detail: 1, merge: true, noCaliper: true,
      colors: heavy ? { spoke: '#a3a9ae', spokeFace: '#bcc2c6', barrel: '#585e63', lip: '#aeb4b8', nut: '#6c7277' }
        : { spoke: '#a9b4b7', spokeFace: '#c3ccce', barrel: '#262d31', lip: '#b4bec1', nut: '#7f8a8e' } } }));
  const b = near.bounds;
  return { type, colorName: color, body, bodyFar, wheels, width: b.max[0], length: b.max[2] - b.min[2], height: b.max[1],
    triangles: body.triangles, model: modelId };
}

/* Each car gets its own tail-lamp material so its brake lights can brighten on their own. */
function brakeLights(rig) {
  const tail = surface('tail');
  const mine = tail.clone(); mine.update();
  for (const mi of rig.body.render.meshInstances) if (mi.material === tail) mi.material = mine;
  let on = null;
  rig.setBrake = b => { if (b === on) return; on = b; if (b) mine.emissive.set(1.9, .55, .5); else mine.emissive.set(.72, .62, .62); mine.update(); };   // brighter, redder when braking
  rig.setBrake(false);
}

export function trafficRig(app, style, name = style.type) {
  const rig = makeRig(app, name, style.body, style.wheels, [0, style.height * .42, 0]);
  brakeLights(rig);
  // Distance detail for the wheels: full spokes up close, a 10-sided 5-spoke wheel beyond 60 m, and no
  // wheel geometry beyond 180 m (the body's arch wells keep the silhouette and wheel placement readable).
  const device = app.graphicsDevice;
  // Low-detail wheel as a child of each spin node (so it turns with it); toggle visibility, never swap
  // mesh instances (the render component destroys replaced instances).
  const farWheels = rig.wheels.map((w, i) => {
    const e = attach(app, w.spin.name + ' far', wheelMeshes(device, { ...style.wheels[i].geometry, detail: 0 }).spin.meshes, w.spin);
    e.enabled = false;
    return e;
  });
  let farBody = null;
  if (style.bodyFar) {
    farBody = attach(app, name + ' body far', style.bodyFar.meshes, rig.bodyPivot);
    farBody.setLocalPosition(-rig.cg[0], -rig.cg[1], -rig.cg[2]);
    farBody.render.castShadows = true;
    farBody.enabled = false;
  }
  let level = 1;
  function lod(distance) {
    const next = distance > 180 ? -1 : distance > 60 ? 0 : 1;
    if (next === level) return;
    level = next;
    if (farBody) { farBody.enabled = next < 1; rig.body.enabled = next === 1; }
    rig.wheels.forEach((w, i) => {
      w.spin.enabled = next >= 0;
      w.spin.render.enabled = next === 1;
      farWheels[i].enabled = next === 0;
    });
  }
  /* v110.43 damage for traffic: the bodies are shared by every car of a style, so the first hit gives this car its own
   * copy (near and far body), dented locally from then on; recycle() puts the shared meshes back. */
  let own = null;
  const bodies = () => [rig.body, farBody].filter(Boolean).flatMap(e => e.render.meshInstances);
  function hurt(lx, lz, j) {
    if (!own) own = bodies().map(mi => { const orig = mi.mesh, copy = cloneMesh(device, orig); mi.mesh = copy; return { mi, orig, copy }; });
    const k = Math.max(0, Math.min(1, j / 26000)), R = .35 + .6 * k, depth = .03 + .22 * k;
    const ol = Math.hypot(lx, lz * .45) || 1, ox = lx / ol, oz = lz * .45 / ol, pos = [];
    for (const { copy } of own) {
      copy.getPositions(pos); let changed = false;
      for (let i = 0; i < pos.length; i += 3) { const dx = pos[i] - lx, dy = (pos[i + 1] - .55) * .8, dz = pos[i + 2] - lz, d = Math.hypot(dx, dy, dz); if (d >= R) continue;
        const f = (1 - d / R) ** 2 * depth; pos[i] -= ox * f; pos[i + 2] -= oz * f; pos[i + 1] -= f * .15; changed = true; }
      if (changed) { copy.setPositions(pos); copy.update(pc.PRIMITIVE_TRIANGLES); }
    }
  }
  function recycle() { if (!own) return; for (const { mi, orig, copy } of own) { mi.mesh = orig; copy.destroy(); } own = null; }
  return { ...rig, style, spinAngle: 0, lod, hurt, recycle, get damaged() { return !!own; } };
}
function cloneMesh(device, m) {
  const pos = [], nor = [], col = [], uv = [], idx = [];
  m.getPositions(pos); m.getNormals(nor); m.getColors(col); m.getUvs(0, uv); m.getIndices(idx);
  const n = new pc.Mesh(device); n.setPositions(pos); if (nor.length) n.setNormals(nor); if (col.length) n.setColors(col); if (uv.length) n.setUvs(0, uv);
  n.setIndices(idx); n.update(pc.PRIMITIVE_TRIANGLES); return n;
}
