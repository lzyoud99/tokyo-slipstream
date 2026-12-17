/* Claude (v110.113): Open Roads on screen. Built around the car as it drives, dropped behind it, regenerated
 * identically if it comes back (open-world.mjs is the source).
 *  - Terrain tiles (TILE m square): a coarse grid far away, a fine one within NEAR m (with skirts so the two never
 *    leave a crack); vertex colours from the land (green to golden grass, darker woodland floor, rock on steep
 *    ground).
 *  - Roads: one mesh per road (gravel shoulders, asphalt, white edge lines, yellow centre lines: dashed on country
 *    roads, double solid on the four-lane arterials with dashed white lane lines); a flat asphalt disc at each
 *    junction; markings stop short of junctions.
 *  - Trees (instanced per tile: broadleaf and pines, near and far versions), farmhouses and barns, the garage.
 *  - Solid things (trunks, houses, the garage) are prop colliders in world coordinates, per tile.
 * Floating origin: the page drives in local coordinates (world - origin). When the car is more than REBASE m from
 * the origin the origin moves (update() returns the shift for the page to apply to the car and everything else), so
 * the numbers the GPU sees stay small however far you drive. */
import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material, shadeTree, shadeTreeFar } from './playcanvas-world.mjs';
import { asphaltMaterial } from './playcanvas-atmosphere.mjs';
import { makePropColliders } from './grove-colliders.mjs';

const TILE = 200, NEAR = 360, LOAD = 980, DROP = 1200, REBASE = 1600, FINE = 40, COARSE = 10, TREES = 700;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const GRASS = hex('#4c7a34'), GOLD = hex('#9a944c'), WOOD = hex('#355628'), ROCK = hex('#7b776c'), SNOWY = hex('#9da39a');

