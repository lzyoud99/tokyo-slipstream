/* Claude (v110.115): the Grove expansion on screen (grove-expansion.mjs is the source; this only draws it).
 * Built round the car as it drives, dropped behind it, rebuilt identically on return. Modelled on open-world-render.mjs.
 *  - Ground: TILE m tiles of the generated land, only outside the Grove's painted ground (the painted picture already
 *    covers its own rectangle); cut exactly at that rectangle's edges so the two meet without a gap.
 *  - Roads: one mesh per road: asphalt, raised kerb, verge (grass, or paved on shop streets) and sidewalk at the
 *    generator's RELIEF height, lane paint by class. Every kerb, verge, sidewalk and paint sample is drawn only where the
 *    generator's own queries say so (this road is the nearest, no junction or disc there), so the picture and the tyres
 *    always agree, also where chunks meet.
 *  - Asphalt discs at lattice junctions, crossings, T junctions and cul-de-sacs.
 *  - Per tile: buildings (grove-buildings.mjs addBuilding: villa, shop, deco), street lamps (roadLamp), palms and shade
 *    trees (instanced, near and far versions).
 * Nothing here collides: the physics asks the generator (obstacle), which never depends on what has been drawn.
 * Floating origin: entities sit at world - origin; setOrigin() moves them all. */
import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material, palm, palmFar, shadeTree, shadeTreeFar } from './playcanvas-world.mjs';
import { addBuilding } from './grove-buildings.mjs';
import { roadLamp } from './grove-roadside.mjs';

const TILE = 200, LOAD = 760, DROP = 980, WIDE = 2600, GN = 20, TREES_NEAR = 300, TREES_FAR = 760;
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const lerp = (a, b, t) => a + (b - a) * t;
const C = { kerb: hex('#c9c5bb'), walk: hex('#bdb8ac'), grass: hex('#5d8a49'), paved: hex('#aaa59a'), white: hex('#f2f2ee'), yellow: hex('#e7c24a') };

/* X: makeGroveExpansion(); mats: the Grove world's materials { lit, glow, bldg, rail, road, water };
 * painted: the Grove's painted ground rectangle { x0, z0, x1, z1 }; runway: polygon kept clear of ground tiles */
