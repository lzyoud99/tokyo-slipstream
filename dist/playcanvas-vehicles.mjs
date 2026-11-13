import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach } from './playcanvas-world.mjs';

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
const materialCache = new Map();
function surface(kind, twoSided = false) {
  const key = kind + (twoSided ? '|2' : '');
  if (materialCache.has(key)) return materialCache.get(key);
  const m = new pc.StandardMaterial();
  if (twoSided) { m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = true; }
  m.diffuseVertexColor = true;
  m.useSkybox = false;
  const set = (gloss, spec) => { m.gloss = gloss; m.specular.set(spec, spec, spec); };
  switch (kind) {
    case 'paint': set(.84, .42); m.clearCoat = .65; m.clearCoatGloss = .9; break;   // clear-coated paint
    case 'glass': set(.94, .78); break;                                               // dark glass, sharp sun glint
    case 'metal': set(.72, .62); break;                                               // rotors, lips, exhaust tips
    case 'satin': set(.48, .18); break;                                               // painted wheels, carbon
    case 'rubber': set(.18, .035); break;                                             // tyres
    case 'light':
      m.useLighting = false; m.diffuseVertexColor = false; m.diffuse.set(0, 0, 0);
      m.emissive.set(1, 1, 1); m.emissiveVertexColor = true; break;
    default: set(.26, .07);                                                           // trim, grille, plastics
  }
  m.update();
  materialCache.set(key, m);
  return m;
}
const KIND = {
  paint: 'paint', accent: 'paint', glass: 'glass', head: 'light', tail: 'light', plate: 'light',
  metal: 'metal', wheel: 'satin', brake: 'metal', rubber: 'rubber'
};

/* Convert VehicleModels parts into one Geometry per material kind, skipping parts by predicate. */
function partsToGeometry(source, model, skip = () => false, offset = [0, 0, 0]) {
  const out = new Map();
  const all = source.faces(model);
  let k = 0;
  const [ox, oy, oz] = offset;
  for (const part of model.parts) {
    const n = part.faces.length, skipped = skip(part);
    for (let j = 0; j < n; j++, k++) {
      if (skipped) continue;
      const face = all[k];
      if (!face.triangles.length) continue;
      const kind = KIND[face.material] || 'trim';
      if (!out.has(kind)) out.set(kind, new Geometry());
      const g = out.get(kind);
      const pts = face.points.map(p => [p[0] + ox, p[1] + oy, p[2] + oz]);
      const tint = source.material(model, face);
      g.polygon(pts, tint, face.vertexNormals, face.triangles);
      if (face.twoSided) g.polygon(pts, tint, face.vertexNormals.map(nm => nm.map(v => -v)), face.triangles);
    }
  }
  return out;
}

function geometryMeshes(device, groups, twoSided = false) {
  const meshes = [];
  let triangles = 0;
  for (const [kind, g] of groups) {
    if (!g.indices.length) continue;
    meshes.push([g.mesh(device), surface(kind, twoSided)]);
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

/* One wheel in local space: axle along X, centred on the origin, outer face toward +X * side.
 * Returns separate geometry for the spinning assembly and the fixed caliper.
 * spec: {R, width, rim, disc, spokes, caliperA, colors{...}, detail: 2 full / 1 traffic / 0 far} */
export function wheelGeometry(spec) {
  const { R, width: w, rim, disc = rim * .82, spokes = 10, side = 1, detail = 2 } = spec;
  const col = { tread: '#1f2124', wall: '#17191b', wallBand: '#25282b', barrel: '#191c20', spoke: '#2a2e33',
    spokeFace: '#3e444b', lip: '#565d63', nut: '#d82637', rotor: '#8a9095', rotorHat: '#454a50', slot: '#3a3e42',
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
  const tyre = [P(-hw * .93, rim + .006), P(-hw, rim + .035), P(-hw, R - sh), P(-hw + sh * .35, R - sh * .28),
    P(-hw + sh, R), P(hw - sh, R), P(hw - sh * .35, R - sh * .28), P(hw, R - sh), P(hw, rim + .035), P(hw * .93, rim + .006)];
  if (side < 0) tyre.reverse();
  const tyreColors = side < 0
    ? [col.wall, col.wall, col.wallBand, col.wall, col.tread, col.wall, col.wallBand, col.wall, col.wall]
    : [col.wall, col.wall, col.wallBand, col.wall, col.tread, col.wall, col.wallBand, col.wall, col.wall];
  lathe(spin.rubber, tyre.map(([x, r]) => [x, r]), sides, tyreColors);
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
        spin.metal.polygon(side > 0 ? q : q.reverse(), col.slot);
      }
    }
  }
  // Forged spokes from the centre-lock hub out to the lip, dished inward at the hub.
  const xHub = hw * .58, xLip = hw * .9, hub = detail >= 2 ? .062 : .07;
  const count = detail >= 1 ? spokes : 5;
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2;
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
    for (const a of [a0 - span / 2, a0 + span / 2]) {
      const q = [pt(a, r0, xi), pt(a, r1, xi), pt(a, r1, xo), pt(a, r0, xo)];
      fixed.satin.polygon(q, col.caliper);
      fixed.satin.polygon([...q].reverse(), col.caliper);
    }
  }
  return { spin: one ? { satin: one } : spin, fixed };
}