export function buildOpenRender(app, W, { textCanvas } = {}) {
  const device = app.graphicsDevice, root = new pc.Entity('Open Roads'); app.root.addChild(root); root.enabled = false;
  const terrainMat = material(.03), paintMat = material(.25), treeMat = material(.06), houseMat = material(.12);
  treeMat.cull = pc.CULLFACE_NONE; treeMat.update(); houseMat.cull = pc.CULLFACE_NONE; houseMat.update();
  const roadMat = asphaltMaterial(device); roadMat.diffuseVertexColor = true; roadMat.update();
  let ox = 0, oz = 0;                                     // the origin (world coordinates of local 0, 0)
  const tiles = new Map(), roads = new Map(), junctions = new Map();
  const place = (e, wx, wz) => { e._wx = wx; e._wz = wz; e.setLocalPosition(wx - ox, 0, wz - oz); };

  /* ----------------------------------------------------------------------------------------- terrain */
  function terrainMesh(x0, z0, n) {
    const { H, D } = W.heightGrid(x0, z0, TILE, n), step = TILE / n, N1 = n + 1;
    const pos = [], nor = [], col = [], idx = [];
    const at = (i, j) => H[clamp(j, 0, n) * N1 + clamp(i, 0, n)];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = x0 + i * step, z = z0 + j * step, d = D[j * N1 + i];
      // under the asphalt the ground stays a little below the road (the road mesh lies on top)
      const h = H[j * N1 + i] - (d < .6 ? .18 : d < 2 ? .06 : 0);
      pos.push(i * step, h, j * step);
      const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), ny = 2 * step, l = Math.hypot(nx, ny, nz);
      nor.push(nx / l, ny / l, nz / l);
      const slope = 1 - ny / l, f = W.forest(x, z), dry = W.dryness(x, z);
      let c = mix(GRASS, GOLD, clamp((dry - .42) * 3, 0, 1));
      c = mix(c, WOOD, clamp((f - .52) * 9, 0, 1));
      c = mix(c, ROCK, clamp((slope - .12) * 6, 0, 1));
      if (h > 70) c = mix(c, SNOWY, clamp((h - 70) / 30, 0, .6));
      const v = .92 + .16 * ((Math.sin(x * .37 + z * .11) + Math.sin(x * .09 - z * .31)) * .25 + .5);   // a little mottling
      col.push(c[0] * v, c[1] * v, c[2] * v, 1);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1; idx.push(a, c, b, b, c, d); }
    // skirts round the edge, 6 m down (hide the cracks between fine and coarse neighbours)
    const skirt = (list) => { for (let k = 0; k < list.length - 1; k++) { const p = list[k], q = list[k + 1], o = pos.length / 3;
      for (const v of [p, q]) { pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); col.push(col[v * 4], col[v * 4 + 1], col[v * 4 + 2], 1); }
      for (const v of [p, q]) { pos.push(pos[v * 3], pos[v * 3 + 1] - 6, pos[v * 3 + 2]); nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); col.push(col[v * 4], col[v * 4 + 1], col[v * 4 + 2], 1); }
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3, o, o + 1, o + 2, o + 1, o + 3, o + 2); } };
    const row = j => Array.from({ length: N1 }, (_, i) => j * N1 + i), colm = i => Array.from({ length: N1 }, (_, j) => j * N1 + i);
    skirt(row(0)); skirt(row(n)); skirt(colm(0)); skirt(colm(n));
    const mesh = new pc.Mesh(device); mesh.setPositions(pos); mesh.setNormals(nor); mesh.setColors(col); mesh.setIndices(idx); mesh.update(pc.PRIMITIVE_TRIANGLES);
    return { mesh, H, n };
  }
  // ground height inside a tile from its grid (bilinear), for placing trees
  const gridAt = (t, x, z) => { const n = t.grid.n, s = TILE / n, fx = clamp((x - t.x0) / s, 0, n - 1e-6), fz = clamp((z - t.z0) / s, 0, n - 1e-6), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, N1 = n + 1, H = t.grid.H;
    return lerp(lerp(H[j * N1 + i], H[j * N1 + i + 1], u), lerp(H[(j + 1) * N1 + i], H[(j + 1) * N1 + i + 1], u), v); };

  /* ----------------------------------------------------------------------------------------- trees */
  const treeVariants = (() => {
    const v = [];
    for (let k = 0; k < 2; k++) { const g = new Geometry(); shadeTree(g, 0, 0, 11 + k * 7); const f = new Geometry(); shadeTreeFar(f, 11 + k * 7); v.push({ kind: 'tree', near: g.mesh(device), far: f.mesh(device) }); }
    for (let k = 0; k < 2; k++) {
      const g = new Geometry(), f = new Geometry(), hgt = 11 + k * 4, green = k ? '#2c4a2a' : '#30522c';
      g.beam([0, -.3, 0], [0, hgt * .25, 0], .22, '#5a4330', 6);
      for (let t = 0; t < 4; t++) { const y0 = hgt * (.18 + t * .19), r = (1 - t * .22) * hgt * .26, y1 = y0 + hgt * .34; const ring = Array.from({ length: 8 }, (_, i) => [Math.cos(i / 8 * Math.PI * 2) * r, y0, Math.sin(i / 8 * Math.PI * 2) * r]);
        for (let i = 0; i < 8; i++) g.polygon([ring[i], [0, y1, 0], ring[(i + 1) % 8]], green); g.polygon([...ring], '#263f24'); }
      f.beam([0, -.3, 0], [0, hgt * .2, 0], .25, '#5a4330', 4);
      const ring = Array.from({ length: 5 }, (_, i) => [Math.cos(i / 5 * Math.PI * 2) * hgt * .27, hgt * .15, Math.sin(i / 5 * Math.PI * 2) * hgt * .27]);
      for (let i = 0; i < 5; i++) f.polygon([ring[i], [0, hgt, 0], ring[(i + 1) % 5]], green);
      v.push({ kind: 'pine', near: g.mesh(device), far: f.mesh(device) });
    }
    // shared by every tile's instances: hold a reference so dropping all the tiles at once never frees them
    for (const t of v) { t.near.incRefCount(); t.far.incRefCount(); }
    return v;
  })();
  const m4 = new pc.Mat4(), q = new pc.Quat(), pv = new pc.Vec3(), sv = new pc.Vec3();
  function treeEntities(t, list) {
    const groups = new Map();
    for (const tr of list) { const opts = treeVariants.map((v, i) => i).filter(i => treeVariants[i].kind === tr.kind), vi = opts[tr.seed % opts.length]; if (!groups.has(vi)) groups.set(vi, []); groups.get(vi).push(tr); }
    const out = [];
    for (const [vi, items] of groups) {
      const data = new Float32Array(items.length * 16);
      items.forEach((tr, i) => { q.setFromEulerAngles(0, tr.seed % 360, 0); pv.set(tr.x - t.x0, gridAt(t, tr.x, tr.z) - .15, tr.z - t.z0); sv.set(tr.s, tr.s, tr.s); m4.setTRS(pv, q, sv); data.set(m4.data, i * 16); });
      const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), items.length, { data });
      for (const [which, shadows] of [['near', true], ['far', false]]) {
        const mi = new pc.MeshInstance(treeVariants[vi][which], treeMat); mi.setInstancing(vb); mi.cull = false;
        const e = new pc.Entity('Open trees'); e.addComponent('render', { meshInstances: [mi], castShadows: shadows, receiveShadows: true }); e._lod = which; t.entity.addChild(e); out.push(e);
      }
    }
    return out;
  }

  /* ----------------------------------------------------------------------------------------- houses */
  function houseGeometry(g, h, bx, bz) {
    const x = h.x - bx, z = h.z - bz, hd = h.heading, c = Math.cos(hd), s = Math.sin(hd), P = (u, y, v) => [x + c * u + s * v, h.y + y, z - s * u + c * v];
    const wall = h.barn ? '#9c3a2c' : ['#e9e2d2', '#d8cdb4', '#cfd6d8', '#e6d7c3'][h.seed % 4], roof = h.barn ? '#5d5f62' : ['#6b3c2e', '#4b4f57', '#7a5a3b'][h.seed % 3];
    const w = h.w / 2, d = h.d / 2, H = h.barn ? 5.2 : 3.4, R = h.barn ? 3.6 : 2.6;
    g.box(x, h.y - .4, z, h.w, H + .4, h.d, wall, wall, hd);
    // gable roof along the width
    g.polygon([P(-w - .4, H, -d - .5), P(w + .4, H, -d - .5), P(w + .4, H + R, 0), P(-w - .4, H + R, 0)], roof);
    g.polygon([P(w + .4, H, d + .5), P(-w - .4, H, d + .5), P(-w - .4, H + R, 0), P(w + .4, H + R, 0)], roof);
    g.polygon([P(-w, H, -d), P(-w, H + R - .2, 0), P(-w, H, d)], wall); g.polygon([P(w, H, d), P(w, H + R - .2, 0), P(w, H, -d)], wall);
    // door and windows on the road side (+v)
    const front = (u0, u1, y0, y1, col) => g.polygon([P(u0, y0, d + .03), P(u1, y0, d + .03), P(u1, y1, d + .03), P(u0, y1, d + .03)], col);
    if (h.barn) front(-1.8, 1.8, 0, 3.8, '#5a2219');
    else { front(-.5, .5, 0, 2.1, '#4a3428'); for (const u of [-w + 1.4, w - 2.6]) front(u, u + 1.2, 1, 2.2, '#2b3440'); }
  }

  /* ----------------------------------------------------------------------------------------- tiles */
  function buildTile(ti, tj, fine) {
    const x0 = ti * TILE, z0 = tj * TILE, key = ti + ',' + tj;
    let t = tiles.get(key);
    if (!t) { t = { ti, tj, x0, z0, entity: new pc.Entity('Open tile ' + key), props: makePropColliders(), trees: [], fine: null, coarse: null }; root.addChild(t.entity); place(t.entity, x0, z0); tiles.set(key, t); }
    const grid = terrainMesh(x0, z0, fine ? FINE : COARSE);
    const e = attach(app, fine ? 'Open ground near' : 'Open ground far', [[grid.mesh, terrainMat]], t.entity); e.render.receiveShadows = true; e.render.castShadows = false;
    if (fine) { t.fineE?.destroy(); t.fineE = e; t.grid = grid; } else { t.coarseE?.destroy(); t.coarseE = e; if (!t.grid) t.grid = grid; }
    if (!t.scenery) {
      t.scenery = true;
      const list = W.treesIn(x0, z0, TILE);
      for (const tr of list) t.props.add(tr.x, tr.z, tr.kind === 'pine' ? .26 * tr.s : .32 * tr.s, 8, 'tree trunk');
      t.treeList = list;
      // farmhouses whose centre is in this tile
      const g = new Geometry(); let any = false;
      for (const r of W.edgesIn(x0 - 30, z0 - 30, x0 + TILE + 30, z0 + TILE + 30)) for (const h of r.houses) {
        if (h.x < x0 || h.x >= x0 + TILE || h.z < z0 || h.z >= z0 + TILE) continue;
        houseGeometry(g, h, x0, z0); any = true; t.props.addBox(h.x, h.z, h.heading, h.w, h.d, 9, 'farmhouse');
      }
      if (any) { const he = attach(app, 'Open houses', [[g.mesh(device), houseMat]], t.entity); he.render.castShadows = true; }
    }
    // trees are placed on the finest grid built so far
    if (fine || !t.treesE) { for (const e2 of t.treesE || []) e2.destroy(); t.treesE = treeEntities(t, t.treeList); }
    t.isFine = fine;
    showLod(t);
    return t;
  }
  function showLod(t) { if (t.fineE) t.fineE.enabled = t.isFine; if (t.coarseE) t.coarseE.enabled = !t.isFine || !t.fineE; for (const e of t.treesE || []) e.enabled = !!t.treesOn && e._lod === (t.near ? 'near' : 'far'); }

  /* ----------------------------------------------------------------------------------------- roads */
  function stripe(pos, nor, col, uv, idx, pts, y, offA, offB, color, lift, from = 0, to = Infinity, dash = 0, gap = 0, S = null) {
    // a ribbon between lateral offsets offA..offB (right of travel positive), from distance `from` to `to`
    let started = false;
    for (let k = 0; k < pts.length; k++) {
      const s = S[k]; if (s < from || s > to) { started = false; continue; }
      if (dash && (s - from) % (dash + gap) > dash) { started = false; continue; }
      const p = pts[k], qn = pts[Math.min(pts.length - 1, k + 1)], qp = pts[Math.max(0, k - 1)], h = Math.atan2(qn[0] - qp[0], qn[1] - qp[1]), rx = -Math.cos(h), rz = Math.sin(h);
      const o = pos.length / 3;
      pos.push(p[0] + rx * offA, y[k] + lift, p[1] + rz * offA, p[0] + rx * offB, y[k] + lift, p[1] + rz * offB);
      nor.push(0, 1, 0, 0, 1, 0); col.push(color[0], color[1], color[2], 1, color[0], color[1], color[2], 1);
      if (uv) uv.push(offA * .25, s * .25, offB * .25, s * .25);
      if (started) idx.push(o - 2, o - 1, o, o - 1, o + 1, o);
      started = true;
    }
  }
  function buildRoad(e) {
    const bx = e.a.x, bz = e.a.z, pts = e.pts.map(p => [p[0] - bx, p[1] - bz]), S = e.S, L = e.length;
    const road = { pos: [], nor: [], col: [], uv: [], idx: [] }, paint = { pos: [], nor: [], col: [], idx: [] }, gravel = { pos: [], nor: [], col: [], idx: [] };
    const trimA = (e.art ? 9 : 7) + 2, trimB = L - trimA;
    stripe(road.pos, road.nor, road.col, road.uv, road.idx, pts, e.y, -e.hw, e.hw, [1, 1, 1], .03, 0, Infinity, 0, 0, S);
    for (const sd of [-1, 1]) stripe(gravel.pos, gravel.nor, gravel.col, null, gravel.idx, pts, e.y, sd * e.hw, sd * (e.hw + 1.3), hex('#8f8673'), .02, 0, Infinity, 0, 0, S);
    const W1 = hex('#eeeee8'), Y1 = hex('#e8b830');
    for (const sd of [-1, 1]) stripe(paint.pos, paint.nor, paint.col, null, paint.idx, pts, e.y, sd * (e.hw - .35), sd * (e.hw - .2), W1, .045, trimA, trimB, 0, 0, S);
    if (e.art) {
      for (const sd of [-1, 1]) stripe(paint.pos, paint.nor, paint.col, null, paint.idx, pts, e.y, sd * .12, sd * .27, Y1, .045, trimA, trimB, 0, 0, S);
      for (const sd of [-1, 1]) stripe(paint.pos, paint.nor, paint.col, null, paint.idx, pts, e.y, sd * 3.55, sd * 3.7, W1, .045, trimA, trimB, 3, 9, S);
    } else stripe(paint.pos, paint.nor, paint.col, null, paint.idx, pts, e.y, -.08, .08, Y1, .045, trimA, trimB, 3, 6, S);
    const mk = (g, uv) => { const m = new pc.Mesh(device); m.setPositions(g.pos); m.setNormals(g.nor); m.setColors(g.col); if (uv) m.setUvs(0, g.uv); m.setIndices(g.idx); m.update(pc.PRIMITIVE_TRIANGLES); return m; };
    const ent = attach(app, 'Open road ' + e.key, [[mk(road, true), roadMat], [mk(gravel), terrainMat], [mk(paint), paintMat]], root);
    ent.render.castShadows = false; ent.render.receiveShadows = true; place(ent, bx, bz);
    return ent;
  }
  function buildJunction(j) {
    const r = j.hw + 1.6, g = new Geometry(); g.uvs = [];
    const ring = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.cos(a) * r, j.y + .04, Math.sin(a) * r]; });
    g.polygon([...ring].reverse(), '#ffffff', null, null, ring.slice().reverse().map(p => [p[0] * .25, p[2] * .25]));
    const ent = attach(app, 'Open junction', [[g.mesh(device), roadMat]], root); ent.render.castShadows = false; ent.render.receiveShadows = true; place(ent, j.x, j.z);
    return ent;
  }

  /* ----------------------------------------------------------------------------------------- the garage */
  const garage = (() => {
    const G = W.garage, g = new Geometry(), glow = new Geometry(), hd = G.heading, c = Math.cos(hd), s = Math.sin(hd);
    const P = (u, y, v) => [c * u + s * v, G.y + y, -s * u + c * v];   // relative to the building's centre; +v toward the road
    const w = G.w / 2, d = G.d / 2, H = 7, dw = 3.4;
    const Q = (a, b, cc, dd, col) => g.polygon([a, b, cc, dd], col);
    // walls (the front has the door opening), flat roof with a parapet
    Q(P(-w, 0, -d), P(-w, 0, d), P(-w, H, d), P(-w, H, -d), '#c9c6bd'); Q(P(w, 0, d), P(w, 0, -d), P(w, H, -d), P(w, H, d), '#c9c6bd');
    Q(P(w, 0, -d), P(-w, 0, -d), P(-w, H, -d), P(w, H, -d), '#bdb9b0');
    Q(P(-w, 0, d), P(-dw, 0, d), P(-dw, H, d), P(-w, H, d), '#d8d5cc'); Q(P(dw, 0, d), P(w, 0, d), P(w, H, d), P(dw, H, d), '#d8d5cc'); Q(P(-dw, 4.6, d), P(dw, 4.6, d), P(dw, H, d), P(-dw, H, d), '#d8d5cc');
    Q(P(-w, H, -d), P(w, H, -d), P(w, H, d), P(-w, H, d), '#8d8a84');
    g.box(0, G.y + H, 0, G.w + .4, .6, G.d + .4, '#a9a69e', '#a9a69e', hd);
    // the opening: dark inside, a ramp going down, lit strip
    Q(P(-dw, 0, d - 6), P(dw, 0, d - 6), P(dw, 4.6, d - 6), P(-dw, 4.6, d - 6), '#111417');
    Q(P(-dw, .02, d - 6), P(dw, .02, d - 6), P(dw, .02, d), P(-dw, .02, d), '#3a3e42');
    for (const u of [-dw, dw]) Q(P(u, 0, d - 6), P(u, 0, d), P(u, 4.6, d), P(u, 4.6, d - 6), '#9a978f');
    glow.polygon([P(-dw + .2, 4.4, d + .02), P(dw - .2, 4.4, d + .02), P(dw - .2, 4.55, d + .02), P(-dw + .2, 4.55, d + .02)], '#ffd374');
    const ent = attach(app, 'Open garage', [[g.mesh(device), houseMat], [glow.mesh(device), material(0, false)]], root); ent.render.castShadows = true;
    place(ent, G.x, G.z);
    if (textCanvas) {
      const t = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR });
      t.setSource(textCanvas(['GARAGE', 'Open Roads'], { bg: '#111418', border: '#ffd374', fg: '#ffd374' }));
      const sm = new pc.StandardMaterial(); sm.useLighting = false; sm.diffuse.set(0, 0, 0); sm.emissiveMap = t; sm.emissive.set(1, 1, 1); sm.update();
      const sg = new Geometry(), sw = 3.4, sh = .85; sg.polygon([P(-sw, 5.1, d + .05), P(sw, 5.1, d + .05), P(sw, 5.1 + sh * 2, d + .05), P(-sw, 5.1 + sh * 2, d + .05)], '#ffffff');
      attach(app, 'Open garage sign', [[sg.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0]), sm]], ent);
    }
    // the drive from the door to the road
    const dr = new Geometry(); dr.uvs = []; const [a, b] = G.drive, h = Math.atan2(b[0] - a[0], b[1] - a[1]), rx = -Math.cos(h) * 3.2, rz = Math.sin(h) * 3.2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const pts = [[a[0] - rx - G.x, a[1] - rz - G.z], [a[0] + rx - G.x, a[1] + rz - G.z], [b[0] + rx - G.x, b[1] + rz - G.z], [b[0] - rx - G.x, b[1] - rz - G.z]];
    dr.polygon(pts.map(p => [p[0], W.heightAt(p[0] + G.x, p[1] + G.z) + .035, p[1]]).reverse(), '#c8c6c0', null, null, [[0, len * .25], [1.6, len * .25], [1.6, 0], [0, 0]].reverse());
    const de = attach(app, 'Open garage drive', [[dr.mesh(device), roadMat]], root); place(de, G.x, G.z);
    // solid walls (left, right, back, and the front either side of the door)
    const props = makePropColliders(), wc = (u0, v0, u1, v1) => props.addSegment([G.x + c * u0 + s * v0, G.z - s * u0 + c * v0], [G.x + c * u1 + s * v1, G.z - s * u1 + c * v1], .2, 8, 'garage wall');
    wc(-w, -d, w, -d); wc(-w, -d, -w, d); wc(w, -d, w, d); wc(-w, d, -dw, d); wc(dw, d, w, d); wc(-dw, d, -dw, d - 6); wc(dw, d, dw, d - 6); wc(-dw, d - 6, dw, d - 6);
    return { ent, de, props };
  })();

  /* ----------------------------------------------------------------------------------------- streaming */
  let queue = [], lastPlan = -1e9;
  function plan(px, pz) {
    // which tiles and roads should exist, nearest first
    const need = [];
    const r = Math.ceil(LOAD / TILE), ci = Math.floor(px / TILE), cj = Math.floor(pz / TILE);
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      const cx = (i + .5) * TILE, cz = (j + .5) * TILE, d = Math.hypot(cx - px, cz - pz); if (d > LOAD + TILE * .7) continue;
      const t = tiles.get(i + ',' + j), fine = d < NEAR;
      if (t) { const nearNow = d < NEAR + 60, on = d < TREES; if (t.near !== nearNow || t.treesOn !== on) { t.near = nearNow; t.treesOn = on; showLod(t); } }
      if (!t) need.push({ d, i, j, fine: false });
      else if (fine && !t.fineE) need.push({ d: d - 1, i, j, fine: true });
    }
    for (const [k, t] of tiles) { const d = Math.hypot(t.x0 + TILE / 2 - px, t.z0 + TILE / 2 - pz); if (d > DROP) { t.entity.destroy(); tiles.delete(k); } else if (t.fineE && d > NEAR + 260) { t.fineE.destroy(); t.fineE = null; t.isFine = false; showLod(t); } }
    for (const e of W.edgesIn(px - LOAD, pz - LOAD, px + LOAD, pz + LOAD)) if (!roads.has(e.key)) need.push({ d: Math.hypot((e.a.x + e.b.x) / 2 - px, (e.a.z + e.b.z) / 2 - pz) - 300, road: e });
    for (const j of W.junctionsIn(px - LOAD, pz - LOAD, px + LOAD, pz + LOAD)) { const k = j.i + ',' + j.j; if (!junctions.has(k)) need.push({ d: Math.hypot(j.x - px, j.z - pz) - 300, junction: j, k }); }
    for (const [k, ent] of roads) { const e = ent._edge; if (Math.hypot((e.a.x + e.b.x) / 2 - px, (e.a.z + e.b.z) / 2 - pz) > DROP + 400) { ent.destroy(); roads.delete(k); } }
    for (const [k, ent] of junctions) if (Math.hypot(ent._wx - px, ent._wz - pz) > DROP + 200) { ent.destroy(); junctions.delete(k); }
    need.sort((a, b) => a.d - b.d); queue = need;
  }
  function work(budgetMs) {
    const t0 = performance.now(); let built = 0;
    while (queue.length && (performance.now() - t0 < budgetMs || built === 0)) {
      const job = queue.shift(); built++;
      if (job.road) { if (!roads.has(job.road.key)) { const ent = buildRoad(job.road); ent._edge = job.road; roads.set(job.road.key, ent); } }
      else if (job.junction) { if (!junctions.has(job.k)) junctions.set(job.k, buildJunction(job.junction)); }
      else { const t = tiles.get(job.i + ',' + job.j); if (!t || (job.fine && !t.fineE)) buildTile(job.i, job.j, job.fine); }
    }
    return built;
  }
  // tiles currently holding colliders near a point
  const tilesNear = (x, z) => { const out = []; for (let i = Math.floor((x - 8) / TILE); i <= Math.floor((x + 8) / TILE); i++) for (let j = Math.floor((z - 8) / TILE); j <= Math.floor((z + 8) / TILE); j++) { const t = tiles.get(i + ',' + j); if (t) out.push(t.props); } return out; };

  return {
    root,
    get origin() { return [ox, oz]; },
    setVisible(v) { root.enabled = v; },
    // local -> world
    toWorld: (x, z) => [x + ox, z + oz],
    heightAt: (x, z) => W.heightAt(x + ox, z + oz),
    grade: (x, z, h) => W.grade(x + ox, z + oz, h),
    // slope across the heading (rising to the right of travel), as grove-terrain's bank
    bank: (x, z, h) => { const rx = -Math.cos(h), rz = Math.sin(h); return (W.heightAt(x + ox + rx, z + oz + rz) - W.heightAt(x + ox - rx, z + oz - rz)) / 2; },
    surfaceAt: (x, z) => W.surfaceAt(x + ox, z + oz),
    nearestRoad: (x, z, R) => { const n = W.nearest(x + ox, z + oz, R); if (n) { n.x -= ox; n.z -= oz; } return n; },
    // solid things (trees, houses, the garage walls) as the physics' obstacle test, in local coordinates
    obstacle(x, z, h, B, L, alt = 0, top = alt + 1.4) {
      const wx = x + ox, wz = z + oz;
      for (const p of [garage.props, ...tilesNear(wx, wz)]) { const r = p.box(wx, wz, h, B, L, alt, top); if (r) return { ...r, cx: r.cx - ox, cz: r.cz - oz }; }
      return null;
    },
    // build everything round the car at once (on arrival)
    prime(x, z, ms = 4000) { plan(x + ox, z + oz); const t0 = performance.now(); while (queue.length && performance.now() - t0 < ms) work(50); lastPlan = performance.now(); },
    // each frame: stream round the car; returns [dx, dz] when the origin moved (subtract it from everything local)
    update(x, z, budgetMs = 6) {
      const now = performance.now(); if (now - lastPlan > 400) { lastPlan = now; plan(x + ox, z + oz); if (Math.random() < .02) W.forget(x + ox, z + oz); }
      work(budgetMs);
      if (Math.abs(x) > REBASE || Math.abs(z) > REBASE) {
        const dx = Math.round(x / TILE) * TILE, dz = Math.round(z / TILE) * TILE; ox += dx; oz += dz;
        for (const e of [...tiles.values()].map(t => t.entity).concat([...roads.values(), ...junctions.values(), garage.ent, garage.de])) e.setLocalPosition(e._wx - ox, 0, e._wz - oz);
        return [dx, dz];
      }
      return null;
    },
    // reset the origin (back at the garage)
    home() { if (!ox && !oz) return; ox = 0; oz = 0; for (const e of [...tiles.values()].map(t => t.entity).concat([...roads.values(), ...junctions.values(), garage.ent, garage.de])) e.setLocalPosition(e._wx, 0, e._wz); },
    // the minimap: roads round (x, z) on a north-up canvas (+x west, +z north, as the Grove's)
    drawMap(g, Wd, x, z, span = 1000) {
      const k = Wd / span, wx = x + ox, wz = z + oz, sx = X => Wd / 2 - (X - wx) * k, sy = Z => Wd / 2 - (Z - wz) * k;
      g.fillStyle = '#2b4a2a'; g.fillRect(0, 0, Wd, Wd);
      for (const e of W.edgesIn(wx - span / 2, wz - span / 2, wx + span / 2, wz + span / 2)) {
        g.strokeStyle = e.art ? '#f2e2b0' : '#d7d7cf'; g.lineWidth = (e.art ? 9 : 5) * k * 10 / 10 * (span < 800 ? 1.6 : 1); g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
        e.pts.forEach((p, i) => { if (i % 3 && i !== e.pts.length - 1) return; const X = sx(p[0]), Y = sy(p[1]); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke();
      }
      const G = W.garage, X = sx(G.x), Y = sy(G.z); g.fillStyle = '#ffd374'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    },
    spawn: W.spawn, garage: W.garage,
    garageDoor: () => ({ x: W.garage.door.x - ox, z: W.garage.door.z - oz, heading: W.garage.door.heading }),
    stats: () => ({ tiles: tiles.size, roads: roads.size, junctions: junctions.size, queue: queue.length, origin: [ox, oz], ...W.stats() })
  };
}
