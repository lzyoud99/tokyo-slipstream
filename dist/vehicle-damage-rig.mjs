import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { PANELS, makeDamage, applyHit, tickDamage, damageEffects, makeDebris, stepDebris } from './vehicle-panels.mjs';

/* Claude: local damage on a car rig (v110.41), built on the panel split from vehicle-panels.mjs.
 *   - every panel is its own entity on a pivot at its hinge (hood and rear lid at the glass, doors at their front
 *     edge, bumpers at their top edge, fenders at their bottom edge);
 *   - dents deform only the panel that took the hit; a loose panel sags on its hinge and rattles with speed;
 *   - a torn-off panel becomes debris: a rigid body that keeps the car's momentum plus a kick, tumbles, bounces,
 *     slides and settles; it is given thickness (an inner skin in e-coat grey and a rim along its edges);
 *   - what a missing panel uncovers is built the first time it comes off, for that car's layout: an engine bay
 *     (block, cam covers, intake, radiator, strut towers, battery, coolant tank) or a front trunk under the hood; a
 *     rear or mid engine (flat-six with its fan, or a V8 / V12) or a boot under the rear lid; bumper beams, crash
 *     cans, radiator / intercooler cores and exhausts behind the bumpers; black wheel liners round the wheels behind
 *     the fenders; a closed cabin (floor, dash, bulkheads, headliner, door cards, seats) behind a missing door;
 *   - a stalled engine smokes, a fire burns over the engine, an explosion throws every remaining panel and chars
 *     the car; repair puts everything back (panels, dents, materials, structure hidden).
 * Active debris is capped (oldest settled pieces are hidden). Body frame: +x left, +z forward, y up. */
const MAX_DEBRIS = 10;
const debrisPool = [];
const V8 = new Set(['mustang', 'hellcat', 'corvette', 'amg', 'g63', 'raptor', 'rsq8', 'batmobile', 'jesko']);
let charred = null, fireMat = null;
const charredMat = () => charred ??= (() => { const m = new pc.StandardMaterial(); m.diffuse = new pc.Color(.07, .065, .06); m.gloss = .12; m.useSkybox = false; m.update(); return m; })();
const fireMaterial = () => fireMat ??= (() => { const m = new pc.StandardMaterial(); m.useLighting = false; m.useFog = false; m.diffuse = new pc.Color(0, 0, 0); m.emissive = new pc.Color(1, .45, .1); m.opacity = .75; m.blendType = pc.BLEND_ADDITIVE; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.update(); return m; })();

function bboxOf(groups) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let n = 0;
  for (const g of groups.values()) for (let i = 0; i < g.positions.length; i += 3) { for (let k = 0; k < 3; k++) { const v = g.positions[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; } n++; }
  return n ? { mn, mx, c: [0, 1, 2].map(k => (mn[k] + mx[k]) / 2) } : null;
}
/* thickness for a detached panel: an inner skin 22 mm under every outer triangle (reversed, e-coat grey) and a rim
 * joining the two along the panel's open edges */
function thickness(groups) {
  const g = new Geometry(), T = .022, ecoat = '#3a3d40', rim = '#2c2e31';
  for (const src of groups.values()) {
    const P = src.positions, N = src.normals, I = src.indices, key = i => P[i * 3].toFixed(3) + ',' + P[i * 3 + 1].toFixed(3) + ',' + P[i * 3 + 2].toFixed(3);
    const inner = i => [P[i * 3] - N[i * 3] * T, P[i * 3 + 1] - N[i * 3 + 1] * T, P[i * 3 + 2] - N[i * 3 + 2] * T], outer = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    const edges = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      const n0 = [-N[a * 3], -N[a * 3 + 1], -N[a * 3 + 2]];
      g.polygon([inner(a), inner(c), inner(b)], ecoat, [n0, n0, n0]);
      for (const [u, v] of [[a, b], [b, c], [c, a]]) { const ku = key(u), kv = key(v), k = ku < kv ? ku + '|' + kv : kv + '|' + ku; const e = edges.get(k); if (e) e.n++; else edges.set(k, { n: 1, u, v }); }
    }
    for (const e of edges.values()) if (e.n === 1) { const q = [outer(e.u), outer(e.v), inner(e.v), inner(e.u)]; if (Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1], q[0][2] - q[1][2]) > 1e-4) g.polygon(q, rim); }
  }
  return g;
}