const wheelCache = new Map();
function wheelMeshes(device, spec) {
  const key = JSON.stringify(spec);
  if (wheelCache.has(key)) return wheelCache.get(key);
  const { spin, fixed } = wheelGeometry(spec);
  const result = { spin: geometryMeshes(device, Object.entries(spin), true), fixed: geometryMeshes(device, Object.entries(fixed), true) };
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
    const mesh = wheelMeshes(device, spec.geometry);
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
    if (pose.steer !== undefined && w.front) w.steer = pose.steer;
    if (pose.travel !== undefined) w.travel = Array.isArray(pose.travel) ? pose.travel[i] : pose.travel;
    if (pose.spin !== undefined) w.angle = Array.isArray(pose.spin) ? pose.spin[i] : pose.spin;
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
  limits: { steer: .52, roll: .045, rollPerG: .035, pitch: .025, pitchPerG: .022, travel: .045 }
};

export function buildRennsport(app, { detail = 1, parent } = {}) {
  const source = globalThis.VehicleModels;
  const model = source.get('porsche', null, 'clean', detail);
  const groups = partsToGeometry(source, model, part => part.component === 'wheel');
  const body = geometryMeshes(app.graphicsDevice, groups);
  const specs = RENNSPORT.wheels.map(w => ({
    ...w,
    geometry: { R: w.R, width: w.width, rim: RENNSPORT.rim, disc: w.disc, spokes: 10, side: w.side, detail: 2,
      caliperA: w.front ? -2.05 : -2.15, colors: { caliper: '#c4232f', caliperFace: '#de3a43' } }
  }));
  const rig = makeRig(app, 'Porsche 911 GT3 R Rennsport', body, specs, RENNSPORT.cg, parent);
  const b = model.bounds;
  return {
    ...rig, model, bounds: b,
    width: b.max[0], length: b.max[2] - b.min[2],
    animate: demoMotion(rig, RENNSPORT.limits)
  };
}

/* ---------------------------------------------------------------------------- traffic */
/* Wheel positions of the v109 blocky lineup (VehicleModels 'blk_*'), from the same table. */
const TRAFFIC_WHEELS = {
  sedan: { L: 4.85, W: 1.84, R: .33, ax: [.95, 2.83] }, hatch: { L: 4.28, W: 1.80, R: .32, ax: [.88, 2.64] },
  suv: { L: 4.65, W: 1.86, R: .37, ax: [.95, 2.69] }, van: { L: 5.15, W: 1.99, R: .36, ax: [1.0, 3.09] },
  kei: { L: 3.40, W: 1.475, R: .29, ax: [.52, 2.46] }, pickup: { L: 5.89, W: 2.03, R: .42, ax: [1.0, 3.68] },
  sport: { L: 4.40, W: 1.90, R: .34, ax: [1.0, 2.55] }, bus: { L: 12.0, W: 2.55, R: .50, ax: [2.7, 6.0], heavy: true },
  truck: { L: 8.75, W: 2.25, R: .48, ax: [1.3, 5.2], heavy: true }
};

export function trafficStyle(app, type, paint, detail = 1) {
  const source = globalThis.VehicleModels;
  const model = source.get('blk_' + type, paint, false, 0);
  const t = TRAFFIC_WHEELS[type];
  const groups = partsToGeometry(source, model, part => part.component === 'wheel');
  const body = geometryMeshes(app.graphicsDevice, groups);
  const half = t.L / 2, hw = t.W / 2, width = t.heavy ? .30 : .22;
  const wheels = [];
  t.ax.forEach((d, axle) => {
    for (const side of [1, -1]) {
      const z = half - d;
      wheels.push({ id: (axle ? 'R' : 'F') + (side > 0 ? 'L' : 'R'), front: axle === 0, side,
        center: [side * (hw - .10), t.R, z],
        geometry: { R: t.R, width, rim: t.R * (t.heavy ? .58 : .62), disc: t.R * .5, spokes: t.heavy ? 8 : 5, side, detail, merge: true, noCaliper: true,
          colors: t.heavy ? { spoke: '#8d9399', spokeFace: '#a7adb2', barrel: '#5e646a', lip: '#9aa0a5', nut: '#5e646a' }
            : { spoke: '#9aa1a7', spokeFace: '#b8bec3', barrel: '#30353a', lip: '#a9afb4', nut: '#7b8187' } } });
    }
  });
  return { type, model, body, wheels, width: model.bounds.max[0], length: model.bounds.max[2] - model.bounds.min[2],
    triangles: body.triangles };
}

export function trafficRig(app, style, name = style.type) {
  const rig = makeRig(app, name, style.body, style.wheels, [0, style.model.h * .42, 0]);
  return { ...rig, style, spinAngle: 0 };
}