export function buildExpansionRender(app, X, { mats, painted, runway = null, tri }) {
  const device = app.graphicsDevice, root = new pc.Entity('Grove expansion'); app.root.addChild(root);
  const groundMat = material(.05), paintMat = material(.25);
  const roadMat = mats.road;
  let ox = 0, oz = 0;
  const tiles = new Map(), roads = new Map(), discs = new Map();
  const place = (e, wx, wz) => { e._wx = wx; e._wz = wz; e.setLocalPosition(wx - ox, 0, wz - oz); };
  const inPainted = (x, z) => x >= painted.x0 && x <= painted.x1 && z >= painted.z0 && z <= painted.z1;
  const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  // a water sheet that follows the car when the Grove (and its bay) is hidden far out
  const sea = (() => { const g = new Geometry(), R = 3000; g.polygon([[-R, -.32, -R], [-R, -.32, R], [R, -.32, R], [R, -.32, -R]], '#4d4d4d'); const e = attach(app, 'Expansion water', [[g.mesh(device), mats.water]], root); e.enabled = false; return e; })();

  /* ------------------------------------------------------------------------------------- ground */
  function groundMesh(x0, z0, gn = GN) {
    // sample lines: the tile's grid plus the painted rectangle's edges inside it
    const line = (a, e0, e1) => { const v = []; for (let k = 0; k <= gn; k++) v.push(a + TILE * k / gn); for (const e of [e0, e1]) if (e > a && e < a + TILE) v.push(e); return [...new Set(v)].sort((p, q) => p - q); };
    const xs = line(x0, painted.x0, painted.x1), zs = line(z0, painted.z0, painted.z1), NX = xs.length;
    const pos = [], nor = [], col = [], idx = [];
    for (const z of zs) for (const x of xs) {
      const y = X.groundAt(x, z), e = .5, nx = X.groundAt(x - e, z) - X.groundAt(x + e, z), nz = X.groundAt(x, z - e) - X.groundAt(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      pos.push(x - x0, y - .02, z - z0); nor.push(nx / l, 2 * e / l, nz / l);
      const v = .9 + .2 * ((Math.sin(x * .21 + z * .07) + Math.sin(x * .05 - z * .19)) * .25 + .5); col.push(C.grass[0] * v, C.grass[1] * v, C.grass[2] * v, 1);
    }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
      if (inPainted(cx, cz) || X.waterAt(cx, cz) || (runway && inPoly(runway, cx, cz))) continue;
      const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1; idx.push(a, c, b, b, c, d);
    }
    if (!idx.length) return null;
    const m = new pc.Mesh(device); m.setPositions(pos); m.setNormals(nor); m.setColors(col); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES); return m;
  }

  /* ------------------------------------------------------------------------------------- trees */
  const treeVariants = (() => {
    const v = [];
    for (let k = 0; k < 3; k++) { const g = new Geometry(), f = new Geometry(); palm(g, 0, 0, 8 + k * 2.5, 37 + k * 211); palmFar(f, 37 + k * 211); v.push({ kind: 'palm', near: g.mesh(device), far: f.mesh(device) }); }
    for (let k = 0; k < 2; k++) { const g = new Geometry(), f = new Geometry(); shadeTree(g, 0, 0, 11 + k * 7); shadeTreeFar(f, 11 + k * 7); v.push({ kind: 'tree', near: g.mesh(device), far: f.mesh(device) }); }
    for (const t of v) { t.near.incRefCount(); t.far.incRefCount(); }   // shared by every tile: never freed with one
    return v;
  })();
  const treeMat = material(.06); treeMat.cull = pc.CULLFACE_NONE; treeMat.update();
  const m4 = new pc.Mat4(), q = new pc.Quat(), pv = new pc.Vec3(), sv = new pc.Vec3();
  function treeEntities(t, list) {
    const groups = new Map(), out = [];
    for (const tr of list) { const opts = treeVariants.map((v, i) => i).filter(i => treeVariants[i].kind === tr.kind), vi = opts[tr.seed % opts.length]; if (!groups.has(vi)) groups.set(vi, []); groups.get(vi).push(tr); }
    for (const [vi, items] of groups) {
      const data = new Float32Array(items.length * 16);
      items.forEach((tr, i) => { q.setFromEulerAngles(0, tr.seed % 360, 0); pv.set(tr.x - t.x0, tr.y - .1, tr.z - t.z0); sv.set(tr.s, tr.s, tr.s); m4.setTRS(pv, q, sv); data.set(m4.data, i * 16); });
      const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), items.length, { data });
      for (const [which, shadows] of [['near', true], ['far', false]]) {
        const mi = new pc.MeshInstance(treeVariants[vi][which], treeMat); mi.setInstancing(vb); mi.cull = false;
        const e = new pc.Entity('Expansion trees'); e.addComponent('render', { meshInstances: [mi], castShadows: shadows, receiveShadows: true }); e._lod = which; t.entity.addChild(e); out.push(e);
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------------------------- tiles */
  function buildTile(ti, tj) {
    const x0 = ti * TILE, z0 = tj * TILE, key = ti + ',' + tj, t = { ti, tj, x0, z0, entity: new pc.Entity('Expansion tile ' + key) };
    root.addChild(t.entity); place(t.entity, x0, z0); tiles.set(key, t);
    const gm = groundMesh(x0, z0); if (gm) { const e = attach(app, 'Expansion ground', [[gm, groundMat]], t.entity); e.render.receiveShadows = true; e.render.castShadows = false; }
    // the scenery whose anchor is in this tile (each quad's lots, trees and lamps belong to exactly one tile)
    const A = X.cachedIn(x0 - 1, z0 - 1, x0 + TILE + 1, z0 + TILE + 1), mine = p => p.x >= x0 && p.x < x0 + TILE && p.z >= z0 && p.z < z0 + TILE;
    const wall = new Geometry(), trim = new Geometry(), rail = new Geometry(), lamps = new Geometry(), glow = new Geometry(); wall.uvs = [];
    const trees = [];
    for (const Q of A.quads) {
      for (const l of Q.lots) if (mine(l)) {
        const n0 = wall.positions.length, m0 = trim.positions.length, r0 = rail.positions.length;
        const ring = X.obbCorners(l).map(([x, z]) => [x - x0, z - z0]), fx = Math.sin(l.heading + Math.PI), fz = Math.cos(l.heading + Math.PI);
        // the side facing the street (the lot's -heading side) gets the shop windows / front door
        addBuilding({ wall, trim, rail, tri }, ring, { h: l.h, kind: l.kind, seed: l.seed, faces: (x, z, nx, nz) => nx * fx + nz * fz > .7 });
        for (const [g, s] of [[wall, n0], [trim, m0], [rail, r0]]) for (let i = s + 1; i < g.positions.length; i += 3) g.positions[i] += l.y;
      }
      for (const tr of Q.trees) if (mine(tr)) trees.push(tr);
      for (const lp of Q.lamps) if (mine(lp)) roadLamp(lamps, glow, lp.x - x0, lp.z - z0, { y0: lp.y, H: lp.y + 8, reach: 2, dx: Math.sin(lp.heading), dz: Math.cos(lp.heading), radius: .09 });
    }
    const parts = [];
    if (wall.positions.length) parts.push([wall.mesh(device, wall.uvs), mats.bldg]);
    if (trim.positions.length) parts.push([trim.mesh(device), mats.lit]);
    if (lamps.positions.length) parts.push([lamps.mesh(device), mats.lit]);
    if (glow.positions.length) parts.push([glow.mesh(device), mats.glow]);
    if (parts.length) { const e = attach(app, 'Expansion buildings', parts, t.entity); e.render.castShadows = true; e.render.receiveShadows = true; }
    if (rail.positions.length) attach(app, 'Expansion glass', [[rail.mesh(device), mats.rail]], t.entity);
    t.treesE = treeEntities(t, trees); t.treeCount = trees.length; t.lots = A.quads.reduce((s, Q) => s + Q.lots.filter(mine).length, 0);
    return t;
  }

  /* ------------------------------------------------------------------------------------- roads */
  // a ribbon between lateral offsets a..b (right of travel positive) at height y + lift; keep(k, x, z) per sample
  function ribbon(g, r, bx, bz, a, b, color, lift, keep, uv = false) {
    let started = false;
    for (let k = 0; k < r.pts.length; k++) {
      const p = r.pts[k], qn = r.pts[Math.min(r.pts.length - 1, k + 1)], qp = r.pts[Math.max(0, k - 1)], h = Math.atan2(qn[0] - qp[0], qn[1] - qp[1]), rx = -Math.cos(h), rz = Math.sin(h);
      const m = (a + b) / 2;
      if (!keep(k, p[0] + rx * m, p[1] + rz * m)) { started = false; continue; }
      const o = g.pos.length / 3, y = r.y[k] + lift;
      g.pos.push(p[0] + rx * a - bx, y, p[1] + rz * a - bz, p[0] + rx * b - bx, y, p[1] + rz * b - bz);
      g.nor.push(0, 1, 0, 0, 1, 0); g.col.push(...color, 1, ...color, 1);
      if (uv) g.uv.push(a * .25, r.S[k] * .25, b * .25, r.S[k] * .25);
      if (started) g.idx.push(o - 2, o - 1, o, o - 1, o + 1, o);
      started = true;
    }
  }
  // a vertical face along offset a, from lift0 to lift1 (the kerb's face)
  function face(g, r, bx, bz, a, lift0, lift1, color, keep) {
    let started = false;
    for (let k = 0; k < r.pts.length; k++) {
      const p = r.pts[k], qn = r.pts[Math.min(r.pts.length - 1, k + 1)], qp = r.pts[Math.max(0, k - 1)], h = Math.atan2(qn[0] - qp[0], qn[1] - qp[1]), rx = -Math.cos(h), rz = Math.sin(h);
      if (!keep(k, p[0] + rx * (a + Math.sign(a) * .1), p[1] + rz * (a + Math.sign(a) * .1))) { started = false; continue; }
      const o = g.pos.length / 3, x = p[0] + rx * a - bx, z = p[1] + rz * a - bz, s = -Math.sign(a);
      g.pos.push(x, r.y[k] + lift0, z, x, r.y[k] + lift1, z); g.nor.push(rx * s, 0, rz * s, rx * s, 0, rz * s); g.col.push(...color, 1, ...color, 1);
      if (started) { if (a > 0) g.idx.push(o - 2, o, o - 1, o - 1, o, o + 1); else g.idx.push(o - 2, o - 1, o, o - 1, o + 1, o); }
      started = true;
    }
  }
  const mk = (g, uv) => { if (!g.idx.length) return null; const m = new pc.Mesh(device); m.setPositions(g.pos); m.setNormals(g.nor); m.setColors(g.col); if (uv) m.setUvs(0, g.uv); m.setIndices(g.idx); m.update(pc.PRIMITIVE_TRIANGLES); return m; };
  function buildRoad(r) {
    const bx = r.pts[0][0], bz = r.pts[0][1], E = X.EXP, RL = E.RELIEF, shops = X.CLS[r.cls]?.shops > .5;
    const asph = { pos: [], nor: [], col: [], uv: [], idx: [] }, side = { pos: [], nor: [], col: [], idx: [] }, paint = { pos: [], nor: [], col: [], idx: [] };
    const owned = (k, x, z) => X.owns(x, z);
    // the side strips exist where this road is the nearest and no junction or disc is there (exactly the relief query)
    const mineSide = (k, x, z) => { if (!X.owns(x, z) || X.discAt(x, z) || X.junctionAt(x, z)) return false; const n = X.nearest(x, z, 12); return !!n && n.r.key === r.key; };
    const clearPaint = (k, x, z) => X.owns(x, z) && !X.discAt(x, z) && !X.junctionAt(x, z);
    ribbon(asph, r, bx, bz, -r.hw, r.hw, [1, 1, 1], .04, owned, true);
    for (const sd of [-1, 1]) {
      const o = v => sd * v, A = r.hw, B = A + E.CURB, Cc = B + E.VERGE, D = Cc + E.WALK;
      face(side, r, bx, bz, o(A), .04, RL, C.kerb, mineSide);
      ribbon(side, r, bx, bz, o(Math.min(A, B)), o(B), C.kerb, RL, mineSide);
      ribbon(side, r, bx, bz, o(B), o(Cc), shops ? C.paved : C.grass, RL, mineSide);
      ribbon(side, r, bx, bz, o(Cc), o(D), C.walk, RL, mineSide);
      face(side, r, bx, bz, o(D), RL, -.1, C.walk, mineSide);
    }
    // lane paint (dashes by distance along the road)
    const dash = (on, off) => (k, x, z) => clearPaint(k, x, z) && (r.S[k] % (on + off)) < on;
    if (r.cls === 'arterial') { for (const sd of [-1, 1]) { ribbon(paint, r, bx, bz, sd * .1, sd * .25, C.yellow, .055, clearPaint); ribbon(paint, r, bx, bz, sd * 3.5, sd * 3.65, C.white, .055, dash(3, 9)); ribbon(paint, r, bx, bz, sd * (r.hw - .35), sd * (r.hw - .2), C.white, .055, clearPaint); } }
    else if (r.cls === 'avenue') { ribbon(paint, r, bx, bz, -.08, .08, C.yellow, .055, dash(3, 6)); for (const sd of [-1, 1]) ribbon(paint, r, bx, bz, sd * 3.1, sd * 3.22, C.white, .055, clearPaint); }
    else if (r.cls === 'collector' || r.cls === 'street') ribbon(paint, r, bx, bz, -.07, .07, C.yellow, .055, dash(3, 6));
    const parts = [[mk(asph, true), roadMat], [mk(side), groundMat], [mk(paint), paintMat]].filter(p => p[0]);
    if (!parts.length) return null;
    const e = attach(app, 'Expansion road ' + r.key, parts, root); e.render.castShadows = false; e.render.receiveShadows = true; place(e, bx, bz);
    return e;
  }
  function buildDisc(c, rad) {
    const g = new Geometry(); g.uvs = []; const n = 28, y = c.y + .035;
    const ring = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * rad, y, Math.sin(a) * rad]; });
    g.polygon([...ring].reverse(), '#ffffff', null, null, ring.slice().reverse().map(p => [p[0] * .25, p[2] * .25]));
    const e = attach(app, 'Expansion junction', [[g.mesh(device, g.uvs), roadMat]], root); e.render.castShadows = false; e.render.receiveShadows = true; place(e, c.x, c.z);
    return e;
  }

  /* ------------------------------------------------------------------------------------- streaming */
  const coarse = new Map();
  function buildCoarse(i, j) { const x0 = i * TILE, z0 = j * TILE, gm = groundMesh(x0, z0, 4), e = gm ? attach(app, 'Expansion ground far', [[gm, groundMat]], root) : new pc.Entity('Expansion ground far (none)'); if (!gm) root.addChild(e); place(e, x0, z0); coarse.set(i + ',' + j, e); }
  let queue = [], lastPlan = -1e9, built = { tiles: 0, roads: 0, discs: 0, coarse: 0 }, wide = false;
  let plans = 0;
  function plan(px, pz) {
    if (++plans % 25 === 0) X.forget(px, pz, 3200);   // the generator's caches level off on a long drive (regenerated identically)
    const need = [], r = Math.ceil(LOAD / TILE), ci = Math.floor(px / TILE), cj = Math.floor(pz / TILE), d2 = (x, z) => Math.hypot(x - px, z - pz);
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      const cx = (i + .5) * TILE, cz = (j + .5) * TILE, d = d2(cx, cz); if (d > LOAD + TILE * .7) continue;
      // only tiles with something of the expansion in them (generated land, or a gate road)
      if (!tiles.has(i + ',' + j) && [[0, 0], [.5, .5], [1, 0], [0, 1], [1, 1], [.25, .75], [.75, .25]].some(([u, v]) => X.owns(i * TILE + u * TILE, j * TILE + v * TILE))) need.push({ d, i, j });
    }
    // quads not made yet are jobs of their own (about 50 ms each): nothing is generated all at once
    const C = X.EXP.CELL, readyBox = (x0, z0, x1, z1) => { for (let i = Math.floor(x0 / C) - 1; i <= Math.floor(x1 / C) + 1; i++) for (let j = Math.floor(z0 / C) - 1; j <= Math.floor(z1 / C) + 1; j++) if (!X.quadReady(i, j)) return false; return true; },
      ready = (x, z, pad = 0) => readyBox(x - pad, z - pad, x + pad, z + pad),
      readyRoad = rd => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of rd.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } const p = rd.hw + 16; return readyBox(x0 - p, z0 - p, x1 + p, z1 + p); };
    for (let i = Math.floor((px - LOAD) / C) - 2; i <= Math.floor((px + LOAD) / C) + 2; i++) for (let j = Math.floor((pz - LOAD) / C) - 2; j <= Math.floor((pz + LOAD) / C) + 2; j++)   // what the tiles and roads out to LOAD wait for: their cells and one more
      if (!X.quadReady(i, j) && d2((i + .5) * C, (j + .5) * C) < LOAD + 2.3 * C) need.push({ d: d2((i + .5) * C, (j + .5) * C) - 400, gen: [i, j] });
    for (let k = need.length - 1; k >= 0; k--) if (need[k].i !== undefined && !ready(need[k].i * TILE + TILE / 2, need[k].j * TILE + TILE / 2, TILE / 2 + 2)) need.splice(k, 1);   // a tile waits for its quads
    const A = X.cachedIn(px - LOAD, pz - LOAD, px + LOAD, pz + LOAD);
    for (const rd of [...A.roads, ...A.gates.map(g => g.road), ...A.quads.flatMap(Q => Q.roads)]) if (!roads.has(rd.key) && readyRoad(rd)) need.push({ d: d2(...rd.pts[Math.floor(rd.pts.length / 2)]) - 150, road: rd });
    const dk = [...A.junctions.map(j => ({ c: j, k: j.key, r: j.hw + 2 })), ...A.quads.flatMap(Q => [...Q.cross, ...Q.tees, ...Q.culs].map(c => ({ c, k: 'd:' + c.x.toFixed(1) + ',' + c.z.toFixed(1), r: c.disc })))];
    for (const { c, k, r: rad } of dk) if (!discs.has(k) && rad && ready(c.x, c.z, rad + 4)) need.push({ d: d2(c.x, c.z) - 150, disc: c, k, rad });
    for (const [k, t] of tiles) if (d2(t.x0 + TILE / 2, t.z0 + TILE / 2) > DROP) { t.entity.destroy(); tiles.delete(k); }
    for (const [k, e] of roads) if (d2(e._mx, e._mz) > DROP + 300) { e.destroy?.(); roads.delete(k); }
    for (const [k, e] of discs) if (d2(e._wx, e._wz) > DROP + 200) { e.destroy(); discs.delete(k); }
    for (const t of tiles.values()) { const d = d2(t.x0 + TILE / 2, t.z0 + TILE / 2); for (const e of t.treesE) e.enabled = d < TREES_FAR && e._lod === (d < TREES_NEAR ? 'near' : 'far'); }
    // flying: coarse ground out to WIDE (under the near tiles' detail; dropped when landed or far)
    if (wide) { const r2 = Math.ceil(WIDE / TILE), ci2 = Math.floor(px / TILE), cj2 = Math.floor(pz / TILE);
      for (let i = ci2 - r2; i <= ci2 + r2; i += 1) for (let j = cj2 - r2; j <= cj2 + r2; j += 1) { const d = d2((i + .5) * TILE, (j + .5) * TILE); if (d > LOAD - TILE && d < WIDE && !coarse.has(i + ',' + j) && !tiles.has(i + ',' + j) && !inPainted((i + .5) * TILE, (j + .5) * TILE)) need.push({ d: d + 2000, coarse: [i, j] }); } }
    for (const [k, e] of coarse) { const d = d2(e._wx + TILE / 2, e._wz + TILE / 2); if (!wide || d > WIDE + 400 || tiles.has(k)) { e.destroy(); coarse.delete(k); } }
    need.sort((a, b) => a.d - b.d); queue = need;
  }
  function work(budgetMs) {
    const t0 = performance.now(); let n = 0;
    while (queue.length && (performance.now() - t0 < budgetMs || n === 0)) {
      const job = queue.shift(); n++;
      if (job.gen) X.quad(...job.gen);
      else if (job.coarse) { if (!coarse.has(job.coarse.join(','))) { buildCoarse(...job.coarse); built.coarse++; } }
      else if (job.road) { if (!roads.has(job.road.key)) { const e = buildRoad(job.road), m = job.road.pts[Math.floor(job.road.pts.length / 2)]; roads.set(job.road.key, Object.assign(e || { empty: true }, { _mx: m[0], _mz: m[1] })); built.roads++; } }
      else if (job.disc) { if (!discs.has(job.k)) { discs.set(job.k, buildDisc(job.disc, job.rad)); built.discs++; } }
      else if (!tiles.has(job.i + ',' + job.j)) { buildTile(job.i, job.j); built.tiles++; }
    }
    return n;
  }
  const all = () => [...coarse.values(), ...[...tiles.values()].map(t => t.entity), ...[...roads.values()].filter(e => !e.empty), ...discs.values()];

  return {
    root,
    get origin() { return [ox, oz]; },
    // move the origin to (x, z) world: every entity keeps its world place
    setOrigin(x, z) { ox = x; oz = z; for (const e of all()) e.setLocalPosition(e._wx - ox, 0, e._wz - oz); },
    // the sea sheet, when the Grove's bay is hidden (far out); it follows the car
    sea(on, x = 0, z = 0) { sea.enabled = on; if (on) sea.setLocalPosition(Math.round(x / 50) * 50, 0, Math.round(z / 50) * 50); },
    // build everything near the car at once (on arrival, after a jump)
    prime(wx, wz, ms = 3000) { plan(wx, wz); const t0 = performance.now(); while (queue.length && performance.now() - t0 < ms) work(50); lastPlan = performance.now(); },
    // each frame: wx, wz world position of the car; budget in ms
    update(wx, wz, budgetMs = 4, flying = false) {
      if (flying !== wide) { wide = flying; lastPlan = -1e9; }
      const now = performance.now(); if (now - lastPlan > 450) { lastPlan = now; plan(wx, wz); }
      return work(budgetMs);
    },
    // the minimap: generated roads round (wx, wz); toMap(x, z) -> canvas [u, v]; k: canvas px per metre
    drawMap(g, toMap, wx, wz, span, k) {
      const A = X.cachedIn(wx - span, wz - span, wx + span, wz + span);
      g.lineCap = 'round'; g.lineJoin = 'round';
      const draw = (rs, col, wid) => { g.strokeStyle = col; for (const r of rs) { g.lineWidth = Math.max(1, r.hw * 2 * k * wid); g.beginPath(); r.pts.forEach((p, i) => { if (i % 3 && i !== r.pts.length - 1) return; const [u, v] = toMap(p[0], p[1]); if (i) g.lineTo(u, v); else g.moveTo(u, v); }); g.stroke(); } };
      draw(A.quads.flatMap(Q => Q.roads), '#c4c5c4', 1);
      draw([...A.roads, ...A.gates.map(q => q.road)].filter(r => r.cls !== 'arterial'), '#d8d8d0', 1.1);
      draw([...A.roads, ...A.gates.map(q => q.road)].filter(r => r.cls === 'arterial'), '#f2e2b0', 1.1);
    },
    stats: () => ({ tiles: tiles.size, coarse: coarse.size, roads: [...roads.values()].filter(e => !e.empty).length, discs: discs.size, pending: queue.length, built: { ...built }, origin: [ox, oz] })
  };
}
