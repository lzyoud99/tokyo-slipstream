import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { asphaltMaterial, waterMaterial } from './playcanvas-atmosphere.mjs';
import { S } from './grove-raster.mjs';
import { headingOf, spline } from './grove-design.mjs';

/* Coconut Grove in 3D, built from the mapped world (grove-world.json), the game design (grove-design.mjs) and the
 * drive-surface raster (grove-raster.mjs):
 *  - ground: one texture painted from the raster (lawns, plazas, paths, lots, sand) with the bay cut out;
 *  - Biscayne Bay: the existing water shader on a large plane under the ground;
 *  - roads, I-95 and its ramps, the airport runways and taxiways: textured ribbons with markings;
 *  - buildings: every mapped footprint on land, extruded to its mapped height (houses with tile roofs,
 *    commercial blocks and towers with window bands);
 *  - docks and piers over the water, palms and shade trees, the Regatta Park dirt loop, I-95 barriers and signs,
 *    MIA (terminal, concourses, hangars, tower, parked jets), the Grove at Grand Bay garage door, landmark signs and
 *    the future-mode beacons.
 * Static geometry is grouped into 220 m chunks so distant chunks can be switched off. */

const CHUNK = 220;
const rnd = seed => { let v = seed >>> 0; return () => ((v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296); };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

function canvasTexture(device, canvas, name, opts = {}) {
  const t = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: opts.mipmaps ?? true, anisotropy: opts.anisotropy ?? 4,
    minFilter: opts.mipmaps === false ? pc.FILTER_LINEAR : pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: opts.clamp ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT, addressV: opts.clamp ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT });
  t.setSource(canvas);
  return t;
}
function textCanvas(lines, { w = 512, h = 128, bg = '#0f5c3a', fg = '#ffffff', border = '#ffffff', font = 'bold 54px system-ui, sans-serif', sub = '30px system-ui, sans-serif' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const list = Array.isArray(lines) ? lines : [lines];
  list.forEach((t, i) => { g.font = i ? sub : font; g.fillText(t, w / 2, h * (list.length === 1 ? .52 : (i + .8) / (list.length + .3))); });
  return c;
}
function unlitTextured(tex, opts = {}) {
  const m = new pc.StandardMaterial();
  m.useLighting = false; m.diffuse.set(0, 0, 0); m.emissiveMap = tex; m.emissive.set(1, 1, 1);
  if (opts.alpha) { m.opacityMap = tex; m.opacityMapChannel = 'a'; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; }
  if (opts.twoSided) m.cull = pc.CULLFACE_NONE;
  m.update(); return m;
}

export function buildGroveWorld(app, data, design, raster) {
  const device = app.graphicsDevice;
  const root = new pc.Entity('Coconut Grove'); app.root.addChild(root);
  const tri = globalThis.VehicleModels.triangulate;
  let triangles = 0;

  // ---------- materials
  const litMat = material(.12), glossMat = material(.45), glowMat = material(0, false);
  const roadMat = asphaltMaterial(device);
  const winCanvas = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(40,60,78,.62)'; for (const x of [6, 38]) g.fillRect(x, 14, 20, 30);       // two windows per bay
    g.fillStyle = 'rgba(255,255,255,.35)'; for (const x of [6, 38]) g.fillRect(x, 14, 20, 4);
    return c;
  })();
  const winTex = canvasTexture(device, winCanvas, 'Window bays');
  const bldgMat = (() => { const m = new pc.StandardMaterial(); m.diffuseVertexColor = true; m.diffuseMap = winTex; m.gloss = .3; m.specular.set(.08, .08, .09); m.useSkybox = false; m.update(); return m; })();

  // ---------- chunked geometry
  const chunks = new Map();
  const chunkOf = (x, z) => {
    const key = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    if (!chunks.has(key)) {
      const road = new Geometry(); road.uvs = [];
      const bldg = new Geometry(); bldg.uvs = [];
      chunks.set(key, { key, cx: (Math.floor(x / CHUNK) + .5) * CHUNK, cz: (Math.floor(z / CHUNK) + .5) * CHUNK, lit: new Geometry(), road, bldg, glow: new Geometry(), gloss: new Geometry() });
    }
    return chunks.get(key);
  };

  // ribbon along a polyline (mitered joins), each quad sent to the chunk of its midpoint
  function ribbon(pts, width, y, color, { kind = 'road', uvScale = .25, offset = 0 } = {}) {
    const n = pts.length; if (n < 2) return;
    const L = [], R = [], acc = [0];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      let nx = -dz, nz = dx, miter = 1;
      if (i > 0 && i < n - 1) {
        const p = pts[i - 1], q = pts[i], r = pts[i + 1];
        const d1 = [q[0] - p[0], q[1] - p[1]], d2 = [r[0] - q[0], r[1] - q[1]], l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1;
        const n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2], m = [n1[0] + n2[0], n1[1] + n2[1]], ml = Math.hypot(...m) || 1;
        nx = m[0] / ml; nz = m[1] / ml; miter = Math.min(2, 1 / Math.max(.5, nx * n1[0] + nz * n1[1]));
      }
      const hw = width / 2 * miter;
      L.push([pts[i][0] + nx * (hw + offset), y, pts[i][1] + nz * (hw + offset)]); R.push([pts[i][0] - nx * (hw - offset), y, pts[i][1] - nz * (hw - offset)]);
      if (i) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    for (let i = 1; i < n; i++) {
      const mx = (pts[i][0] + pts[i - 1][0]) / 2, mz = (pts[i][1] + pts[i - 1][1]) / 2, c = chunkOf(mx, mz), g = c[kind];
      const quad = [L[i - 1], R[i - 1], R[i], L[i]];
      const uv = [[0, acc[i - 1] * uvScale], [width * uvScale, acc[i - 1] * uvScale], [width * uvScale, acc[i] * uvScale], [0, acc[i] * uvScale]];
      g.polygon(quad, color, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]], null, kind === 'road' || kind === 'bldg' ? uv : undefined);
      triangles += 2;
    }
  }
  // dashed line along a polyline
  function dashes(pts, width, y, color, dash, gap, offset = 0) {
    let acc = 0, on = true, run = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue;
      const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      let t = 0;
      while (t < l) {
        const left = (on ? dash : gap) - acc, step = Math.min(left, l - t);
        const p = [a[0] + (b[0] - a[0]) * (t / l) + nx * offset, a[1] + (b[1] - a[1]) * (t / l) + nz * offset];
        const q = [a[0] + (b[0] - a[0]) * ((t + step) / l) + nx * offset, a[1] + (b[1] - a[1]) * ((t + step) / l) + nz * offset];
        if (on) ribbon([p, q], width, y, color, { kind: 'lit' });
        t += step; acc += step;
        if (acc >= (on ? dash : gap) - 1e-6) { acc = 0; on = !on; }
      }
    }
    void run;
  }
  const polyFill = (g, ring, y, color, uvScale = 0) => {
    const pts = ring.map(p => [p[0], y, p[1]]);
    const t = tri(pts.map((_, i) => i), pts);
    if (!t.length) return;
    g.polygon(pts, color, pts.map(() => [0, 1, 0]), t, g.uvs ? pts.map(p => [p[0] * uvScale, p[2] * uvScale]) : undefined);
    triangles += t.length;
  };

  // ---------- ground (painted from the raster, 1.5 m per texel) and the bay
  const groundCanvas = document.createElement('canvas');
  {
    const step = 1.5, gw = Math.ceil(raster.W * raster.cell / step), gh = Math.ceil(raster.H * raster.cell / step);
    groundCanvas.width = gw; groundCanvas.height = gh;
    const g = groundCanvas.getContext('2d'), img = g.createImageData(gw, gh), r = rnd(9);
    const pal = { [S.OUT]: [62, 82, 58, 255], [S.GRASS]: [78, 112, 64, 255], [S.ROAD]: [70, 72, 74, 255], [S.PAVE]: [168, 164, 152, 255],
      [S.DIRT]: [140, 104, 66, 255], [S.DOCK]: [0, 0, 0, 0], [S.WATER]: [0, 0, 0, 0], [S.BUILDING]: [120, 118, 112, 255], [S.RUNWAY]: [60, 63, 66, 255],
      [S.BARRIER]: [150, 150, 146, 255], [S.SAND]: [214, 198, 160, 255], [S.KERB]: [180, 180, 176, 255] };
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const wx = raster.x0 + (x + .5) * step, wz = raster.z0 + (y + .5) * step;
      let c = raster.at(wx, wz);
      if (c === S.OUT) c = raster.landAt(wx, wz) ? S.OUT : S.WATER;
      const col = pal[c] || pal[S.GRASS], o = (y * gw + x) * 4, n = (r() - .5) * (c === S.GRASS || c === S.OUT ? 18 : 8);
      img.data[o] = col[0] + n; img.data[o + 1] = col[1] + n * 1.1; img.data[o + 2] = col[2] + n * .6; img.data[o + 3] = col[3];
    }
    g.putImageData(img, 0, 0);
    const tex = canvasTexture(device, groundCanvas, 'Grove ground', { clamp: true, anisotropy: 8 });
    const m = new pc.StandardMaterial(); m.diffuseMap = tex; m.opacityMap = tex; m.opacityMapChannel = 'a'; m.alphaTest = .5;
    m.gloss = .08; m.specular.set(.02, .02, .02); m.useSkybox = false; m.update();
    const geo = new Geometry(), X0 = raster.x0, Z0 = raster.z0, X1 = X0 + gw * step, Z1 = Z0 + gh * step, N = 24;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const ax = X0 + (X1 - X0) * i / N, bx = X0 + (X1 - X0) * (i + 1) / N, az = Z0 + (Z1 - Z0) * j / N, bz = Z0 + (Z1 - Z0) * (j + 1) / N;
      const u = x => (x - X0) / (X1 - X0), v = z => (z - Z0) / (Z1 - Z0);
      geo.polygon([[ax, 0, az], [ax, 0, bz], [bx, 0, bz], [bx, 0, az]], '#ffffff', null, null);
    }
    const uvs = []; for (let i = 0; i < geo.positions.length; i += 3) uvs.push((geo.positions[i] - X0) / (X1 - X0), (geo.positions[i + 2] - Z0) / (Z1 - Z0));
    const e = attach(app, 'Grove ground', [[geo.mesh(device, uvs), m]], root); e.render.receiveShadows = true;
    triangles += N * N * 2;
  }
  const water = waterMaterial();
  {
    const geo = new Geometry(), c = [raster.x0 + raster.W / 2, raster.z0 + raster.H / 2], R = 7000, N = 20;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const ax = c[0] - R + 2 * R * i / N, bx = ax + 2 * R / N, az = c[1] - R + 2 * R * j / N, bz = az + 2 * R / N;
      geo.polygon([[ax, -.32, az], [ax, -.32, bz], [bx, -.32, bz], [bx, -.32, az]], '#4d4d4d');
    }
    attach(app, 'Biscayne Bay', [[geo.mesh(device), water]], root);
  }

  // ---------- roads
  const ROAD_COL = { primary: '#ffffff', trunk: '#ffffff', secondary: '#f4f4f4', tertiary: '#efefef', residential: '#e4e4e4', service: '#dadada' };
  const rank = { trunk: 6, primary: 5, secondary: 4, tertiary: 3, residential: 2, unclassified: 2, service: 1 };
  for (const r of data.roads) {
    const y = .02 + (rank[r.c] || 1) * .002;
    ribbon(r.p, r.w, y, ROAD_COL[r.c] || '#e2e2e2', { kind: 'road' });
    if (r.w >= 9 && !r.o) { dashes(r.p, .12, y + .006, '#e7c24a', 1e9, 0, .14); dashes(r.p, .12, y + .006, '#e7c24a', 1e9, 0, -.14); }
    else if (r.o && r.w >= 6.5) dashes(r.p, .12, y + .006, '#f2f2ee', 3, 6);
    if (r.w >= 9) { dashes(r.p, .14, y + .006, '#f2f2ee', 1e9, 0, r.w / 2 - .35); dashes(r.p, .14, y + .006, '#f2f2ee', 1e9, 0, -(r.w / 2 - .35)); }
  }
  // I-95: concrete, three lanes each way, double yellow median, solid edge lines; ramps
  {
    const hw = spline(data.layout.highway, false, 8), W = design.i95.width;
    ribbon(hw, W, .045, '#d9d9d6', { kind: 'road' });
    for (const o of [-.3, .3]) dashes(hw, .15, .055, '#e7c24a', 1e9, 0, o);
    for (const s of [-1, 1]) {
      dashes(hw, .18, .055, '#f4f4f0', 1e9, 0, s * (W / 2 - .6));
      for (const k of [1, 2]) dashes(hw, .14, .055, '#f4f4f0', 3, 9, s * (.9 + k * 3.65));
    }
    for (const j of data.layout.junctions) { const p = spline(j.road, false, 3); ribbon(p, 9, .05, '#d9d9d6', { kind: 'road' }); }
    // jersey barriers
    for (const b of design.barriers) for (let i = 1; i < b.length; i++) {
      const a = b[i - 1], c = b[i], c2 = chunkOf(a[0], a[1]);
      c2.lit.loft([0, Math.hypot(c[0] - a[0], c[1] - a[1])], [[.32, .12, 0, .82], [.32, .12, 0, .82]], '#b9b8b1', '#c9c8c1', (x, y, z) => {
        const h = headingOf(a, c); return [a[0] + Math.cos(h) * x + Math.sin(h) * z, y, a[1] - Math.sin(h) * x + Math.cos(h) * z];
      });
      triangles += 10;
    }
  }
  // ---------- airport
  const A = data.layout.airport;
  {
    polyFill(chunkOf(...A.apron[0]).lit, A.apron, .03, '#9a9d98');
    polyFill(chunkOf(...A.cargoApron[0]).lit, A.cargoApron, .03, '#9a9d98');
    polyFill(chunkOf(...A.parking[0]).lit, A.parking, .03, '#55595b');
    for (const r of A.runways) {
      const pts = [r.from, r.to], len = Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]);
      ribbon(pts, r.width + 6, .03, '#7c807c', { kind: 'lit' });
      ribbon(pts, r.width, .034, '#ffffff', { kind: 'road', uvScale: .08 });
      const h = headingOf(r.from, r.to), ux = Math.sin(h), uz = Math.cos(h), at = t => [r.from[0] + ux * t, r.from[1] + uz * t];
      dashes([at(40), at(len - 40)], .9, .042, '#f2f2ee', 18, 14);
      for (const s of [-1, 1]) dashes(pts, .45, .042, '#f2f2ee', 1e9, 0, s * (r.width / 2 - .6));
      for (const [t0, dir] of [[6, 1], [len - 6, -1]]) for (let k = -3; k <= 3; k++) if (k) dashes([at(t0), at(t0 + dir * 22)], .9, .043, '#f2f2ee', 1e9, 0, k * (r.width / 8.5));
      // runway designators
      r.ends.forEach((label, i) => {
        const tex = canvasTexture(device, textCanvas(label, { w: 256, h: 256, bg: 'rgba(0,0,0,0)', border: null, font: 'bold 150px system-ui, sans-serif' }), 'Runway ' + label);
        const p = at(i ? len - 40 : 40), g2 = new Geometry(), w2 = r.width * .7;
        const yaw = h + (i ? Math.PI : 0), cx = Math.cos(yaw), cz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
        const P = (a, b) => [p[0] + cx * a + fx * b, .045, p[1] + cz * a + fz * b];
        g2.polygon([P(-w2 / 2, 0), P(w2 / 2, 0), P(w2 / 2, w2), P(-w2 / 2, w2)], '#ffffff', null, null);
        const e = attach(app, 'Runway ' + label, [[g2.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), unlitTextured(tex, { alpha: true })]], root);
        void e;
      });
      // edge lights
      for (let t = 0; t <= len; t += 30) for (const s of [-1, 1]) {
        const q = at(t), c2 = chunkOf(q[0], q[1]);
        c2.glow.box(q[0] + Math.cos(h) * s * (r.width / 2 + 1.5), .05, q[1] - Math.sin(h) * s * (r.width / 2 + 1.5), .25, .25, .25, '#fff2c0');
      }
    }
    for (const t of A.taxiways) { ribbon(t, 9, .032, '#ffffff', { kind: 'road', uvScale: .1 }); dashes(t, .2, .04, '#e7c24a', 1e9, 0); }
    for (const rd of [A.terminalRoad, A.highwayRoad]) { ribbon(rd, 9, .035, '#ffffff', { kind: 'road' }); dashes(rd, .12, .042, '#f2f2ee', 3, 6); }
    // terminal, concourses, hangars, tower
    const boxRing = (ring, h, wall, roof, glassBand) => {
      const c2 = chunkOf(...ring[0]);
      extrude(c2, ring, h, wall, roof, { windows: glassBand, glassy: glassBand });
    };
    boxRing(A.terminal, 16, '#d8dcd6', '#9ea6a6', true);
    for (const hg of A.hangars) boxRing(hg, 14, '#b9bcb6', '#868c8a', false);
    for (const c of A.concourses) {
      for (let i = 1; i < c.roof.length; i++) {
        const a = c.roof[i - 1], b = c.roof[i], h = headingOf(a, b), nx = Math.cos(h) * 5, nz = -Math.sin(h) * 5;
        boxRing([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], 9, '#cfd4cf', '#a4aaa8', true);
      }
      // parked jets at the gates
      for (const g of c.gates) jet(chunkOf(...g), g[0] + 14, g[1] - 10, hash(g.join()) % 6);
    }
    {
      const tc = A.terminal.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4], [0, 0]), t = [tc[0] - 70, tc[1] + 20], c2 = chunkOf(...t);
      c2.lit.beam([t[0], 0, t[1]], [t[0], 34, t[1]], 2.2, '#d9dcd6', 10);
      c2.gloss.ellipsoid(t[0], 37, t[1], 5.5, 3.2, 5.5, '#30495a', 12, 4);
      c2.lit.box(t[0], 39.5, t[1], 7, 1, 7, '#c9ccc6');
      triangles += 140;
    }
  }
  function jet(c2, x, z, seed) {
    const h = -1.3 + (seed % 3) * .1, L = 34, fx = Math.sin(h), fz = Math.cos(h), sx = Math.cos(h), sz = -Math.sin(h);
    const P = (a, b, y) => [x + fx * a + sx * b, y, z + fz * a + sz * b];
    const livery = ['#e7ecee', '#e7ecee', '#f2f3f2'][seed % 3], tail = ['#c03a3a', '#244c8a', '#1f6d5c', '#e09a2a', '#5a5aa8', '#c03a3a'][seed];
    c2.gloss.beam(P(-L / 2, 0, 3.4), P(L / 2, 0, 3.4), 2, livery, 10);
    c2.gloss.ellipsoid(...P(L / 2, 0, 3.4), 3, 2, 2, livery, 10, 5);
    c2.gloss.polygon([P(2, 0, 3), P(-6, 15, 3.3), P(-9, 15, 3.3), P(-6, 0, 3)], livery); c2.gloss.polygon([P(-6, 0, 3), P(-9, 15, 3.3), P(-6, 15, 3.3), P(2, 0, 3)], livery);
    c2.gloss.polygon([P(2, 0, 3), P(-6, -15, 3.3), P(-9, -15, 3.3), P(-6, 0, 3)], livery); c2.gloss.polygon([P(-6, 0, 3), P(-9, -15, 3.3), P(-6, -15, 3.3), P(2, 0, 3)], livery);
    c2.gloss.polygon([P(-13, 0, 4.5), P(-17, 0, 11), P(-19, 0, 11), P(-18, 0, 4.5)], tail); c2.gloss.polygon([P(-18, 0, 4.5), P(-19, 0, 11), P(-17, 0, 11), P(-13, 0, 4.5)], tail);
    for (const s of [-1, 1]) c2.gloss.beam(P(-1, s * 7, 2), P(3.5, s * 7, 2), .9, '#9aa2a8', 8);
    { const q = P(10, 0, 0); c2.lit.box(q[0], 0, q[2], .3, 1.6, .3, '#2a2d30'); }
    triangles += 160;
  }

  // ---------- buildings
  const HOUSE = ['#efe6d2', '#f3e2c8', '#e8d6c4', '#dfe7e4', '#f2d6c8', '#e6e0cf', '#f0efe8', '#d9e1e8'];
  const SHOP = ['#e9e9e4', '#d9dbd6', '#cfd2cd', '#ece4d4', '#c9ced2'];
  const TOWER = ['#c8d2d6', '#d6dcdc', '#bfc9cf'];
  function extrude(c2, ring, h, wall, roof, { windows = false, glassy = false, tile = false } = {}) {
    const g = c2.bldg, n = ring.length;
    // walls (one quad per edge, UV tiles the window texture per 3.2 m floor and 4.4 m bay)
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .05) continue;
      const uMax = windows ? Math.max(1, Math.round(l / 4.4)) : 0, vMax = windows ? Math.max(1, Math.round(h / 3.2)) : 0;
      g.polygon([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]], wall, null, null,
        windows ? [[0, 0], [uMax, 0], [uMax, vMax], [0, vMax]] : [[.95, .95], [.95, .95], [.95, .95], [.95, .95]]);
    }
    triangles += n * 2;
    // roof
    const pts = ring.map(p => [p[0], h, p[1]]), t = tri(pts.map((_, i) => i), pts);
    if (t.length) { g.polygon(pts, roof, pts.map(() => [0, 1, 0]), t, pts.map(() => [.95, .95])); triangles += t.length; }
    if (tile) {   // a low hipped tile roof over small houses: a ridge cap above the flat roof
      const cx = ring.reduce((s, p) => s + p[0], 0) / n, cz = ring.reduce((s, p) => s + p[1], 0) / n;
      for (let i = 0; i < n; i++) {
        const a = ring[i], b = ring[(i + 1) % n];
        g.polygon([[a[0], h, a[1]], [b[0], h, b[1]], [cx + (b[0] - cx) * .25, h + 1.6, cz + (b[1] - cz) * .25], [cx + (a[0] - cx) * .25, h + 1.6, cz + (a[1] - cz) * .25]], roof, null, null, [[.95, .95], [.95, .95], [.95, .95], [.95, .95]]);
      }
      triangles += n * 2;
    }
    void glassy;
  }
  const trackNear = (x, z) => design.track.center.some(p => Math.hypot(p[0] - x, p[1] - z) < 9) || design.track.entry.some(p => Math.hypot(p[0] - x, p[1] - z) < 7);
  for (const b of data.buildings) {
    const ring = b.p[0][0] === b.p.at(-1)[0] && b.p[0][1] === b.p.at(-1)[1] ? b.p.slice(0, -1) : b.p;
    if (ring.length < 3 || b.skip) continue;
    const c = ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length], [0, 0]);
    if (trackNear(c[0], c[1])) continue;
    const s = hash(b.id || b.n || c.join()), tall = b.h > 24, house = b.r && b.h < 12;
    const wall = tall ? TOWER[s % TOWER.length] : house ? HOUSE[s % HOUSE.length] : SHOP[s % SHOP.length];
    const roof = house ? ['#b8613f', '#a85a3c', '#c27a52', '#9b5a44'][s % 4] : tall ? '#8c9598' : '#9a9a94';
    extrude(chunkOf(...c), ring, b.h, wall, roof, { windows: !house, tile: house && ring.length <= 8 });
  }

  // ---------- docks and piers
  for (const d of data.docks) {
    const c2 = chunkOf(...d.p[0]);
    if (d.closed) { const ring = d.p.slice(0, -1); if (ring.length >= 3) polyFill(c2.lit, ring, .06, '#b89a72'); }
    else ribbon(d.p, 2.6, .06, '#b89a72', { kind: 'lit' });
    for (let i = 0; i < d.p.length; i += 2) { const p = d.p[i]; chunkOf(...p).lit.box(p[0], -1.2, p[1], .28, 1.3, .28, '#6f5a43'); triangles += 10; }
  }
  // gangways from the raster (DOCK cells over the old water outside the mapped piers) render as part of the ground
  // texture's cut-out; draw them as planks too, sampled from the raster
  {
    const seen = new Set();
    for (let z = 0; z < raster.H; z += 2) for (let x = 0; x < raster.W; x += 2) {
      if (raster.codes[z * raster.W + x] !== S.DOCK) continue;
      const wx = raster.x0 + x + 1, wz = raster.z0 + z + 1, key = Math.floor(wx / 2) + ',' + Math.floor(wz / 2);
      if (seen.has(key)) continue; seen.add(key);
      chunkOf(wx, wz).lit.polygon([[wx - 1, .055, wz - 1], [wx - 1, .055, wz + 1], [wx + 1, .055, wz + 1], [wx + 1, .055, wz - 1]], '#a98d68');
      triangles += 2;
    }
  }

  // ---------- trees: palms along South Bayshore Drive and the waterfront parks, shade trees in the parks
  function lowPalm(g, x, z, seed) {
    const r = rnd(seed), H = 7 + r() * 3.5, lx = (r() - .5) * 1.2, lz = (r() - .5) * 1.2, top = [x + lx, H, z + lz];
    g.beam([x, -.05, z], [x + lx * .5, H * .55, z + lz * .5], .2, '#8f7a5c', 5);
    g.beam([x + lx * .5, H * .55, z + lz * .5], top, .16, '#9c8663', 5);
    const n = 7;
    for (let f = 0; f < n; f++) {
      const a = f / n * Math.PI * 2 + r() * .4, len = 3 + r(), dx = Math.cos(a), dz = Math.sin(a), px = -dz * .45, pz = dx * .45;
      const mid = [top[0] + dx * len * .55, top[1] + .5, top[2] + dz * len * .55], tip = [top[0] + dx * len, top[1] - 1.4, top[2] + dz * len];
      const col = f % 2 ? '#2f7a36' : '#3f8c3c';
      for (const [p0, p1] of [[top, mid], [mid, tip]]) {
        const quad = [[p0[0] - px, p0[1], p0[2] - pz], [p1[0] - px, p1[1], p1[2] - pz], [p1[0] + px, p1[1], p1[2] + pz], [p0[0] + px, p0[1], p0[2] + pz]];
        g.polygon(quad, col); g.polygon([...quad].reverse(), '#25602c');
      }
    }
    triangles += 20 + n * 8;
  }
  function lowTree(g, x, z, seed) {
    const r = rnd(seed), H = 3.4 + r() * 1.6, R = 2.6 + r() * 1.6;
    g.beam([x, -.05, z], [x, H, z], .22, '#6b6152', 5);
    for (let i = 0; i < 3; i++) g.ellipsoid(x + (r() - .5) * R * .8, H + R * .45 + r() * .6, z + (r() - .5) * R * .8, R * (.6 + r() * .25), R * .5, R * (.6 + r() * .25), i ? '#4a8634' : '#3d7330', 7, 4);
    triangles += 10 + 3 * 28;
  }
  {
    const okSpot = (x, z) => { const c = raster.at(x, z); return (c === S.GRASS || c === S.PAVE) && !trackNear(x, z); };
    const bay = data.roads.filter(r => r.n === 'South Bayshore Drive' || r.n === 'Main Highway' || r.n === 'McFarlane Road');
    let n = 0;
    for (const r of bay) {
      let acc = 0;
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue;
        const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        for (let t = (16 - acc % 16); t < l; t += 16) {
          for (const s of [-1, 1]) {
            const off = r.w / 2 + 2.4, x = a[0] + (b[0] - a[0]) * t / l + nx * s * off, z = a[1] + (b[1] - a[1]) * t / l + nz * s * off;
            if (okSpot(x, z)) { lowPalm(chunkOf(x, z).lit, x, z, hash(x.toFixed(0) + z.toFixed(0))); n++; }
          }
        }
        acc += l;
      }
    }
    // parks: palms near the water, shade trees inland
    const parkRng = rnd(77);
    for (const g of data.greens) {
      if (g.p.length < 4) continue;
      const xs = g.p.map(p => p[0]), zs = g.p.map(p => p[1]), minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const area = (maxX - minX) * (maxZ - minZ), count = Math.min(90, Math.floor(area / 900));
      for (let k = 0; k < count; k++) {
        const x = minX + parkRng() * (maxX - minX), z = minZ + parkRng() * (maxZ - minZ);
        if (raster.at(x, z) !== S.GRASS || trackNear(x, z)) continue;
        let nearWater = false; for (const [dx, dz] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) if (raster.at(x + dx, z + dz) === S.WATER) nearWater = true;
        if (nearWater || parkRng() < .35) lowPalm(chunkOf(x, z).lit, x, z, hash('p' + k + g.n)); else lowTree(chunkOf(x, z).lit, x, z, hash('t' + k + g.n));
        n++;
      }
    }
    void n;
  }

  // ---------- Regatta Park dirt loop: packed dirt ribbon with rutted edges, tyre-stack apexes, start gantry
  {
    const T = design.track, loop = [...T.center, T.center[0]];
    ribbon(loop, T.width + 4, .012, '#8b6a46', { kind: 'lit' });
    ribbon(loop, T.width, .016, '#9b7650', { kind: 'lit' });
    ribbon(T.entry, T.entryWidth, .016, '#9b7650', { kind: 'lit' });
    // tyre stacks on the outside of the corners (decoration only: they sit in the run-off)
    for (let i = 0; i < T.center.length; i += 9) {
      const a = T.center[(i - 3 + T.center.length) % T.center.length], p = T.center[i], b = T.center[(i + 3) % T.center.length];
      const turn = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
      if (Math.abs(turn) < 2) continue;
      const h = headingOf(a, b), s = Math.sign(turn), off = T.width / 2 + 3.2, x = p[0] - Math.cos(h) * s * off, z = p[1] + Math.sin(h) * s * off;
      const g = chunkOf(x, z).lit;
      for (let k = 0; k < 3; k++) g.beam([x, k * .3, z], [x, k * .3 + .28, z], .38, k % 2 ? '#1c1c1e' : '#2a2a2c', 8);
      triangles += 50;
    }
    // start / finish gantry with the track name
    const s0 = T.center[0], h = T.start.heading, cx = Math.cos(h), cz = -Math.sin(h), g = chunkOf(...s0).lit, half = T.width / 2 + 1;
    for (const sd of [-1, 1]) g.beam([s0[0] + cx * sd * half, 0, s0[1] + cz * sd * half], [s0[0] + cx * sd * half, 7.4, s0[1] + cz * sd * half], .16, '#3a3d40', 6);
    const tex = canvasTexture(device, textCanvas(['REGATTA PARK', 'DIRT LOOP'], { bg: '#7a3b18', border: '#f2d29a' }), 'Dirt loop sign');
    sign(s0[0], s0[1], 6.6, h, T.width + 1, 1.7, tex);
    ribbon([[s0[0] + cx * T.width / 2, s0[1] + cz * T.width / 2], [s0[0] - cx * T.width / 2, s0[1] - cz * T.width / 2]], .6, .02, '#f2f2ee', { kind: 'lit' });
  }

  // ---------- signs (two-sided panels on posts)
  function sign(x, z, y, heading, w, h, tex, posts = false) {
    // a panel centred on the entity origin, front facing local +Z; the back face carries mirrored UVs so the text
    // reads correctly from both sides
    const g = new Geometry(), a = w / 2, b = h / 2;
    const quad = [[-a, y - b, 0], [a, y - b, 0], [a, y + b, 0], [-a, y + b, 0]];
    g.polygon(quad, '#ffffff', null, null); g.polygon([...quad].reverse(), '#ffffff', null, null);
    const e = attach(app, 'Sign', [[g.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1]), unlitTextured(tex)]], root);
    e.setPosition(x, 0, z); e.setEulerAngles(0, heading * 180 / Math.PI, 0);
    const cx = Math.cos(heading) * a, cz = -Math.sin(heading) * a;
    if (posts) for (const s of [-1, 1]) chunkOf(x, z).lit.beam([x + cx * s * .9, 0, z + cz * s * .9], [x + cx * s * .9, y - b, z + cz * s * .9], .1, '#4a4e52', 6);
    return e;
  }
  // I-95 gantries: the endless run and the future destinations at the north end; the closed south end
  {
    const N = design.i95.north, hw = data.layout.highway, p = [hw[0][0] + (hw[1][0] - hw[0][0]) * .35, hw[0][1] + (hw[1][1] - hw[0][1]) * .35];
    const h = headingOf(hw[1], hw[0]), cx = Math.cos(h), cz = -Math.sin(h), g = chunkOf(...p).lit;
    for (const s of [-1, 1]) g.beam([p[0] + cx * s * 13, 0, p[1] + cz * s * 13], [p[0] + cx * s * 13, 7.6, p[1] + cz * s * 13], .22, '#6c7378', 8);
    g.box(p[0], 7.2, p[1], 26.5, .5, .5, '#6c7378', '#6c7378', h);
    const t1 = canvasTexture(device, textCanvas(['I-95 NORTH', 'Endless run →'], { w: 512, h: 160 }), 'I-95 N');
    const t2 = canvasTexture(device, textCanvas(['West Palm Beach', 'Coming soon'], { w: 512, h: 160 }), 'WPB');
    const t3 = canvasTexture(device, textCanvas(['Miami GP', 'Coming soon'], { w: 512, h: 160 }), 'GP');
    sign(p[0] + cx * 7, p[1] + cz * 7, 8.9, h, 8, 2.5, t1); sign(p[0], p[1], 8.9, h, 8, 2.5, t2); sign(p[0] - cx * 7, p[1] - cz * 7, 8.9, h, 8, 2.5, t3);
    void N;
    const s = design.i95.south, hs = s.heading, sx = Math.cos(hs), sz = -Math.sin(hs);
    const closed = canvasTexture(device, textCanvas(['ROAD CLOSED', 'I-95 South · future map'], { bg: '#c25b18', border: '#ffffff' }), 'Closed');
    sign(s.x - Math.sin(hs) * 6, s.z - Math.cos(hs) * 6, 2.2, hs, 10, 2.2, closed, true);
    for (let k = -5; k <= 5; k++) chunkOf(s.x, s.z).lit.beam([s.x + sx * k * 2.2, 0, s.z + sz * k * 2.2], [s.x + sx * k * 2.2, 1, s.z + sz * k * 2.2], .3, k % 2 ? '#e8742a' : '#f4f4f0', 8);
    // ramp signs
    for (const j of data.layout.junctions) {
      const e = j.road.at(-1), b = j.road[0], h2 = headingOf(e, b);
      const t = canvasTexture(device, textCanvas(['I-95', j.name.split(' · ')[1] + ' ramp'], { w: 512, h: 160, bg: '#1f5fb0' }), j.name);
      sign(e[0] + Math.cos(h2) * 7, e[1] - Math.sin(h2) * 7, 3, h2, 5, 1.6, t, true);
    }
    // airport road sign
    const ar = A.highwayRoad[1], h3 = headingOf(A.highwayRoad[1], A.highwayRoad[0]);
    sign(ar[0] + Math.cos(h3) * 8, ar[1] - Math.sin(h3) * 8, 3.2, h3, 6, 1.8, canvasTexture(device, textCanvas(['✈ MIA', 'Terminal · Runways'], { w: 512, h: 160, bg: '#1f5fb0' }), 'MIA'), true);
  }
  // ---------- garage door (Grove at Grand Bay)
  const garageDoor = (() => {
    const G = design.garage, d = G.door, h = d.heading, cx = Math.cos(h), cz = -Math.sin(h), fx = Math.sin(h), fz = Math.cos(h);
    const g = new Geometry(), W = 5.6, H = 3.4, x = d.x - fx * .15, z = d.z - fz * .15;
    g.polygon([[x - cx * W / 2, 0, z - cz * W / 2], [x + cx * W / 2, 0, z + cz * W / 2], [x + cx * W / 2, H, z + cz * W / 2], [x - cx * W / 2, H, z - cz * W / 2]], '#2c3036');
    for (let k = 1; k < 8; k++) { const y = k * H / 8; g.polygon([[x - cx * W / 2 - fx * .01, y, z - cz * W / 2 - fz * .01], [x + cx * W / 2 - fx * .01, y, z + cz * W / 2 - fz * .01], [x + cx * W / 2 - fx * .01, y + .05, z + cz * W / 2 - fz * .01], [x - cx * W / 2 - fx * .01, y + .05, z - cz * W / 2 - fz * .01]], '#4a5058'); }
    const e = attach(app, 'Garage door', [[g.mesh(device), litMat]], root);
    const tex = canvasTexture(device, textCanvas(['GARAGE', 'Grove at Grand Bay'], { bg: '#111418', border: '#ffd374', fg: '#ffd374' }), 'Garage sign');
    sign(x - fx * .2, z - fz * .2, H + .9, h + Math.PI, 5.4, 1.3, tex);
    // lit bay marking on the drive
    const glow = new Geometry(), e2 = G.entry;
    glow.polygon([[e2.x - cx * 2.2 - fx * 2.5, .03, e2.z - cz * 2.2 - fz * 2.5], [e2.x - cx * 2.2 + fx * 2.5, .03, e2.z - cz * 2.2 + fz * 2.5], [e2.x + cx * 2.2 + fx * 2.5, .03, e2.z + cz * 2.2 + fz * 2.5], [e2.x + cx * 2.2 - fx * 2.5, .03, e2.z + cz * 2.2 - fz * 2.5]], '#ffd374');
    const gm = material(0, false); gm.opacity = .12; gm.blendType = pc.BLEND_ADDITIVE; gm.depthWrite = false; gm.update();
    attach(app, 'Garage bay', [[glow.mesh(device), gm]], root);
    return e;
  })();

  // ---------- landmark signs and future-mode beacons
  const billboards = [];
  for (const l of design.landmarks) {
    const tex = canvasTexture(device, textCanvas(l.name, { w: 512, h: 96, bg: 'rgba(15,40,46,.85)', border: '#87d7c7', font: 'bold 40px system-ui, sans-serif' }), l.name);
    const e = sign(l.x, l.z, 9, 0, 9, 1.7, tex);
    billboards.push({ e, x: l.x, z: l.z });
  }
  const beaconColors = { boat: '#3fb3ff', sail: '#5ff0d2', plane: '#ffd374', race: '#ff5f7a', dirt: '#e09a52', garage: '#ffd374' };
  const beacons = design.markers.filter(m => m.radius).map(m => {
    const col = beaconColors[m.kind] || '#ffffff', g = new Geometry();
    const N = 20, R = 2.2;
    for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
      g.polygon([[Math.cos(a0) * R, 0, Math.sin(a0) * R], [Math.cos(a1) * R, 0, Math.sin(a1) * R], [Math.cos(a1) * R * .6, 40, Math.sin(a1) * R * .6], [Math.cos(a0) * R * .6, 40, Math.sin(a0) * R * .6]], col); }
    const ring = new Geometry();
    for (let i = 0; i < 40; i++) { const a0 = i / 40 * Math.PI * 2, a1 = (i + 1) / 40 * Math.PI * 2, r0 = m.radius - .6, r1 = m.radius;
      ring.polygon([[Math.cos(a0) * r0, .05, Math.sin(a0) * r0], [Math.cos(a0) * r1, .05, Math.sin(a0) * r1], [Math.cos(a1) * r1, .05, Math.sin(a1) * r1], [Math.cos(a1) * r0, .05, Math.sin(a1) * r0]], col); }
    const mat = material(0, false); mat.blendType = pc.BLEND_ADDITIVE; mat.opacity = .22; mat.depthWrite = false; mat.cull = pc.CULLFACE_NONE; mat.update();
    const ringMat = material(0, false); ringMat.blendType = pc.BLEND_ADDITIVE; ringMat.opacity = .7; ringMat.depthWrite = false; ringMat.update();
    const e = attach(app, 'Beacon ' + m.id, [[g.mesh(device), mat], [ring.mesh(device), ringMat]], root);
    e.setPosition(m.x, 0, m.z);
    const tex = canvasTexture(device, textCanvas([m.name, m.text], { w: 512, h: 160, bg: 'rgba(12,22,28,.85)', border: col, fg: '#ffffff', font: 'bold 40px system-ui, sans-serif', sub: '32px system-ui, sans-serif' }), m.name);
    const label = sign(m.x, m.z, 7, 0, 8, 2.5, tex);
    billboards.push({ e: label, x: m.x, z: m.z });
    return { m, e, mat };
  });

  // ---------- build chunk entities
  const chunkEntities = [];
  for (const c of chunks.values()) {
    const parts = [];
    if (c.lit.indices.length) parts.push([c.lit.mesh(device), litMat]);
    if (c.road.indices.length) parts.push([c.road.mesh(device), roadMat]);
    if (c.bldg.indices.length) parts.push([c.bldg.mesh(device), bldgMat]);
    if (c.glow.indices.length) parts.push([c.glow.mesh(device), glowMat]);
    if (c.gloss.indices.length) parts.push([c.gloss.mesh(device), glossMat]);
    if (!parts.length) continue;
    const e = attach(app, 'Grove chunk ' + c.key, parts, root);
    e.render.castShadows = c.bldg.indices.length > 0; e.render.receiveShadows = true;
    chunkEntities.push({ e, x: c.cx, z: c.cz });
  }
  // roadMat tints: road ribbons use vertex colour as a brightness multiplier
  roadMat.diffuseVertexColor = true; roadMat.update();

  // ---------- minimap (north up, 2 m per pixel), drawn once
  const minimap = (() => {
    const step = 2, w = Math.ceil(raster.W * raster.cell / step), h = Math.ceil(raster.H * raster.cell / step);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h);
    const pal = { [S.OUT]: [26, 34, 30], [S.GRASS]: [46, 68, 46], [S.ROAD]: [214, 214, 206], [S.PAVE]: [120, 124, 118], [S.DIRT]: [214, 150, 82],
      [S.DOCK]: [200, 170, 120], [S.WATER]: [24, 72, 98], [S.BUILDING]: [96, 92, 84], [S.RUNWAY]: [150, 150, 150], [S.BARRIER]: [214, 214, 206], [S.SAND]: [200, 190, 150] };
    // canvas x = east (-X world), canvas y = south (-Z world): flip both axes of the raster
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = raster.x0 + raster.W * raster.cell - (x + .5) * step, wz = raster.z0 + raster.H * raster.cell - (y + .5) * step;
      const col = pal[raster.at(wx, wz)] || pal[S.GRASS], o = (y * w + x) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const toMap = (X, Z) => [(raster.x0 + raster.W * raster.cell - X) / step, (raster.z0 + raster.H * raster.cell - Z) / step];
    return { canvas: c, toMap, step };
  })();

  let frame = 0;
  return {
    root, triangles, chunkEntities, beacons, garageDoor, minimap, water, textCanvas,
    update(camera, phase) {
      frame++;
      const p = camera.getPosition();
      // distant chunks off (the fog ends at 580 m)
      if (frame % 10 === 0) for (const c of chunkEntities) c.e.enabled = Math.hypot(c.x - p.x, c.z - p.z) < 760;
      // billboards turn to face the camera
      if (frame % 3 === 0) for (const b of billboards) { const d = Math.hypot(p.x - b.x, p.z - b.z); b.e.enabled = d < 700; if (d < 700) b.e.setEulerAngles(0, Math.atan2(p.x - b.x, p.z - b.z) * 180 / Math.PI, 0); }
      for (const b of beacons) { b.mat.opacity = .16 + .08 * Math.sin(phase * 2 + b.m.x); b.mat.update(); }
      water.setParameter('phase', phase);
    },
    setVisible(v) { root.enabled = v; }
  };
}