/* what lies under each panel, for this car (model frame) */
function underStructure(region, F, carId, layout) {
  const g = new Geometry(), hw = F.halfW, R = F.R, belt = F.belt, black = '#17181a', ecoat = '#34373a', alu = '#8a8f94', dark = '#26282b';
  const box = (x, y, z, w, h, d, col, top) => g.box(x, y, z, w, h, d, col, top || col);
  const engineBay = (z0, z1, kind) => {
    const zc = (z0 + z1) / 2, len = z1 - z0, y0 = R * .7, top = belt - .07;
    box(0, y0 - .04, zc, hw * 1.5, .04, len, black);                                         // bay floor / undertray
    for (const s of [-1, 1]) box(s * hw * .76, y0, zc, .04, top - y0, len, ecoat);           // inner fenders
    box(0, y0, z0 + .02, hw * 1.5, top - y0, .04, ecoat);                                     // firewall / bulkhead
    if (kind === 'trunk') { box(0, y0 + .02, zc, hw * 1.3, .03, len * .9, '#2a2b2e'); for (const s of [-1, 1]) box(s * hw * .62, y0, zc, .03, (top - y0) * .7, len * .85, '#2e2f32'); return; }
    const v8 = kind === 'v8' || kind === 'v12', flat6 = kind === 'flat6', ew = flat6 ? hw * 1.15 : v8 ? .66 : .5, eh = flat6 ? .3 : .38, el = Math.min(len * .62, flat6 ? .62 : v8 ? .78 : .6);
    box(0, y0 + .05, zc, ew, eh, el, '#5c6066', '#676b70');                                   // engine block
    const cam = carId === 'hellcat' ? '#b5222b' : carId === 'mustang' ? '#22262b' : carId === 'amg' || carId === 'chiron' ? '#a9adb2' : '#2a2c30';
    if (v8) for (const s of [-1, 1]) box(s * ew * .28, y0 + .05 + eh, zc, ew * .32, .09, el * .95, cam);
    else box(0, y0 + .05 + eh, zc, ew * .62, .08, el * .95, cam);
    if (flat6) for (const s of [-1, 1]) g.beam([s * hw * .2, y0 + eh + .14, zc - el * .2], [s * hw * .2, y0 + eh + .14, zc + el * .2], .16, black, 10);   // cooling fan shroud
    box(0, y0 + .05 + eh + .08, zc + el * .05, ew * .4, .1, el * .45, '#1c1d20');             // intake plenum
    box(hw * .45, y0 + .12, z1 - len * .3, .28, .2, .22, black);                              // air box
    box(-hw * .48, y0 + .1, z0 + len * .22, .2, .18, .26, '#141516', '#2b2e33');              // battery
    box(-hw * .5, y0 + .25, z1 - len * .25, .12, .14, .12, '#d9dcd2');                        // coolant tank
    for (const s of [-1, 1]) g.beam([s * hw * .62, y0, z0 + len * .55], [s * hw * .62, top - .02, z0 + len * .55], .16, '#4a4d52', 8);   // strut towers
    if (kind !== 'flat6') box(0, y0, z1 - .08, hw * 1.35, top - y0 - .05, .06, '#2c2f33', '#3b3f44');   // radiator
  };
  if (region === 'hood') {
    const z0 = F.wsZ + .05, z1 = F.zMax - .3;
    engineBay(z0, z1, layout === 'front' ? (V8.has(carId) ? 'v8' : 'i4') : 'trunk');
  } else if (region === 'lidR') {
    const z0 = F.zMin + .3, z1 = F.rgZ - .05;
    engineBay(z0, z1, layout === 'rear' ? 'flat6' : layout === 'mid' ? (carId === 'revuelto' || carId === 'zonda' ? 'v12' : 'v8') : 'trunk');
  } else if (region === 'bumperF') {
    const z = F.zMax - .28, y = R * 1.05;
    box(0, y, z, hw * 1.7, .12, .1, alu, '#a5aab0');                                          // bumper beam
    for (const s of [-1, 1]) box(s * hw * .55, y, z - .14, .1, .1, .2, '#7d8287');            // crash cans
    box(0, R * .45, z - .26, hw * 1.25, .4, .05, '#202326', '#33373b');                       // radiator / intercooler core
    for (let k = -4; k <= 4; k++) box(k * hw * .14, R * .45, z - .23, .012, .4, .02, '#4a4f55');
    box(0, R * .3, z + .05, hw * 1.5, .05, .25, black);                                       // undertray lip
  } else if (region === 'bumperR') {
    const z = F.zMin + .28, y = R * 1.05;
    box(0, y, z, hw * 1.7, .12, .1, alu, '#a5aab0');
    if (layout !== 'ev') for (const s of [-1, 1]) { g.beam([s * hw * .45, R * .55, z + .35], [s * hw * .45, R * .55, z - .05], .2, '#3b3e42', 10); g.beam([s * hw * .45, R * .55, z - .05], [s * hw * .5, R * .5, z - .22], .09, '#8f949a', 8); }
    box(0, R * .25, z + .1, hw * 1.5, .05, .3, black);
  } else if (region.startsWith('fender')) {
    const front = region[6] === 'F', s = region[7] === 'L' ? 1 : -1, wz = front ? F.fz : F.rz, wx = s * (hw - .16), r = R * 1.18;
    for (let k = 0; k < 9; k++) { const a0 = Math.PI * k / 9, a1 = Math.PI * (k + 1) / 9; g.polygon([[wx - s * .14, R + Math.sin(a0) * r, wz + Math.cos(a0) * r], [wx + s * .12, R + Math.sin(a0) * r, wz + Math.cos(a0) * r], [wx + s * .12, R + Math.sin(a1) * r, wz + Math.cos(a1) * r], [wx - s * .14, R + Math.sin(a1) * r, wz + Math.cos(a1) * r]], black); }   // wheel liner
    g.beam([wx - s * .2, R * .95, wz], [wx - s * .3, R * 2.1, wz - (front ? .05 : 0)], .1, '#56595e', 8);   // strut / damper
    g.beam([wx - s * .1, R * .9, wz], [-s * hw * .1, R * .85, wz], .05, '#3e4146', 6);         // control arm / driveshaft
  } else if (region === 'cardL' || region === 'cardR') {
    // the inside of a door that is still on: seen across the cabin through the opposite, missing door
    const s = region === 'cardL' ? 1 : -1, z0 = F.doorR - .1, z1 = F.doorF + .05;
    box(s * hw * .86, R * .75, (z0 + z1) / 2, .03, belt - R * .75 + .02, (z1 - z0) * .92, '#2a2a2e', '#323236');
    g.beam([s * hw * .84, belt - .2, z1 - .35], [s * hw * .84, belt - .2, z1 - .7], .05, '#3c3d40', 6);   // door pull
  } else if (region === 'cabin') {
    const z0 = F.doorR - .1, z1 = F.doorF + .05, zc = (z0 + z1) / 2, len = z1 - z0, trim = '#2a2a2e', y0 = R * .75, top = F.roof - .08;
    box(0, y0 - .03, zc, hw * 1.7, .03, len, '#1d1e21');                                      // floor / carpet
    box(0, y0, z1, hw * 1.7, belt - y0 + .05, .08, '#222326');                                 // dash / front bulkhead
    box(0, y0, z0 - .04, hw * 1.7, top - y0, .06, trim);                                       // rear bulkhead
    box(0, top, zc, hw * 1.6, .03, len, '#3a3a3e');                                            // headliner
    for (const s of [-1, 1]) {
      const sx = s * hw * .42, seat = carId === 'rennsport' || carId === 'porsche' ? '#262628' : '#30302f';
      box(sx, y0 + .02, zc - len * .05, hw * .62, .18, .5, seat);                              // seat base
      g.polygon([[sx - hw * .31, y0 + .2, zc - len * .05 - .22], [sx + hw * .31, y0 + .2, zc - len * .05 - .22], [sx + hw * .28, y0 + .78, zc - len * .05 - .34], [sx - hw * .28, y0 + .78, zc - len * .05 - .34]], seat);   // seat back
      g.polygon([[sx + hw * .31, y0 + .2, zc - len * .05 - .26], [sx - hw * .31, y0 + .2, zc - len * .05 - .26], [sx - hw * .28, y0 + .78, zc - len * .05 - .38], [sx + hw * .28, y0 + .78, zc - len * .05 - .38]], seat);
    }
    g.beam([hw * .42, belt - .02, z1 - .3], [hw * .42, belt + .1, z1 - .42], .32, '#151517', 14);   // steering wheel (left-hand drive)
  }
  return g;
}
const regionOf = p => p.startsWith('door') ? 'cabin' : p;
const HINGE = (p, F, bb) => {
  const hw = F.halfW;
  switch (p) {
    case 'hood': return { at: [0, bb.mx[1], bb.mn[2]], axis: 'x', loose: -.13 };
    case 'lidR': return { at: [0, bb.mx[1], bb.mx[2]], axis: 'x', loose: .15 };
    case 'doorL': return { at: [hw, bb.c[1], bb.mx[2]], axis: 'y', loose: -.16 };
    case 'doorR': return { at: [-hw, bb.c[1], bb.mx[2]], axis: 'y', loose: .16 };
    case 'bumperF': return { at: [0, bb.mx[1], bb.mn[2]], axis: 'x', loose: .09 };
    case 'bumperR': return { at: [0, bb.mx[1], bb.mx[2]], axis: 'x', loose: -.09 };
    default: { const s = p.endsWith('L') ? 1 : -1; return { at: [s * hw, bb.mn[1], bb.c[2]], axis: 'z', loose: -.08 * s }; }
  }
};

