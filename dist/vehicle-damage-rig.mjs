import { underStructure, measureHull, fitInside } from './vehicle-internals.mjs';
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

export function installPanels(app, rig, { id, panelGroups, shell, F, layout, meshesOf, wheels }) {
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
  let hull = null;   // measured once, the first time something is uncovered
  const structure = region => under[region] ??= (() => { const g = underStructure(region, F, id, layout);
    hull ??= measureHull([...(shell ? shell.values() : []), ...panelGroups.flatMap(([, m]) => [...m.values()])], F); fitInside(g, hull, { ends: region !== 'bumperR' }); const e = attach(app, 'Under ' + region, [[g.mesh(app.graphicsDevice), material(.25)]], rig.body); e.enabled = false; return e; })();
  rig.showUnder = region => { structure(region).enabled = true; showSplit(true); return under[region]; };   // inspection pages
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