export function installPanels(app, rig, { id, panelGroups, F, layout, meshesOf, wheels }) {
  const panels = {}, centroids = {};
  for (const [p, groups] of panelGroups) {
    const bb = bboxOf(groups); if (!bb) continue;
    const h = HINGE(p, F, bb), pivot = new pc.Entity('Panel pivot ' + p); rig.body.addChild(pivot); pivot.setLocalPosition(...h.at);
    const e = attach(app, 'Panel ' + p, meshesOf(groups).meshes, pivot); e.setLocalPosition(-h.at[0], -h.at[1], -h.at[2]); e.render.castShadows = true;
    panels[p] = { pivot, e, groups, bb, hinge: h, origin: new Map(), state: 'ok', debris: null, root: null, thick: null };
    centroids[p] = bb.c;
  }
  /* v110.45 draw calls: an undamaged car draws its ten panels as one merged body (one draw per material instead of ten);
   * the first hit that marks a panel splits it back into the separate, hinged panels; a repair merges them again */
  const merged = new Map();
  for (const [, groups] of panelGroups) for (const [kind, g] of groups) {
    const k = kind.split('#')[0]; if (!merged.has(k)) merged.set(k, new Geometry()); const m = merged.get(k), o = m.positions.length / 3;
    for (const v of g.positions) m.positions.push(v); for (const v of g.normals) m.normals.push(v); for (const v of g.colors) m.colors.push(v); for (const i of g.indices) m.indices.push(i + o);   // loops: the arrays are too big to spread
  }
  const intact = attach(app, 'Body panels (intact)', meshesOf(merged).meshes, rig.body); intact.render.castShadows = true;
  let split = false;
  let inCockpit = false;   // v110.47: from the driver's seat the window-cut shell is the whole exterior; the panels are hidden
  const showSplit = on => { split = on; intact.enabled = !on && !inCockpit; for (const P of Object.values(panels)) if (!P.root) P.pivot.enabled = on && !inCockpit; };
  showSplit(false);
  const under = {};
  const structure = region => under[region] ??= (() => { const g = underStructure(region, F, id, layout); const e = attach(app, 'Under ' + region, [[g.mesh(app.graphicsDevice), material(.25)]], rig.body); e.enabled = false; return e; })();
  const fire = (() => { const g = new Geometry(); const ez = layout === 'front' ? (F.wsZ + F.zMax) / 2 : layout === 'ev' ? F.zMax - .5 : (F.rgZ + F.zMin) / 2;
    for (const [dx, dz, s] of [[0, 0, 1], [.25, .2, .7], [-.28, -.15, .8]]) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = (k + 1) / 8 * 6.283, r = .32 * s, y0 = F.belt - .05;
      g.polygon([[dx + Math.sin(a) * r, y0, ez + dz + Math.cos(a) * r], [dx + Math.sin(b) * r, y0, ez + dz + Math.cos(b) * r], [dx, y0 + 1.1 * s, ez + dz]], '#ffffff'); }
    const e = attach(app, 'Engine fire', [[g.mesh(app.graphicsDevice), fireMaterial()]], rig.body); e.enabled = false; return { e, ez }; })();
  const boom = (() => { const g = new Geometry(); g.ellipsoid(0, 0, 0, 1, 1, 1, '#ffffff', 14, 7, true);
    const e = attach(app, 'Explosion', [[g.mesh(app.graphicsDevice), fireMaterial()]], app.root); e.enabled = false; return { e, t: -1 }; })();
  let D = makeDamage(id, centroids), originalMats = null, t = 0;
  const corners = (wheels || []).map(w => [w.center[0], w.center[2]]);

  function dentPanel(P, lx, lz, j) {
    const k = Math.max(0, Math.min(1, j / 26000)), R = .25 + .4 * k, depth = .02 + .16 * k, ol = Math.hypot(lx, lz * .45) || 1, ox = lx / ol, oz = lz * .45 / ol;
    for (const mi of P.e.render.meshInstances) {
      const mesh = mi.mesh, pos = []; mesh.getPositions(pos); if (!P.origin.has(mesh)) P.origin.set(mesh, pos.slice());
      let changed = false;
      for (let i = 0; i < pos.length; i += 3) { const dx = pos[i] - lx, dy = (pos[i + 1] - .55) * .8, dz = pos[i + 2] - lz, d = Math.hypot(dx, dy, dz); if (d >= R) continue;
        const f = (1 - d / R) ** 2 * depth; pos[i] -= ox * f; pos[i + 2] -= oz * f; pos[i + 1] -= f * .15; changed = true; }
      if (changed) { mesh.setPositions(pos); mesh.update(); }
    }
  }
  function detach(p, P, carVel, kick = 3) {
    if (P.root) return;
    const wp = P.pivot.getPosition().clone(), wr = P.pivot.getRotation().clone();
    const cw = new pc.Vec3(); rig.body.getWorldTransform().transformPoint(new pc.Vec3(...P.bb.c), cw);
    const root = new pc.Entity('Debris ' + p); app.root.addChild(root); root.setPosition(cw); root.setRotation(rig.body.getRotation());
    root.addChild(P.pivot); P.pivot.setPosition(wp); P.pivot.setRotation(wr);
    P.thick ??= (() => { const e = attach(app, 'Panel thickness ' + p, [[thickness(P.groups).mesh(app.graphicsDevice), material(.2)]], P.e); return e; })();
    P.thick.enabled = true;
    const out = new pc.Vec3(P.bb.c[0], .4, P.bb.c[2]); rig.body.getWorldTransform().transformVector(out, out); out.normalize();
    const size = [P.bb.mx[0] - P.bb.mn[0], Math.max(.05, Math.min(.25, P.bb.mx[1] - P.bb.mn[1])), P.bb.mx[2] - P.bb.mn[2]];
    P.debris = makeDebris([cw.x, cw.y, cw.z], [carVel[0] + out.x * kick, carVel[1] + 2 + Math.random() * 1.5, carVel[2] + out.z * kick], size);
    P.root = root; P.baseRot = root.getRotation().clone();
    structure(regionOf(p)).enabled = true;
    // through a missing door: the opposite door's inside, if that door is still on; never this door's own card
    if (p === 'doorL' || p === 'doorR') { const other = p === 'doorL' ? 'R' : 'L'; structure('card' + p[4]).enabled = false; structure('card' + other).enabled = !panels['door' + other]?.root; }
    debrisPool.push({ P, rig }); if (debrisPool.length > MAX_DEBRIS) { const old = debrisPool.find(d => d.P.debris?.settled) || debrisPool[0]; if (old.P.root) old.P.root.enabled = false; debrisPool.splice(debrisPool.indexOf(old), 1); }
  }
  function char() {
    if (originalMats) return; showSplit(true); originalMats = new Map();
    const all = [rig.body, ...Object.values(panels).map(P => P.e)];
    for (const e of all) for (const mi of e.render?.meshInstances || []) { originalMats.set(mi, mi.material); mi.material = charredMat(); }
  }
  /* v110.47 doors: rig.openDoor('L' | 'R', holdSeconds) swings the door open; it shuts by itself after hold seconds
   * (0: stays open until rig.openDoor(side, -1) shuts it). The intact merged body is split while a door is open. */
  const doors = { L: { a: 0, target: 0, close: 0 }, R: { a: 0, target: 0, close: 0 } }; let onDoorShut = null;
  const doorsShut = () => {   // both doors shut: an undamaged car goes back to one merged body
    const clean = !originalMats && Object.values(D.panels).every(q => q.state === 'ok') && Object.values(panels).every(P => !P.origin.size); if (clean) showSplit(false);
    structure('cabin').enabled = Object.values(panels).some(P => P.root && (P === panels.doorL || P === panels.doorR)); };
  rig.openDoor = (side, hold = 1.2) => {
    const P = panels['door' + side]; if (!P || P.root) return false;
    const d = doors[side]; if (hold < 0) { d.target = 0; d.close = 0; return true; }
    if (!split) showSplit(true); structure('cabin').enabled = true;
    d.target = 1; d.close = hold ? t + hold : 0; return true;
  };
  rig.onDoorShut = f => { onDoorShut = f; };
  rig.doorOpenAmount = side => doors[side]?.a || 0;
  rig.damageState = () => D;
  rig.damageEffects = () => damageEffects(D);
  /* a hit at (lx, lz) in the body frame, impulse j (N s), carVel [vx, vy, vz] world: returns the events */
  rig.hitPanels = (lx, lz, j, carVel = [0, 0, 0]) => {
    const ev = applyHit(D, lx, lz, j, corners);
    if (!split && (ev.length || j > 1200)) showSplit(true);
    for (const e of ev) if (e.kind === 'panel') { const P = panels[e.panel]; if (!P) continue; P.state = e.to;
      if (e.to === 'off') detach(e.panel, P, carVel, 2 + Math.min(6, j / 9000)); }
    // the panel that took the hit is dented locally (unless it has gone)
    let near = null, bd = 1e9; for (const [p, P] of Object.entries(panels)) { if (P.root) continue; const d = Math.hypot(P.bb.c[0] - lx, P.bb.c[2] - lz); if (d < bd) { bd = d; near = P; } }
    if (near && j > 1200) dentPanel(near, lx, lz, j);
    if (ev.some(e => e.kind === 'explode')) explode(carVel);
    return ev;
  };
  function explode(carVel) {
    showSplit(true);
    for (const [p, P] of Object.entries(panels)) if (!P.root) { D.panels[p].state = 'off'; P.state = 'off'; detach(p, P, carVel, 9 + Math.random() * 5); }
    char(); fire.e.enabled = true;
    const c = rig.root.getPosition(); boom.e.setPosition(c.x, c.y + 1, c.z); boom.e.enabled = true; boom.t = 0;
  }
  /* every frame: loose panels rattle, debris flies and settles, smoke / fire / explosion, and what to tell the HUD */
  rig.updateDamage = (dt, { speed = 0, groundAt, solid, onSmoke } = {}) => {
    t += dt;
    for (const e of tickDamage(D, dt)) if (e.kind === 'explode') explode([0, 0, 0]);
    // v110.47 doors swing open (getting in or out) on their front hinges and shut again
    for (const k of ['L', 'R']) { const d = doors[k]; if (d.close && t >= d.close) { d.target = 0; d.close = 0; }
      const was = d.a; d.a += Math.max(-dt * 3.2, Math.min(dt * 3.2, d.target - d.a));
      if (was > 0 && d.a <= 0 && d.target === 0) { onDoorShut?.(k); if (!doors.L.a && !doors.R.a) doorsShut(); } }
    for (const [p, P] of Object.entries(panels)) {
      if (P.root) continue;
      const dk = p === 'doorL' ? 'L' : p === 'doorR' ? 'R' : null, open = dk ? doors[dk].a : 0, swing = open ? Math.sign(P.hinge.loose) * 1.1 * (1 - (1 - open) ** 2) : 0;
      const loose = P.state === 'loose', a = swing + (loose ? P.hinge.loose + Math.sin(t * (14 + speed * .8)) * Math.min(.05, speed * .003) : 0);
      if (P.hinge.axis === 'x') P.pivot.setLocalEulerAngles(a * 57.3, 0, 0); else if (P.hinge.axis === 'y') P.pivot.setLocalEulerAngles(0, a * 57.3, 0); else P.pivot.setLocalEulerAngles(0, 0, a * 57.3);
    }
    for (const P of Object.values(panels)) if (P.debris && P.root?.enabled && !P.debris.settled) {
      stepDebris(P.debris, dt, { groundAt, solid }); const d = P.debris;
      P.root.setPosition(d.p[0], d.p[1], d.p[2]); const q = new pc.Quat().setFromEulerAngles(d.r[0] * 57.3, d.r[1] * 57.3, d.r[2] * 57.3); P.root.setRotation(new pc.Quat().mul2(P.baseRot, q));
    }
    if (D.burning) { fire.e.enabled = true; fire.e.setLocalScale(1 + Math.sin(t * 23) * .12, .8 + Math.random() * .5, 1 + Math.cos(t * 19) * .12); }
    if (boom.t >= 0) { boom.t += dt; const s = 1 + boom.t * 14; boom.e.setLocalScale(s, s * .8, s); fireMaterial().opacity = Math.max(0, .9 - boom.t * 1.1); fireMaterial().update(); if (boom.t > .8) { boom.e.enabled = false; boom.t = -1; fireMaterial().opacity = .75; fireMaterial().update(); } }
    if (onSmoke && (D.smoke > 0 || D.burning || D.destroyed)) onSmoke(fire.ez, D.burning || D.destroyed ? 1 : D.smoke);
    return D;
  };
  const baseRepair = rig.repair;
  rig.repair = () => {
    baseRepair?.();
    for (const [p, P] of Object.entries(panels)) {
      for (const [mesh, pos] of P.origin) { mesh.setPositions(pos); mesh.update(); } P.origin.clear();
      if (P.root) { rig.body.addChild(P.pivot); P.pivot.setLocalPosition(...P.hinge.at); P.pivot.setLocalEulerAngles(0, 0, 0); P.root.destroy(); P.root = null; P.debris = null; const k = debrisPool.findIndex(d => d.P === P); if (k >= 0) debrisPool.splice(k, 1); }
      if (P.thick) P.thick.enabled = false; P.state = 'ok'; P.pivot.setLocalEulerAngles(0, 0, 0);
    }
    for (const e of Object.values(under)) e.enabled = false;
    if (originalMats) { for (const [mi, m] of originalMats) mi.material = m; originalMats = null; }
    fire.e.enabled = false; boom.e.enabled = false; boom.t = -1;
    for (const d of Object.values(doors)) { d.a = 0; d.target = 0; d.close = 0; }
    D = makeDamage(id, centroids);
    showSplit(false);
  };
  rig.panelEntities = panels;
  /* v110.47 the cockpit view: the cabin swaps the exterior for the window-cut shell, which is already the whole car;
   * the panels (merged or split) were drawn over it as well, and their door trim and glass covered the side windows
   * (blacked out from the driver's seat). In the cockpit the attached panels are hidden; torn-off ones stay debris. */
  rig.setCockpitGlass = on => { inCockpit = !!on; showSplit(split); };
  return rig;
}
