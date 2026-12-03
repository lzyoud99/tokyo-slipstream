import { buildRelief, circleRing, RELIEF, runSpan } from './grove-relief.mjs';
import { BAY } from './grove-traffic.mjs';
import { STALL, lotStalls } from './grove-lots.mjs';
import { continuations, isMain } from './grove-streets.mjs';
import { cone, roadLamp, roadPalm, truss, tyre } from './grove-roadside.mjs';
import { TOWER, airliner, controlTower, garageTrim, signFrame } from './grove-fixtures.mjs';
import { along, dockCover, dockStrip, dockPlate, walkDetails, roadDetails } from './grove-street-details.mjs';
import { makePropColliders, addTrackColliders } from './grove-colliders.mjs';
import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material, palm, palmFar, shadeTree, shadeTreeFar, taperedTube } from './playcanvas-world.mjs';
import { asphaltMaterial, waterMaterial, onWeather } from './playcanvas-atmosphere.mjs';
import { placeWorkshop } from './grove-workshop.mjs';
import { S } from './grove-raster.mjs';
import { headingOf } from './grove-design.mjs';
import { addBuilding, facadeMaterial } from './grove-buildings.mjs';
import { LANDMARKS, LANDMARK_SKIP } from './grove-landmarks.mjs';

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

export function buildGroveWorld(app, data, design, raster, terrain = null, lights = []) {
  const device = app.graphicsDevice;
  // v110.43 elevation (grove-terrain.mjs): every static mesh is lifted by the ground height at its own (x, z); long
  // triangles are split first so roads, kerbs and lawns follow the same curve. Entities placed by position sit on TH.
  const TH = terrain ? terrain.at : () => 0, lift = (g, split = 10, extra = null) => { if (terrain) terrain.liftGeometry(g, { split, extraUvs: extra }); return g; };
  const root = new pc.Entity('Coconut Grove'); app.root.addChild(root);
  const tri = globalThis.VehicleModels.triangulate;
  let triangles = 0;

  // ---------- materials
  const litMat = material(.12), glossMat = material(.45), glowMat = material(0, false);
  const roadMat = asphaltMaterial(device);
  onWeather(() => {
    const { r, g, b } = roadMat.diffuse;
    const gray = (r + 2 * g + b) / 4;
    roadMat.diffuse.set(gray * .94, gray, gray * 1.06);
    roadMat.update();
  });
  // v109-style facades (grove-buildings.mjs): one atlas for every wall, glossy glass
  const bldgMat = facadeMaterial(device);
  const railMat = (() => { const m = material(.6); m.opacity = .42; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.update(); return m; })();

  // ---------- chunked geometry
  const chunks = new Map();
  const chunkOf = (x, z) => {
    const key = Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    if (!chunks.has(key)) {
      const road = new Geometry(); road.uvs = [];
      const bldg = new Geometry(); bldg.uvs = [];
      chunks.set(key, { key, cx: (Math.floor(x / CHUNK) + .5) * CHUNK, cz: (Math.floor(z / CHUNK) + .5) * CHUNK, lit: new Geometry(), road, bldg, glow: new Geometry(), gloss: new Geometry(), rail: new Geometry() });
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
  function dashes(pts, width, y, color, dash, gap, offset = 0, mask = null) {
    let acc = 0, on = true;
    // v110.82: the line follows the road round a bend (each point is moved along the bend's own mitre), and the short
    // steps used to test the mask are drawn as one piece
    const N = pts.length, norm = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const moved = pts.map((p, i) => {
      const loop = N > 2 && Math.hypot(pts[0][0] - pts[N - 1][0], pts[0][1] - pts[N - 1][1]) < .01;
      const prev = i ? pts[i - 1] : loop ? pts[N - 2] : null, next = i < N - 1 ? pts[i + 1] : loop ? pts[1] : null;
      const a = prev && norm(prev, p), b = next && norm(p, next), m = a && b ? [a[0] + b[0], a[1] + b[1]] : a || b, l = Math.hypot(m[0], m[1]) || 1, u = [m[0] / l, m[1] / l], k = a ? Math.max(.5, u[0] * a[0] + u[1] * a[1]) : 1;
      return [p[0] + u[0] * offset / k, p[1] + u[1] * offset / k];
    });
    let open = null;
    const close = () => { if (open) { ribbon(open, width, y, color, { kind: 'lit' }); open = null; } };
    for (let i = 1; i < N; i++) {
      const a = moved[i - 1], b = moved[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
      let t = 0;
      while (t < l - 1e-6) {
        const step = Math.min((on ? dash : gap) - acc, l - t, mask ? 1 : Infinity);
        const p = [a[0] + (b[0] - a[0]) * (t / l), a[1] + (b[1] - a[1]) * (t / l)], q = [a[0] + (b[0] - a[0]) * ((t + step) / l), a[1] + (b[1] - a[1]) * ((t + step) / l)];
        if (on && !(mask && mask([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]))) { if (!open) open = [p, q]; else if (t > 1e-6) open[open.length - 1] = q; else open.push(q); } else close();
        t += step; acc += step;
        if (acc >= (on ? dash : gap) - 1e-6) { acc = 0; on = !on; close(); }
      }
    }
    close();
  }
  const polyFill = (g, ring, y, color, uvScale = 0) => {
    const pts = ring.map(p => [p[0], y, p[1]]);
    const t = tri(pts.map((_, i) => i), pts);
    if (!t.length) return;
    g.polygon(pts, color, pts.map(() => [0, 1, 0]), t, g.uvs ? pts.map(p => [p[0] * uvScale, p[2] * uvScale]) : undefined);
    triangles += t.length;
  };

  // ---------- ground: drawn from the mapped shapes (antialiased, 1 m per texel) with a fine tiled grain on top:
  // lawns, park lawns, sidewalks and kerbs, every street (junctions merge cleanly), driveways, turning circles,
  // footpaths, car parks; the bay and inland water are cut out (the water shader shows through)
  const groundCanvas = document.createElement('canvas');
  {
    /* v110.101: the painted ground covers the district's own bounds (1 m a texel, as before); the long runway's strip
     * beyond them is a plain grass sheet, so the town's streets stay as sharp as they were */
    const own = [...data.outline, ...data.layout.airport.siteRing, ...data.layout.highway], gx0 = Math.floor(Math.min(...own.map(p => p[0])) - 40), gz0 = Math.floor(Math.min(...own.map(p => p[1])) - 40);
    const gw = Math.ceil(Math.max(...own.map(p => p[0])) + 40) - gx0, gh = Math.ceil(Math.max(...own.map(p => p[1])) + 40) - gz0;
    const gk = Math.min(1, 4096 / Math.max(gw, gh)); groundCanvas.width = Math.round(gw * gk); groundCanvas.height = Math.round(gh * gk);
    const g = groundCanvas.getContext('2d');
    g.setTransform(gk, 0, 0, gk, -gx0 * gk, -gz0 * gk);
    const path = rings => { g.beginPath(); for (const r of rings) { if (!r || r.length < 2) continue; g.moveTo(r[0][0], r[0][1]); for (let i = 1; i < r.length; i++) g.lineTo(r[i][0], r[i][1]); g.closePath(); } };
    const line = (pts, w, col, cap = 'round') => { if (pts.length < 2) return; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineWidth = w; g.strokeStyle = col; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(); };
    // land (mainland and islands), the relocated airport site
    g.fillStyle = '#5d8a49'; path([data.land, ...data.islands]); g.fill('evenodd');
    // parks and gardens
    for (const gr of data.greens) { const park = /park|garden|recreation|pitch|golf/.test(gr.t); g.fillStyle = park ? '#66994f' : '#61924c'; path([gr.p]); g.fill();
      if (!park) continue;   // v110.69: faint mown bands
      const xs = gr.p.map(p => p[0]), zs = gr.p.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), tall = z1 - z0;
      g.save(); g.clip(); g.fillStyle = 'rgba(190,220,130,.1)'; for (let x = x0 - tall * .4; x < x1; x += 14) { g.beginPath(); g.moveTo(x, z0); g.lineTo(x + 7, z0); g.lineTo(x + 7 + tall * .4, z1); g.lineTo(x + tall * .4, z1); g.closePath(); g.fill(); } g.restore(); }
    // car parks
    for (const pk of data.parking) { g.fillStyle = '#6c6f71'; path([pk.p]); g.fill(); g.strokeStyle = '#c9c5bb'; g.lineWidth = 1.2; g.stroke(); }
    // footpaths
    for (const pt of data.paths) line(pt.p, pt.c === 'cycleway' ? 2.4 : 1.9, '#d2c8b2');
    // sidewalks + kerbs + asphalt for every street; turning circles; driveways
    const STREET = r => r.c !== 'service' && r.c !== 'track';
    for (const r of data.roads) if (STREET(r)) line(r.p, r.w + 3.8, '#c8c3b8');
    for (const c of raster.culdesacs) { g.fillStyle = '#c8c3b8'; g.beginPath(); g.arc(c.x, c.z, c.r + 1.9, 0, Math.PI * 2); g.fill(); }
    for (const d of raster.driveways) line(d, 3, '#797f84', 'butt');
    for (const d of raster.accessLanes) line(d, 3.4, '#687179', 'butt');
    for (const r of data.roads) line(r.p, r.w + .5, STREET(r) ? '#c4c5c4' : '#596168');
    for (const c of raster.culdesacs) { g.fillStyle = '#e2ded5'; g.beginPath(); g.arc(c.x, c.z, c.r + .25, 0, Math.PI * 2); g.fill(); }
    for (const r of data.roads) line(r.p, r.w, r.c === 'service' ? '#424c55' : '#42494f');
    for (const c of raster.culdesacs) { g.fillStyle = '#505356'; g.beginPath(); g.arc(c.x, c.z, c.r, 0, Math.PI * 2); g.fill(); }
    // Regatta Park's dedicated dirt circuit uses its own surface mesh.
    // water: the bay (outside the coast) and inland water
    g.globalCompositeOperation = 'destination-out';
    for (const w of data.water) { path([w.p]); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#5d8a49'; path([data.layout.airport.siteRing]); g.fill();
    if (data.layout.airport.extension) { path([data.layout.airport.extension]); g.fill(); }
    const tex = canvasTexture(device, groundCanvas, 'Grove ground', { clamp: true, anisotropy: 8 });
    // tiled grain (blades, grit, stains) blended over the painted ground so it is sharp up close
    const grain = document.createElement('canvas'); grain.width = grain.height = 256;
    { const q = grain.getContext('2d'); q.fillStyle = '#808080'; q.fillRect(0, 0, 256, 256); let sd = 5; const r2 = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 9000; i++) { const v = Math.round(128 + (r2() - .5) * 42); q.fillStyle = `rgb(${v},${v},${v})`; const x = r2() * 256, y = r2() * 256; q.fillRect(x, y, 1 + r2() * 1.5, 1 + r2() * 2.5); }
      for (let i = 0; i < 40; i++) { const x = r2() * 256, y = r2() * 256, rr = 10 + r2() * 30, k = (r2() - .5) * 30; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
        const gr2 = q.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr); gr2.addColorStop(0, `rgba(${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${Math.abs(k) / 255})`); gr2.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = gr2; q.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2); } } }
    const m = new pc.StandardMaterial(); m.diffuseMap = tex; m.opacityMap = tex; m.opacityMapChannel = 'a'; m.alphaTest = .5;
    m.diffuseDetailMap = canvasTexture(device, grain, 'Ground grain'); m.diffuseDetailMapTiling = new pc.Vec2(gw / 3, gh / 3); m.diffuseDetailMode = 'overlay';
    m.gloss = .1; m.specular.set(.03, .03, .03); m.useSkybox = false; m.update();
    const geo = new Geometry(), X0 = gx0, Z0 = gz0, X1 = X0 + gw, Z1 = Z0 + gh, N = 24;
    if (data.layout.airport.extension) { const q = new Geometry(), pts = data.layout.airport.extension.map(([x, z]) => [x, -.03, z]), up = pts.map(() => [0, 1, 0]); q.polygon(pts, '#5d8a49', up); q.polygon([...pts].reverse(), '#5d8a49', up);
      attach(app, 'Runway strip ground', [[q.mesh(device), material(.05)]], root).render.receiveShadows = true; }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const ax = X0 + (X1 - X0) * i / N, bx = X0 + (X1 - X0) * (i + 1) / N, az = Z0 + (Z1 - Z0) * j / N, bz = Z0 + (Z1 - Z0) * (j + 1) / N;
      geo.polygon([[ax, 0, az], [ax, 0, bz], [bx, 0, bz], [bx, 0, az]], '#ffffff', [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
    }
    lift(geo, 8);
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
  /* v110.82: every mapped street is drawn as a real road (before, 391 of the 506 were only painted on the 1 m ground
   * picture). Streets are ranked: main streets first, then residential, then service lanes.
   *  - all the lines lie at one height (MARK), above every road surface, so no road covers another road's lines;
   *  - a street's lines stop where it meets a street that ranks above it, and run straight through the joins between
   *    pieces of the same street (grove-streets.mjs);
   *  - nothing of a street is drawn on I-95 itself;
   *  - where a street meets one that ranks above it, its approach side gets a give-way line (main streets) or a stop line. */
  const MARK = .07, WHITE = '#f2f2ee', YELLOW = '#e7c24a', EDGING = '#b9b5aa';
  const inLot = p => data.parking.some(k => { const q = k.p; let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [ax, az] = q[i], [bx, bz] = q[j]; if ((az > p[1]) !== (bz > p[1]) && p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax) c = !c; } return c; });
  const order = r => isMain(r) ? 0 : r.c === 'service' || r.c === 'track' || r.c === 'construction' ? 2 : 1;
  const streets = data.roads.map((r, index) => ({ r, index })).sort((a, b) => order(a.r) - order(b.r) || a.index - b.index);
  const majorCount = streets.filter(q => isMain(q.r)).length, rankOf = new Map(streets.map((q, rank) => [q.index, rank]));
  const joined = continuations(data.roads), sameStreet = streets.map(q => new Set([...joined[q.index]].map(i => rankOf.get(i))));
  const segGrid = new Map(), G2 = 25, gk = (x, z) => Math.floor(x / G2) + ',' + Math.floor(z / G2);
  const addSegs = (pts, w, rank) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], seg = { a, b, w, rank };
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10) + 1; const keys = new Set();
    for (let k = 0; k <= n; k++) keys.add(gk(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n));
    for (const key of keys) { if (!segGrid.has(key)) segGrid.set(key, []); segGrid.get(key).push(seg); } } };
  const segDist = (p, s2) => { const dx = s2.b[0] - s2.a[0], dz = s2.b[1] - s2.a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - s2.a[0]) * dx + (p[1] - s2.a[1]) * dz) / l2)); return Math.hypot(s2.a[0] + dx * t - p[0], s2.a[1] + dz * t - p[1]); };
  const nearSegs = function* (p) { const cx = Math.floor(p[0] / G2), cz = Math.floor(p[1] / G2); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) yield* segGrid.get((cx + dx) + ',' + (cz + dz)) || []; };
  streets.forEach((q, rank) => addSegs(q.r.p, q.r.w, rank));
  // a ramp that lies along a main street (Grand Avenue) uses that street's own lines
  const ramps = design.i95.ramps.map(j => ({ ...j, along: j.dense.filter(p => { for (const s2 of nearSegs(p)) if (s2.rank < majorCount && segDist(p, s2) < 2.5) return true; return false; }).length > j.dense.length * .6 }));
  for (const j of ramps) if (!j.along) addSegs(j.dense, 9, -1);
  addSegs(design.i95.dense, design.i95.width, -2);
  const on95 = (p, reach = 12.6) => { for (const s2 of nearSegs(p)) if (s2.rank === -2 && segDist(p, s2) < reach) return true; return false; };
  const paved = (poly, p) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > p[1]) !== (bz > p[1]) && p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax) c = !c; } return c; };
  // (I-95 masks out to the far face of its wall, 12.9 + 0.32 m, plus 0.5 m: no street line touches the barrier)
  const maskFor = (w, rank) => p => {
    for (const s2 of nearSegs(p)) {
      if (s2.rank === rank || (rank >= 0 && sameStreet[rank].has(s2.rank))) continue;
      const above = s2.rank < 0 ? s2.rank < rank : rank < 0 ? s2.rank < majorCount
        : rank < majorCount ? s2.rank < majorCount && (s2.w > w || (s2.w === w && s2.rank < rank)) : s2.rank < rank;
      if (above && segDist(p, s2) < (s2.rank === -2 ? 13.75 : s2.w / 2 + .3)) return s2.rank === -2 ? 'i95' : 'road';
    }
    return false; };
  // edges and edge lines also stop at any street that joins from the side, at turning circles and in the I-95 entrances
  const edgeMask = (mask, rank) => p => {
    if (mask(p)) return true;
    for (const s2 of nearSegs(p)) if (s2.rank !== rank && !(rank >= 0 && sameStreet[rank].has(s2.rank)) && segDist(p, s2) < s2.w / 2 + .1) return true;
    return raster.culdesacs.some(c => Math.hypot(c.x - p[0], c.z - p[1]) < c.r + .3) || design.i95.mouths.some(m => Math.hypot(m.at[0] - p[0], m.at[1] - p[1]) < 60 && m.polys.some(q => paved(q, p))); };
  // the parts of a line that may be drawn: cut every half metre only where something has to be left out
  const pieces = (pts, keep) => {
    const all = []; let run = [], whole = true;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .5));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) { const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
        if (keep(p)) { if (k === 0 || k === n || !run.length) run.push(p); else run.tail = p; if (k === 0 || k === n) run.tail = null; }
        else { whole = false; if (run.tail) run.push(run.tail); if (run.length > 1) all.push([...run]); run = []; } }
    }
    if (run.length > 1) all.push([...run]);
    return whole ? [pts] : all;
  };
  const solid = (pts, w, color, off, mask) => dashes(pts, w, MARK, color, 1e9, 0, off, mask);
  // a line across the side of the street that drives towards `dir`, at a point on its middle (all of a one-way street)
  const approach = (at, dir, w, oneway, kind) => {
    const r = [-dir[1], dir[0]], from = oneway ? -w / 2 + .3 : .25, to = w / 2 - .3, P = (k, f = 0) => [at[0] + r[0] * k + dir[0] * f, at[1] + r[1] * k + dir[1] * f];
    if (kind === 'stop') ribbon([P(from), P(to)], .45, MARK, WHITE, { kind: 'lit' });
    else for (let k = from; k < to; k += .9) ribbon([P(k), P(Math.min(to, k + .55))], .3, MARK, WHITE, { kind: 'lit' });
  };
  const atSignal = p => lights.some(l => Math.hypot(l.x - p[0], l.z - p[1]) < 28);
  const litAt = (x, z) => chunkOf(x, z).lit, pointY = new Map(), pointKey = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);   // the drawn height of the road at each of its points
  const roadStats = { streets: 0, approaches: 0 };
  streets.forEach(({ r }, rank) => {
    if (r.p.length < 2) return;
    const main = rank < majorCount, y = main ? .03 + (rank % 24) * .0012 : order(r) === 1 ? .022 + (rank % 6) * .001 : .014 + (rank % 7) * .001, mask = maskFor(r.w, rank), edges = edgeMask(mask, rank);
    const keep = p => { if (on95(p)) return false; if (main) return true; const c = raster.at(p[0], p[1]); return c !== S.OUT && c !== S.WATER; };
    const drawn = pieces(r.p, keep); if (drawn.length) roadStats.streets++;
    for (const part of drawn) ribbon(part, r.w, y, '#ffffff', { kind: 'road' });
    for (const p of r.p) pointY.set(pointKey(p), Math.max(y, pointY.get(pointKey(p)) || 0));
    for (const part of drawn) {
      if (r.w >= 3.4) triangles += roadDetails(litAt, part, r.w, y, rank, p => !!mask(p));   // v110.69: covers and repaired patches
      if (main) {
        if (r.w >= 9 && !r.o) { solid(part, .12, YELLOW, .14, mask); solid(part, .12, YELLOW, -.14, mask); }
        else if (r.o && r.w >= 6.5) dashes(part, .12, MARK, WHITE, 3, 6, 0, mask);
        else if (!r.o) dashes(part, .11, MARK, YELLOW, 3, 5, 0, mask);
        if (!r.o && r.w >= 12.8) for (const sd of [-1, 1]) dashes(part, .12, MARK, WHITE, 3, 6, sd * r.w / 4, mask);   // two lanes each way (grove-traffic lanesOf)
        if (r.w >= 9) for (const sd of [1, -1]) solid(part, .14, WHITE, sd * (r.w / 2 - .35), edges);
      } else {
        // v110.83: the small roads have the same markings as the main ones: a centre line, edge lines and, on one-way
        // streets, arrows. The concrete gutter strip runs along the foot of the curb.
        const circle = p => raster.culdesacs.some(c => Math.hypot(c.x - p[0], c.z - p[1]) < c.r + 1), off = r.w / 2 - .52;
        // v110.84: an aisle inside a car park has no road lines, only the stalls on either side
        const mid = part[Math.floor(part.length / 2)], mid2 = part.length > 1 ? [(part[0][0] + part[1][0]) / 2, (part[0][1] + part[1][1]) / 2] : mid;
        if (r.c === 'service' && (inLot(mid) || inLot(mid2))) continue;
        if (!r.o && r.w >= 4.2) dashes(part, .1, MARK, YELLOW, 3, 6, 0, p => mask(p) || circle(p));
        for (const sd of [1, -1]) { solid(part, .28, EDGING, sd * (r.w / 2 - .16), edges); solid(part, .1, WHITE, sd * off, edges); }
        if (r.o) along(part, 38, 12, (x, z, fx, fz) => {
          const P = (u, v) => [x + fx * u - fz * v, MARK, z + fz * u + fx * v];
          if ([-1.6, 0, 1.6].some(u => mask([x + fx * u, z + fz * u]))) return;
          const up = [0, 1, 0], g = litAt(x, z); g.polygon([P(-1.5, -.08), P(-1.5, .08), P(.4, .08), P(.4, -.08)], WHITE, [up, up, up, up]); g.polygon([P(.4, -.42), P(.4, .42), P(1.6, 0)], WHITE, [up, up, up]); triangles += 3;
        });
      }
    }
    // each end that meets a street ranking above it: walk in from the end to the first open metre
    for (const end of [0, 1]) {
      const pts = end ? [...r.p].reverse() : r.p; if (mask(pts[0]) !== 'road' || atSignal(pts[0]) || (r.o && !end)) continue;   // a one-way street starts here: nothing arrives
      let walked = 0, found = null;
      for (let i = 1; i < pts.length && walked < 40 && !found; i++) {
        const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = 0; t <= l; t += .5) { const q = [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]; if (!mask(q)) { found = { q, d: [(a[0] - b[0]) / l, (a[1] - b[1]) / l] }; break; } }
        walked += l;
      }
      if (found && keep(found.q)) { roadStats.approaches++; approach([found.q[0] - found.d[0] * .5, found.q[1] - found.d[1] * .5], found.d, r.w, r.o, main ? 'give' : 'stop'); }
    }
  });
  // turning circles: the road surface, its gutter and its edge line
  for (const c of raster.culdesacs) {
    const ring = circleRing(c), g = chunkOf(c.x, c.z), joins = p => { for (const s2 of nearSegs(p)) if (segDist(p, s2) < s2.w / 2 + .1) return true; return false; };
    polyFill(g.road, ring.slice(0, -1), .0125, '#ffffff', .25);
    const inset = k => ring.map(p => [c.x + (p[0] - c.x) * (1 - k / c.r), c.z + (p[1] - c.z) * (1 - k / c.r)]);
    solid(inset(.16), .28, EDGING, 0, joins); solid(inset(.52), .1, WHITE, 0, joins);
  }
  // v110.82: the I-95 entrances. Paved corners, a give-way line for drivers joining, and barricades on the streets that stop at the wall
  for (const m of design.i95.mouths) {
    for (const q of m.polys) polyFill(chunkOf(m.at[0], m.at[1]).road, q, m.kind === 'street' ? .0605 : .0485, m.kind === 'street' ? '#ffffff' : '#d9d9d6', .25);
    const d = [-m.u[0], -m.u[1]], across = Math.max(.3, Math.abs(d[0] * m.n[0] + d[1] * m.n[1])), back = Math.min(16, 1.4 / across + m.w / 2 * Math.sqrt(1 - across * across) / across);
    if (!m.oneway || (m.line.at(-1)[0] - m.line[0][0]) * d[0] + (m.line.at(-1)[1] - m.line[0][1]) * d[1] > 0) approach([m.at[0] - d[0] * back, m.at[1] - d[1] * back], d, m.w, m.oneway, 'give');
  }
  for (const e of design.i95.deadEnds) {
    const across = Math.max(.35, Math.abs(e.u[0] * e.n[0] + e.u[1] * e.n[1])), half = Math.min(9, e.w / 2 / across), hb = Math.atan2(-e.t[1], e.t[0]), g = chunkOf(e.at[0], e.at[1]);
    // two rows of chevron boards on top of the wall itself, so they add nothing new to hit
    const n = Math.max(4, Math.round(half * 2 / .6));
    for (const [yb, ph] of [[.9, 0], [1.5, 1]]) for (let k = 0; k < n; k++) { const t = -half + (k + .5) * 2 * half / n, col = (k + ph) % 2 ? '#f4f2ec' : '#c8202f';
      g.lit.box(e.at[0] + e.t[0] * t, yb, e.at[1] + e.t[1] * t, 2 * half / n - .04, .52, .05, col, col, hb); }
    for (const t of [-half, half]) { g.lit.box(e.at[0] + e.t[0] * t, .8, e.at[1] + e.t[1] * t, .09, 1.34, .09, '#9aa0a5', '#9aa0a5', hb); g.glow.box(e.at[0] + e.t[0] * t, 2.16, e.at[1] + e.t[1] * t, .2, .2, .2, '#ffb43a'); }
    const back = Math.min(12, 1.6 / across + e.w / 2 * Math.sqrt(1 - across * across) / across), q = [e.at[0] + e.u[0] * back, e.at[1] + e.u[1] * back];
    ribbon([[q[0] - e.u[1] * (e.w / 2 - .3), q[1] + e.u[0] * (e.w / 2 - .3)], [q[0] + e.u[1] * (e.w / 2 - .3), q[1] - e.u[0] * (e.w / 2 - .3)]], .45, MARK, WHITE, { kind: 'lit' });
    triangles += 80;
  }
  // v110.39: raised sidewalks and kerbs on the main streets (grove-relief.mjs): the same runs the suspension drives on.
  // Sidewalk top 0.13 m over the road, a lighter kerb-top strip with a bevelled face to the road, an outer face to
  // the verge, and each end ramps down over 0.6 m (a curb cut at every junction, driveway and access lane).
  const relief = buildRelief(data, design, raster);
  // v110.83: the parking bays: flush paving with white lines round three sides, open to the road
  for (const q of relief.bays) {
    const f = [q.b[0] - q.a[0], q.b[1] - q.a[1]], l = Math.hypot(...f), u = [f[0] / l, f[1] / l], P = (t, v) => [q.a[0] + u[0] * t + q.out[0] * v, q.a[1] + u[1] * t + q.out[1] * v];
    polyFill(chunkOf(q.x, q.z).road, [P(0, -.05), P(l, -.05), P(l, BAY.depth), P(0, BAY.depth)], .0115, '#d6d6d2', .25);
    ribbon([P(.08, .1), P(.08, BAY.depth - .08), P(l - .08, BAY.depth - .08), P(l - .08, .1)], .1, MARK, WHITE, { kind: 'lit' });
  }
  // v110.84: the stalls in every car park, white side lines from the aisle edge, nose-in (grove-lots.mjs)
  const stalls = lotStalls(data, raster);
  for (const q of stalls) {
    const P = (t, o) => [q.a[0] + q.f[0] * t + q.out[0] * o, q.a[1] + q.f[1] * t + q.out[1] * o];
    for (const t of [.05, STALL.w - .05]) ribbon([P(t, .15), P(t, STALL.d)], .1, MARK, WHITE, { kind: 'lit' });
    ribbon([P(.05, STALL.d - .05), P(STALL.w - .05, STALL.d - .05)], .1, MARK, WHITE, { kind: 'lit' });
  }
  const props = makePropColliders();   // posts, legs and bollards the raster cannot hold (grove-colliders.mjs)
  {
    const Y0 = .034, top = Y0 + RELIEF.kerb, inner = RELIEF.bevel, cut = .6;
    const P = (run, s, lat, y) => [run.a[0] + run.fx * s + run.rx * lat * run.side, y, run.a[1] + run.fz * s + run.rz * lat * run.side];
    for (const run of relief.runs) {
      const g = chunkOf(run.a[0] + run.fx * (run.s0 + run.s1) / 2, run.a[1] + run.fz * (run.s0 + run.s1) / 2).lit;
      const i0 = run.w / 2, i1 = i0 + inner, k1 = i0 + Math.min(.28, run.walk * .7), o = i0 + run.walk;
      const up = [0, 1, 0], toRoad = [-run.rx * run.side, 0, -run.rz * run.side], out = [run.rx * run.side, 0, run.rz * run.side];
      const quad = (pts, n, col) => { g.polygon(pts, col, [n, n, n, n]); triangles += 2; };
      // the ends at each distance from the road (v110.82: mitred at a bend), and where the full height starts and stops
      const lo = lat => runSpan(run, lat)[0], hi = lat => runSpan(run, lat)[1], a0 = lat => lo(lat) + (run.j0 ? 0 : cut), a1 = lat => Math.max(a0(lat) + .05, hi(lat) - (run.j1 ? 0 : cut));
      // tops: kerb strip and sidewalk, full height between the ramps
      quad([P(run, a0(i1), i1, top), P(run, a0(k1), k1, top), P(run, a1(k1), k1, top), P(run, a1(i1), i1, top)], up, '#e6e2d9');
      quad([P(run, a0(k1), k1, top), P(run, a0(o), o, top), P(run, a1(o), o, top), P(run, a1(k1), k1, top)], up, '#c9c4b8');
      // the ramps down at both ends (curb cuts), but not where the next piece carries on
      if (!run.j0) quad([P(run, lo(i1), i1, Y0 + .004), P(run, lo(o), o, Y0 + .004), P(run, a0(o), o, top), P(run, a0(i1), i1, top)], up, '#c3beb2');
      if (!run.j1) quad([P(run, a1(i1), i1, top), P(run, a1(o), o, top), P(run, hi(o), o, Y0 + .004), P(run, hi(i1), i1, Y0 + .004)], up, '#c3beb2');
      // the kerb face (bevelled) toward the road, and the outer face toward the verge
      quad([P(run, a0(i0), i0, Y0), P(run, a0(i1), i1, top), P(run, a1(i1), i1, top), P(run, a1(i0), i0, Y0)], toRoad, '#aaa497');
      quad([P(run, a0(o), o, top), P(run, a0(o), o, Y0), P(run, a1(o), o, Y0), P(run, a1(o), o, top)], out, '#9f998c');
      triangles += walkDetails(g, run, { top, walk: run.walk, gutter: run.w >= 9 ? (pointY.get(pointKey(run.a)) ?? .0576) + .004 : MARK + .002 });   // v110.69: joints and drains
    }
  }

  // I-95: concrete, three lanes each way, double yellow median, solid edge lines; ramps
  {
    const hw = design.i95.dense, W = design.i95.width;   // same curve as the raster and the barriers
    ribbon(hw, W, .045, '#d9d9d6', { kind: 'road' });
    for (const o of [-.3, .3]) dashes(hw, .15, MARK, '#e7c24a', 1e9, 0, o);
    for (const s of [-1, 1]) {
      // the edge line becomes short dashes across each entrance
      const gate = p => design.i95.mouths.some(m => Math.hypot(m.at[0] - p[0], m.at[1] - p[1]) < 60 && m.edge.some((q, k) => k && segDist(p, { a: m.edge[k - 1], b: q }) < 2.2));
      dashes(hw, .18, MARK, '#f4f4f0', 1e9, 0, s * (W / 2 - .6), gate);
      dashes(hw, .18, MARK, '#f4f4f0', .9, 1.8, s * (W / 2 - .6), p => !gate(p));
      for (const k of [1, 2]) dashes(hw, .14, MARK, '#f4f4f0', 3, 9, s * (.9 + k * 3.65));
    }
    // ramps: the same curve the car drives on, drawn up to the carriageway, with their own lines
    for (const j of ramps) for (const part of pieces(j.dense, p => !on95(p))) {
      if (!j.along) ribbon(part, 9, .0475, '#d9d9d6', { kind: 'road' });
      if (j.along) continue;
      const mask = maskFor(9, -1), edges = edgeMask(mask, -1);
      for (const o of [-.14, .14]) solid(part, .12, YELLOW, o, mask);
      for (const o of [-1, 1]) solid(part, .14, WHITE, o * 4.15, edges);
    }
    // jersey barriers (both sides of I-95 and the closures: design.barriers, the same lines the raster makes solid)
    const jersey = b => { for (let i = 1; i < b.length; i++) {
      const a = b[i - 1], c = b[i], c2 = chunkOf(a[0], a[1]);
      c2.lit.loft([0, Math.hypot(c[0] - a[0], c[1] - a[1])], [[.32, .12, 0, .82], [.32, .12, 0, .82]], '#b9b8b1', '#c9c8c1', (x, y, z) => {
        const h = headingOf(a, c); return [a[0] + Math.cos(h) * x + Math.sin(h) * z, y, a[1] - Math.sin(h) * x + Math.cos(h) * z];
      });
      triangles += 10;
    } };
    for (const b of design.barriers) jersey(b);
    triangles += i95Beyond(hw, W);
  }
  /* ---------- I-95 beyond the playable district (drawn only; the wall and the map edge keep the car out):
   * the motorway carries on 900 m past both ends, closed by barricades across every lane; east of the outer wall a
   * strip of city: ground, a frontage street with streetlights, utility poles and wires, palms and shrubs, cross
   * streets and two rows of buildings. Nothing here is placed inside the district outline or the airport site. */
  function i95Beyond(hw, W) {
    let tris = 0;
    const offsetLine = (pts, d) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], h = headingOf(a, b); return [p[0] - Math.cos(h) * d, p[1] + Math.sin(h) * d]; });   // + = ribbon normal (left of travel)
    const pip = (poly, p) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > p[1]) !== (bz > p[1]) && p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax) c = !c; } return c; };
    const blocked = p => pip(data.outline, p) || pip(data.layout.airport.siteRing, p);
    const R = rnd(4242);
    // the continuations: carriageway, markings, walls on both sides, lights
    for (const ext of [design.i95.extN, design.i95.extS]) {
      ribbon(ext, W, .045, '#d9d9d6', { kind: 'road' });
      for (const o of [-.3, .3]) dashes(ext, .15, .055, '#e7c24a', 1e9, 0, o);
      for (const sd of [-1, 1]) { dashes(ext, .18, .055, '#f4f4f0', 1e9, 0, sd * (W / 2 - .6)); for (const k of [1, 2]) dashes(ext, .14, .055, '#f4f4f0', 3, 9, sd * (.9 + k * 3.65)); }
      for (const sd of [-1, 1]) jerseyLine(offsetLine(ext, sd * 12.9));
    }
    function jerseyLine(b) { for (let i = 1; i < b.length; i++) { const a = b[i - 1], c = b[i], c2 = chunkOf(a[0], a[1]);
      c2.lit.loft([0, Math.hypot(c[0] - a[0], c[1] - a[1])], [[.32, .12, 0, .82], [.32, .12, 0, .82]], '#b9b8b1', '#c9c8c1', (x, y, z) => { const h = headingOf(a, c); return [a[0] + Math.cos(h) * x + Math.sin(h) * z, y, a[1] - Math.sin(h) * x + Math.cos(h) * z]; }); tris += 10; } }
    // barricades: jersey row (solid, in design.barriers for the north one; the south closing line already was),
    // Type III boards in orange and white, posts, amber lamps, a ROAD CLOSED panel facing the approach, cones
    for (const cl of design.i95.closures) {
      const [a, b] = cl.line, nx = (b[0] - a[0]) / 26.4, nz = (b[1] - a[1]) / 26.4, c2 = chunkOf(...cl.p);
      // the approach comes from the district: towards the closure along +u for north (extN runs outwards), same for south
      const u = [Math.sin(cl.h), Math.cos(cl.h)], back = [cl.p[0] - u[0] * 1.2, cl.p[1] - u[1] * 1.2];
      for (let k = 0; k < 26; k++) {
        const t = -13 + k + .5, x = back[0] + nx * t, z = back[1] + nz * t;
        for (const [y, ph] of [[1.05, 0], [1.45, 1], [1.85, 0]]) c2.lit.box(x, y, z, .98, .26, .06, (k + ph) % 2 ? '#f4f2ec' : '#e8641e', (k + ph) % 2 ? '#f4f2ec' : '#e8641e', cl.h);
        if (k % 4 === 0) { c2.lit.box(x, 0, z, .1, 2.05, .1, '#e8e6e0', '#e8e6e0', cl.h); c2.glow.box(x, 2.08, z, .22, .22, .22, '#ffb43a'); }
        tris += 40;
      }
      // ROAD CLOSED panel over the middle lanes
      const g = new Geometry(), w = 10, h = 2.6, cx = back[0] - u[0] * .1, cz = back[1] - u[1] * .1, P = (s2, y) => [cx + nx * s2, y, cz + nz * s2], nn = [-u[0], 0, -u[1]];
      g.polygon([P(w / 2, 2.4), P(-w / 2, 2.4), P(-w / 2, 2.4 + h), P(w / 2, 2.4 + h)], '#ffffff', [nn, nn, nn, nn]);
      lift(g, 0); attach(app, 'Closure sign ' + cl.id, [[g.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), unlitTextured(canvasTexture(device, textCanvas(['ROAD CLOSED', cl.label], { w: 640, h: 166, bg: '#e8641e', border: '#ffffff' }), 'Road closed ' + cl.id))]], root);
      for (const s2 of [-w / 2 - .2, w / 2 + .2]) c2.lit.box(cx + nx * s2, 0, cz + nz * s2, .14, 5.05, .14, '#9aa0a5', '#9aa0a5', cl.h);
      // a taper of cones across the lanes before it, and a ROAD CLOSED AHEAD panel on the shoulder 160 m out
      for (let k = 0; k < 14; k++) { const t = -11 + k * 1.7, d = 14 + k * 3.2, x = cl.p[0] - u[0] * d + nx * t, z = cl.p[1] - u[1] * d + nz * t;
        tris += cone(c2.lit, x, z); }
      const ap = [cl.p[0] - u[0] * 160 + nx * 11.5, cl.p[1] - u[1] * 160 + nz * 11.5], g2 = new Geometry(), P2 = (s2, y) => [ap[0] + nx * s2, y, ap[1] + nz * s2];
      g2.polygon([P2(2.2, 2.2), P2(-2.2, 2.2), P2(-2.2, 4.4), P2(2.2, 4.4)], '#ffffff', [nn, nn, nn, nn]);
      lift(g2, 0); attach(app, 'Closure ahead ' + cl.id, [[g2.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), unlitTextured(canvasTexture(device, textCanvas(['ROAD CLOSED', 'AHEAD'], { w: 400, h: 200, bg: '#e8641e', border: '#202020', fg: '#202020' }), 'Closed ahead ' + cl.id))]], root);
      chunkOf(...ap).lit.box(ap[0], 0, ap[1], .12, 2.2, .12, '#9aa0a5', '#9aa0a5', cl.h);
      tris += 20;
    }
    // the city strip: along the outer side of the playable stretch, and both sides of the continuations
    const strips = [[hw, design.i95.inner], [design.i95.extN, 1], [design.i95.extN, -1], [design.i95.extS, 1], [design.i95.extS, -1]];
    for (const [line, sd] of strips) {
      const off = d => offsetLine(line, sd * d);
      // ground: from the wall out to 261 m, only where it is outside the district (segment by segment)
      for (let i = 1; i < line.length; i++) {
        const seg = [line[i - 1], line[i]], mid = off(20).slice(i - 1, i + 1);
        if (blocked(mid[0]) || blocked(mid[1])) continue;
        ribbon(seg, 248, .012, '#5f8b4b', { kind: 'lit', offset: sd * 137 });   // 13-261 m: from the wall's foot
      }
      // frontage street 42 m out with kerbs, centre line and streetlights; utility poles 28 m out
      const front = off(42), poles = off(27);
      const runs = []; let run = [];
      for (let i = 0; i < front.length; i++) { if (blocked(front[i]) || blocked(off(18)[i])) { if (run.length > 1) runs.push(run); run = []; } else run.push(front[i]); }
      if (run.length > 1) runs.push(run);
      for (const r of runs) {
        ribbon(r, 12, .022, '#c8c3b8', { kind: 'lit' }); ribbon(r, 9, .03, '#ffffff', { kind: 'road' }); dashes(r, .12, .04, '#e7c24a', 3, 5);
        for (let i = 0; i < r.length; i += 8) { const p = r[i], q = r[Math.min(r.length - 1, i + 1)], h = headingOf(p, q), lx = p[0] + Math.cos(h) * 5.6 * sd, lz = p[1] - Math.sin(h) * 5.6 * sd, c2 = chunkOf(lx, lz);
          tris += roadLamp(c2.lit, c2.glow, lx, lz, { H: 8, reach: 2, dx: -Math.cos(h) * sd, dz: Math.sin(h) * sd, radius: .09 }); }
      }
      let lastPole = null;
      for (let i = 0; i < poles.length; i += 7) {
        const p = poles[i]; if (blocked(p)) { lastPole = null; continue; }
        const c2 = chunkOf(...p), h = headingOf(line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]);
        c2.lit.beam([p[0], 0, p[1]], [p[0], 11, p[1]], .14, '#6e5a44', 6); c2.lit.box(p[0], 10.2, p[1], 2.4, .14, .14, '#6e5a44', '#6e5a44', h); tris += 22;
        if (lastPole) for (const k of [-1, 0, 1]) { const ox = Math.cos(h) * k, oz = -Math.sin(h) * k; c2.lit.beam([lastPole[0] + ox, 10.35, lastPole[1] + oz], [p[0] + ox, 10.35, p[1] + oz], .015, '#262626', 3); tris += 6; }
        lastPole = p;
        // palms and shrubs between the poles and the frontage street
        if (R() < .6) { const q = off(33 + R() * 4)[i]; if (!blocked(q)) { const H2 = 7 + R() * 4; tris += roadPalm(c2.lit, q[0], q[1], H2, i); } }
        if (R() < .5) { const q = off(22 + R() * 3)[i]; if (!blocked(q)) { c2.lit.ellipsoid(q[0], .7, q[1], 1.6, .9, 1.6, '#4f8a45', 6, 3); tris += 30; } }
      }
      // two rows of buildings (shops and houses in front, offices and condos behind) and a cross street every ~230 m
      for (let i = 4; i < line.length - 4; i += 9) {
        const a = line[i - 1], b = line[i + 1], h = headingOf(a, b), u = [Math.sin(h), Math.cos(h)], n = [-Math.cos(h) * sd, Math.sin(h) * sd];
        if (i % 38 < 9) {   // cross street
          const p0 = [line[i][0] + n[0] * 46, line[i][1] + n[1] * 46], p1 = [line[i][0] + n[0] * 255, line[i][1] + n[1] * 255];
          if (!blocked(p0) && !blocked(p1)) { ribbon([p0, p1], 11, .021, '#c8c3b8', { kind: 'lit' }); ribbon([p0, p1], 8, .029, '#ffffff', { kind: 'road' }); }
          continue;
        }
        for (const [d0, d1, tall] of [[62, 110, false], [130, 240, true]]) {
          const w = 16 + R() * 18, dep = 14 + R() * (tall ? 26 : 16), d = d0 + dep / 2 + R() * Math.max(0, d1 - d0 - dep), c = [line[i][0] + n[0] * d, line[i][1] + n[1] * d];
          const ring = [[-w / 2, -dep / 2], [w / 2, -dep / 2], [w / 2, dep / 2], [-w / 2, dep / 2]].map(([x, z]) => [c[0] + u[0] * x + n[0] * z, c[1] + u[1] * x + n[1] * z]);
          if (ring.some(blocked) || blocked(c)) continue;
          const roll = R(), kind = tall ? (roll < .55 ? 'condo' : 'office') : roll < .45 ? 'shop' : roll < .75 ? 'deco' : 'villa';
          const H = tall ? 18 + R() * (R() < .3 ? 60 : 24) : kind === 'villa' ? 6 : 4 + R() * 8, c2 = chunkOf(...c);
          tris += addBuilding({ wall: c2.bldg, trim: c2.lit, rail: c2.rail, tri }, ring, { h: H, kind, seed: Math.floor(R() * 1e9), faces: () => !tall });
        }
      }
    }
    return tris;
  }

  // ---------- airport
  const A = data.layout.airport;
  {
    polyFill(chunkOf(...A.apron[0]).lit, A.apron, .02, '#9a9d98');
    polyFill(chunkOf(...A.cargoApron[0]).lit, A.cargoApron, .02, '#9a9d98');
    polyFill(chunkOf(...A.parking[0]).lit, A.parking, .03, '#55595b');
    for (const r of A.runways) {
      const pts = [r.from, r.to], len = Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]);
      ribbon(pts, r.width + 6, .035, '#7c807c', { kind: 'lit' });
      ribbon(pts, r.width, .075, '#ffffff', { kind: 'road', uvScale: .08 });
      const h = headingOf(r.from, r.to), ux = Math.sin(h), uz = Math.cos(h), at = t => [r.from[0] + ux * t, r.from[1] + uz * t];
      dashes([at(40), at(len - 40)], .9, .095, '#f2f2ee', 18, 14);
      for (const s of [-1, 1]) dashes(pts, .45, .095, '#f2f2ee', 1e9, 0, s * (r.width / 2 - .6));
      for (const [t0, dir] of [[6, 1], [len - 6, -1]]) for (let k = -3; k <= 3; k++) if (k) dashes([at(t0), at(t0 + dir * 22)], .9, .095, '#f2f2ee', 1e9, 0, k * (r.width / 8.5));
      // runway designators
      r.ends.forEach((label, i) => {
        const tex = canvasTexture(device, textCanvas(label, { w: 256, h: 256, bg: 'rgba(0,0,0,0)', border: null, font: 'bold 150px system-ui, sans-serif' }), 'Runway ' + label);
        const p = at(i ? len - 40 : 40), g2 = new Geometry(), w2 = r.width * .7;
        const yaw = h + (i ? Math.PI : 0), cx = Math.cos(yaw), cz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
        const P = (a, b) => [p[0] + cx * a + fx * b, .1, p[1] + cz * a + fz * b];
        g2.polygon([P(-w2 / 2, 0), P(w2 / 2, 0), P(w2 / 2, w2), P(-w2 / 2, w2)], '#ffffff', null, null);
        lift(g2, 0); const e = attach(app, 'Runway ' + label, [[g2.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), unlitTextured(tex, { alpha: true })]], root);
        void e;
      });
      // edge lights
      for (let t = 0; t <= len; t += 30) for (const s of [-1, 1]) {
        const q = at(t), c2 = chunkOf(q[0], q[1]);
        c2.glow.box(q[0] + Math.cos(h) * s * (r.width / 2 + 1.5), .05, q[1] - Math.sin(h) * s * (r.width / 2 + 1.5), .25, .25, .25, '#fff2c0');
      }
    }
    for (const t of A.taxiways) { ribbon(t, 9, .055, '#ffffff', { kind: 'road', uvScale: .1 }); dashes(t, .2, .068, '#e7c24a', 1e9, 0); }
    for (const rd of [A.terminalRoad, A.highwayRoad]) { ribbon(rd, 9, .035, '#ffffff', { kind: 'road' }); dashes(rd, .12, .042, '#f2f2ee', 3, 6); }
    // terminal, concourses, hangars, tower
    const boxRing = (ring, h, wall, kind) => {
      const c2 = chunkOf(...ring[0]);
      triangles += addBuilding({ wall: c2.bldg, trim: c2.lit, rail: c2.rail, tri }, ring, { h, kind, seed: hash(ring.join()), wall });
    };
    boxRing(A.terminal, 16.5, '#e4e8e4', 'office');
    for (const hg of A.hangars) boxRing(hg, 14.4, '#c9ccc6', 'deco');
    for (const c of A.concourses) {
      for (let i = 1; i < c.roof.length; i++) {
        const a = c.roof[i - 1], b = c.roof[i], h = headingOf(a, b), nx = Math.cos(h) * 5, nz = -Math.sin(h) * 5;
        boxRing([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], 9.9, '#e4e8e4', 'office');
      }
    }
    // parked jets on their stands (grove-design.mjs: nose-in or angled, wholly on the apron, clear of the concourses)
    for (const j of design.jets) jet(chunkOf(j.x, j.z), j.x, j.z, j.seed, j.h, j.k);
    {
      const tc = A.terminal.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4], [0, 0]), t = [tc[0] - 70, tc[1] + 20], c2 = chunkOf(...t);
      triangles += controlTower(c2, t[0], t[1]);   // v110.75; it was never solid before
      props.add(t[0], t[1], TOWER.radius, TOWER.height, 'control tower');
    }
  }
  function jet(c2, x, z, seed, h, k = 1) {
    const fx = Math.sin(h), fz = Math.cos(h), sx = Math.cos(h), sz = -Math.sin(h);
    const P = (a, b, y) => [x + (fx * a + sx * b) * k, y * k, z + (fz * a + sz * b) * k];
    const livery = ['#e7ecee', '#e7ecee', '#f2f3f2'][seed % 3], tail = ['#c03a3a', '#244c8a', '#1f6d5c', '#e09a2a', '#5a5aa8', '#c03a3a'][seed];
    triangles += airliner(c2, (a, b, y) => P(a, b, y), { body: livery, tail });   // v110.75 (grove-fixtures.mjs)
  }

  // ---------- buildings (v109 Miami style on the mapped footprints, grove-buildings.mjs)
  const trackNear = (x, z) => design.track.center.some(p => Math.hypot(p[0] - x, p[1] - z) < 9) || design.track.entry.some(p => Math.hypot(p[0] - x, p[1] - z) < 7);
  const streetSide = (x, z, nx, nz) => { for (const d of [4, 7, 10]) { const c = raster.at(x + nx * d, z + nz * d); if (c === S.ROAD) return true; if (c === S.BUILDING) return false; } return false; };
  const kinds = {};
  const ringById = new Map(data.buildings.map(b => [b.id, b.p[0][0] === b.p.at(-1)[0] && b.p[0][1] === b.p.at(-1)[1] ? b.p.slice(0, -1) : b.p]));
  for (const b of data.buildings) {
    const ring = b.p[0][0] === b.p.at(-1)[0] && b.p[0][1] === b.p.at(-1)[1] ? b.p.slice(0, -1) : b.p;
    if (ring.length < 3 || b.skip) continue;
    const c = ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length], [0, 0]);
    if (trackNear(c[0], c[1])) continue;
    let area = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; } area = Math.abs(area / 2);
    const s0 = hash(b.id || b.n || c.join());
    if (LANDMARK_SKIP.has(b.id)) continue;
    if (LANDMARKS[b.id]) {
      const c2 = chunkOf(...c);
      triangles += LANDMARKS[b.id]({ wall: c2.bldg, trim: c2.lit, rail: c2.rail, tri, props }, ring, { raster, S, faces: streetSide, seed: s0, ringOf: id => ringById.get(id), centre: b.centre }, b);
      kinds.landmark = (kinds.landmark || 0) + 1;
      continue;
    }
    const kind = b.h > 24 ? (/grand bay|mutiny|residences|condo|tower/i.test(b.n) || s0 % 3 ? 'condo' : 'office')
      : b.h > 12.5 ? (s0 % 2 ? 'condo' : 'office')
      : (b.r || area < 330) && !b.u ? 'villa'
      : b.u || s0 % 2 ? 'shop' : 'deco';
    kinds[kind] = (kinds[kind] || 0) + 1;
    const c2 = chunkOf(...c);
    triangles += addBuilding({ wall: c2.bldg, trim: c2.lit, rail: c2.rail, tri }, ring, { h: b.h, kind, seed: s0, faces: streetSide });
  }

  // ---------- docks and piers
  const dockRings = new Map(data.docks.filter(d => d.closed).map(d => [d, d.p.slice(0, -1)]));
  const covered = dockCover([...dockRings.values()].filter(r => r.length >= 3), [...data.docks.filter(d => !d.closed).map(d => d.p), ...raster.gangways], 2.6);
  for (const d of data.docks) {
    const c2 = chunkOf(...d.p[0]);
    if (d.closed) { const ring = dockRings.get(d); if (ring.length >= 3) { polyFill(c2.lit, ring, .06, '#b89a72'); triangles += dockPlate(litAt, ring, .06, covered); } }
    else { ribbon(d.p, 2.6, .06, '#b89a72', { kind: 'lit' }); triangles += dockStrip(litAt, d.p, 2.6, .06, covered); }
  }
  // gangways to the shore: the same segments the raster paints, drawn as plank ribbons with posts (they used to be
  // drawn cell by cell from the raster, which left saw-tooth edges along the piers)
  for (const gw of raster.gangways) {
    ribbon(gw, 2.6, .058, '#a98d68', { kind: 'lit' }); triangles += dockStrip(litAt, gw, 2.6, .058, covered);
  }

  // ---------- trees: the v109 palm and shade tree (playcanvas-world.mjs), drawn instanced (one mesh per variant,
  // one draw per variant per 450 m region); positions and solid trunks come from the drive raster
  const treeRegions = [];
  {
    const variants = [];
    const treeMat = material(.08);
    for (let k = 0; k < 5; k++) { const g = new Geometry(); palm(g, 0, 0, 8, 37 + k * 211); variants.push({ kind: 'palm', palmSeed: 37 + k * 211, mesh: g.mesh(device), tris: g.indices.length / 3 }); }
    for (let k = 0; k < 3; k++) { const g = new Geometry(); shadeTree(g, 0, 0, 11 + k * 7); variants.push({ kind: 'tree', treeSeed: 11 + k * 7, mesh: g.mesh(device), tris: g.indices.length / 3 }); }
    // far versions (beyond ~280 m): the same silhouettes in a few dozen triangles
    const farOf = v => { const g = new Geometry();
      if (v.kind === 'palm') palmFar(g, v.palmSeed);
      else shadeTreeFar(g, v.treeSeed);
      return g.mesh(device); };
    variants.forEach((v, i) => { v.seed = i + 1; v.far = farOf(v); });
    const REG = 220, groups = new Map();
    for (const t of raster.trees) {
      props.add(t.x, t.z, t.kind === 'palm' ? .25 : .32, t.kind === 'palm' ? 8 : 4.5, t.kind === 'palm' ? 'palm trunk' : 'tree trunk');   // fitted to the drawn trunk
      const list = variants.map((v, i) => i).filter(i => variants[i].kind === t.kind), vi = list[t.seed % list.length];
      const key = Math.floor(t.x / REG) + ',' + Math.floor(t.z / REG) + ',' + vi;
      if (!groups.has(key)) groups.set(key, { vi, items: [], cx: (Math.floor(t.x / REG) + .5) * REG, cz: (Math.floor(t.z / REG) + .5) * REG });
      groups.get(key).items.push(t);
    }
    const mat4 = new pc.Mat4(), q = new pc.Quat(), pos = new pc.Vec3(), scl = new pc.Vec3();
    for (const gr of groups.values()) {
      const data2 = new Float32Array(gr.items.length * 16);
      gr.items.forEach((t, i) => { const sc = .88 + (t.seed % 25) / 100; q.setFromEulerAngles(0, (t.seed % 360), 0); pos.set(t.x, TH(t.x, t.z), t.z); scl.set(sc, sc, sc); mat4.setTRS(pos, q, scl); data2.set(mat4.data, i * 16); });
      const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), gr.items.length, { data: data2 });
      const mk = (mesh, name, shadows) => { const mi = new pc.MeshInstance(mesh, treeMat); mi.setInstancing(vb); mi.cull = false;
        const e = new pc.Entity(name); e.addComponent('render', { meshInstances: [mi], castShadows: shadows, receiveShadows: true }); root.addChild(e); return e; };
      treeRegions.push({ near: mk(variants[gr.vi].mesh, 'Trees', true), far: mk(variants[gr.vi].far, 'Trees far', false), x: gr.cx, z: gr.cz });
      triangles += variants[gr.vi].tris * gr.items.length;
    }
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
      for (let k = 0; k < 3; k++) triangles += tyre(g, x, k * .3, z, .38, .29, ['#1f2123', '#2a2c2f', '#b9322b'][(i + k) % 9 === 0 ? 2 : k % 2]);   // v110.76
      props.add(x, z, .4, .9, 'tyre stack');
    }
    // timber post-and-rail fences round the run-off: solid as exact rails (v110.47 QA: the 0.5 m raster stroke on the
    // 1 m grid missed cells, so the car drove through 43% of the fence line); posts 0.14 m, rails to 1.08 m
    addTrackColliders(props, T);   // fences, gantry legs and its sign panel (grove-colliders.mjs; the tests use the same)
    for (const f of T.fences) {
      let acc = 0;
      for (let i = 1; i < f.length; i++) {
        const a = f[i - 1], b = f[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = chunkOf(a[0], a[1]).lit;
        for (const y of [.45, .9]) g.beam([a[0], y, a[1]], [b[0], y, b[1]], .05, '#8a6a48', 4);
        acc += l; if (acc >= 2.5) { acc = 0; g.box(b[0], 0, b[1], .14, 1.08, .14, '#6f5338', '#7d6043'); }
        triangles += 26;
      }
    }
    // start / finish gantry with the track name
    const s0 = T.center[0], h = T.start.heading, cx = Math.cos(h), cz = -Math.sin(h), g = chunkOf(...s0).lit, half = T.width / 2 + 1;
    for (const sd of [-1, 1]) g.beam([s0[0] + cx * sd * half, 0, s0[1] + cz * sd * half], [s0[0] + cx * sd * half, 7.4, s0[1] + cz * sd * half], .16, '#3a3d40', 6);
    triangles += truss(g, [s0[0] - cx * half, 7.75, s0[1] - cz * half], [s0[0] + cx * half, 7.75, s0[1] + cz * half], .5, '#3a3d40');   // v110.76: above the sign, which stays 5.75 to 7.45 m up
    for (const sd of [-1, 1]) g.beam([s0[0] + cx * sd * half, 7.3, s0[1] + cz * sd * half], [s0[0] + cx * sd * half, 8.05, s0[1] + cz * sd * half], .12, '#3a3d40', 6);
    const tex = canvasTexture(device, textCanvas(['REGATTA PARK', 'DIRT LOOP'], { bg: '#7a3b18', border: '#f2d29a' }), 'Dirt loop sign');
    sign(s0[0], s0[1], 6.6, h, T.width + 1, 1.7, tex, false, false);   // its colliders: addTrackColliders
    ribbon([[s0[0] + cx * T.width / 2, s0[1] + cz * T.width / 2], [s0[0] - cx * T.width / 2, s0[1] - cz * T.width / 2]], .6, .02, '#f2f2ee', { kind: 'lit' });
  }

  // ---------- signs (two-sided panels on posts)
  function sign(x, z, y, heading, w, h, tex, posts = false, solid = true) {
    // a panel centred on the entity origin, front facing local +Z; the back face carries mirrored UVs so the text
    // reads correctly from both sides
    const g = new Geometry(), a = w / 2, b = h / 2;
    const quad = [[-a, y - b, 0], [a, y - b, 0], [a, y + b, 0], [-a, y + b, 0]];
    g.polygon(quad, '#ffffff', null, null); g.polygon([...quad].reverse(), '#ffffff', null, null);
    const e = attach(app, 'Sign', [[g.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1]), unlitTextured(tex)]], root);
    e.setPosition(x, TH(x, z), z); e.setEulerAngles(0, heading * 180 / Math.PI, 0);
    const cx = Math.cos(heading) * a, cz = -Math.sin(heading) * a;
    // v110.75: a frame, ribs and lamps. The panel's front faces (sin, cos) of its heading
    triangles += signFrame(chunkOf(x, z).lit, (u, v) => [x + Math.cos(heading) * u + Math.sin(heading) * v, z - Math.sin(heading) * u + Math.cos(heading) * v], y, w, h, { back: false });
    if (posts) for (const s of [-1, 1]) { chunkOf(x, z).lit.beam([x + cx * s * .9, 0, z + cz * s * .9], [x + cx * s * .9, y - b, z + cz * s * .9], .1, '#4a4e52', 6); props.add(x + cx * s * .9, z + cz * s * .9, .1, y + b, 'sign post'); }
    // v110.47 (QA): the panel itself is solid in its own height band (a flying Roadster hits it; cars pass beneath)
    if (solid) props.addSegment([x - cx, z - cz], [x + cx, z + cz], .06, y + b, 'sign panel', y - b);
    return e;
  }
  // I-95 gantries at the north end (closed ahead) and the closed south end
  {
    const N = design.i95.north, hw = data.layout.highway, p = [hw[0][0] + (hw[1][0] - hw[0][0]) * .35, hw[0][1] + (hw[1][1] - hw[0][1]) * .35];
    const h = headingOf(hw[1], hw[0]), cx = Math.cos(h), cz = -Math.sin(h), g = chunkOf(...p).lit;
    for (const s of [-1, 1]) g.beam([p[0] + cx * s * 13, 0, p[1] + cz * s * 13], [p[0] + cx * s * 13, 7.6, p[1] + cz * s * 13], .22, '#6c7378', 8);
    for (const s of [-1, 1]) props.add(p[0] + cx * s * 13, p[1] + cz * s * 13, .22, 7.6, 'gantry leg');
    props.addSegment([p[0] - cx * 13.25, p[1] - cz * 13.25], [p[0] + cx * 13.25, p[1] + cz * 13.25], .25, 7.45, 'gantry crossbar', 6.95);
    g.box(p[0], 7.2, p[1], 26.5, .5, .5, '#6c7378', '#6c7378', h);
    const t1 = canvasTexture(device, textCanvas(['I-95 NORTH', 'Fort Lauderdale'], { w: 512, h: 160 }), 'I-95 N');
    const t2 = canvasTexture(device, textCanvas(['ROAD CLOSED', '1/4 mile'], { w: 512, h: 160, bg: '#c25b18' }), 'WPB');
    const t3 = canvasTexture(device, textCanvas(['US-1 SOUTH', 'Dixie Hwy'], { w: 512, h: 160 }), 'GP');
    sign(p[0] + cx * 7, p[1] + cz * 7, 8.9, h, 8, 2.5, t1); sign(p[0], p[1], 8.9, h, 8, 2.5, t2); sign(p[0] - cx * 7, p[1] - cz * 7, 8.9, h, 8, 2.5, t3);
    void N;
    const s = design.i95.south, hs = s.heading, sx = Math.cos(hs), sz = -Math.sin(hs);
    const closed = canvasTexture(device, textCanvas(['ROAD CLOSED', 'I-95 South'], { bg: '#c25b18', border: '#ffffff' }), 'Closed');
    sign(s.x - Math.sin(hs) * 6, s.z - Math.cos(hs) * 6, 2.2, hs, 10, 2.2, closed, true);
    for (let k = -5; k <= 5; k++) chunkOf(s.x, s.z).lit.beam([s.x + sx * k * 2.2, 0, s.z + sz * k * 2.2], [s.x + sx * k * 2.2, 1, s.z + sz * k * 2.2], .3, k % 2 ? '#e8742a' : '#f4f4f0', 8);
    for (let k = -5; k <= 5; k++) props.add(s.x + sx * k * 2.2, s.z + sz * k * 2.2, .17, 1, 'bollard');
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
    // (v110.75: its trim is in grove-fixtures.mjs)
    // a concrete entrance portal on the tower's west face: frame, canopy, lit ramp going down, chevrons, sign
    const G = design.garage, d = G.door, h = d.heading, cx = Math.cos(h), cz = -Math.sin(h), fx = Math.sin(h), fz = Math.cos(h);
    const g = new Geometry(), lit = new Geometry(), W = 6, H = 3.6, D = .7;          // shallow: the service drive passes right in front
    const P = (u, y, v) => [d.x + cx * u - fx * v, y, d.z + cz * u - fz * v];          // u across, v out from the facade
    const Q = (pts, col, n) => g.polygon(pts, col, [n, n, n, n]);
    const out = [-fx, 0, -fz], side = [cx, 0, cz], up = [0, 1, 0], down = [0, -1, 0];
    // side walls and canopy
    for (const su of [-1, 1]) {
      Q([P(su * W / 2, 0, -.1), P(su * W / 2, 0, D), P(su * W / 2, H + .5, D), P(su * W / 2, H + .5, -.1)], '#cfd2cf', side.map(v => v * -su));
      Q([P(su * (W / 2 + .5), 0, -.1), P(su * (W / 2 + .5), 0, D), P(su * (W / 2 + .5), H + .5, D), P(su * (W / 2 + .5), H + .5, -.1)], '#e4e6e2', side.map(v => v * su));
      Q([P(su * W / 2, 0, D), P(su * (W / 2 + .5), 0, D), P(su * (W / 2 + .5), H + .5, D), P(su * W / 2, H + .5, D)], '#e9ebe7', out);
    }
    Q([P(-W / 2 - .5, H + .5, -.1), P(W / 2 + .5, H + .5, -.1), P(W / 2 + .5, H + .5, D), P(-W / 2 - .5, H + .5, D)], '#d9dcd8', up);
    Q([P(-W / 2, H, -.1), P(W / 2, H, -.1), P(W / 2, H, D), P(-W / 2, H, D)], '#2a2e33', down);
    Q([P(-W / 2 - .5, H, D), P(W / 2 + .5, H, D), P(W / 2 + .5, H + .5, D), P(-W / 2 - .5, H + .5, D)], '#e9ebe7', out);
    // inside: the dark ramp down into the parking levels (back wall, ceiling lights, floor with chevrons)
    Q([P(-W / 2, 0, -.05), P(W / 2, 0, -.05), P(W / 2, H, -.05), P(-W / 2, H, -.05)], '#121517', out);
    Q([P(-W / 2, .02, -.1), P(W / 2, .02, -.1), P(W / 2, .02, D), P(-W / 2, .02, D)], '#3b3f43', up);
    for (let k = 0; k < 2; k++) { const v = .1 + k * .3; lit.polygon([P(-1.2, .035, v), P(0, .035, v + .25), P(1.2, .035, v), P(1.2, .035, v + .18), P(0, .035, v + .43), P(-1.2, .035, v + .18)].slice(0, 4), '#ffd374'); }
    for (let k = 0; k < 1; k++) lit.polygon([P(-1.6, H - .02, .2 + k * .7), P(1.6, H - .02, .2 + k * .7), P(1.6, H - .02, .45 + k * .7), P(-1.6, H - .02, .45 + k * .7)], '#fff4dc', [down, down, down, down]);
    lit.polygon([P(-W / 2 + .3, .6, -.03), P(W / 2 - .3, .6, -.03), P(W / 2 - .3, .75, -.03), P(-W / 2 + .3, .75, -.03)], '#ffd374', [out, out, out, out]);
    triangles += garageTrim(g, lit, P, { W, H, D, out });
    lift(g, 0); lift(lit, 0);
    const e = attach(app, 'Garage entrance', [[g.mesh(device), material(.25)], [lit.mesh(device), material(0, false)]], root);
    // v110.42: a working roll-up door (slats rolling up into the head box), opened by the page as a car comes in.
    // Built hanging from the head (y from -H to 0) so the entity's vertical scale rolls it up toward the top.
    const slats = new Geometry(), Pd = (u, y) => { const q = P(u, y + H, .02); return [q[0], y, q[2]]; };
    for (let k = 0, n = Math.round(H / .24); k < n; k++) {
      const y0 = -H + k * H / n, y1 = y0 + H / n;
      slats.polygon([Pd(-W / 2, y0), Pd(W / 2, y0), Pd(W / 2, y1 - .025), Pd(-W / 2, y1 - .025)], k % 2 ? '#c6c9c6' : '#b9bcb9', [out, out, out, out]);
      slats.polygon([Pd(-W / 2, y1 - .025), Pd(W / 2, y1 - .025), Pd(W / 2, y1), Pd(-W / 2, y1)], '#7f8380', [out, out, out, out]);
    }
    slats.polygon([Pd(-W / 2, -H), Pd(W / 2, -H), Pd(W / 2, -H + .12), Pd(-W / 2, -H + .12)], '#2a2d30', [out, out, out, out]);   // bottom rail
    // v110.75: a row of small windows, lifted off the slats so they roll up with the door
    for (let k = -2; k <= 2; k++) { const w = (u, y) => { const q = P(u, y + H, .035); return [q[0], y, q[2]]; }; slats.polygon([w(k * 1.05 - .32, -H + 1.9), w(k * 1.05 + .32, -H + 1.9), w(k * 1.05 + .32, -H + 2.12), w(k * 1.05 - .32, -H + 2.12)], '#39505e', [out, out, out, out]); triangles += 2; }
    for (const su of [-.4, .4]) slats.polygon([Pd(su - .25, -H + .55), Pd(su + .25, -H + .55), Pd(su + .25, -H + .7), Pd(su - .25, -H + .7)], '#ffd374', [out, out, out, out]);
    const door = attach(app, 'Garage roll-up door', [[slats.mesh(device), material(.35)]], root);
    door.setLocalPosition(0, H + TH(d.x, d.z), 0);
    let open = 0;
    const setOpen = k => { const v = Math.max(0, Math.min(1, k)); if (Math.abs(v - open) < 1e-3 && door.getLocalScale().y !== 1) return; open = v; door.setLocalScale(1, Math.max(.035, 1 - v), 1); };
    setOpen(0);
    const tex = canvasTexture(device, textCanvas(['GARAGE', 'Residents only'], { bg: '#111418', border: '#ffd374', fg: '#ffd374' }), 'Garage sign');
    const sp = P(0, 0, D + .06);
    sign(sp[0], sp[2], H + 1.05, h + Math.PI, 5.6, 1.3, tex);
    return { entity: e, door, setOpen, get open() { return open; } };
  })();

  // v110.47: no floating landmark names, beacons or labels in the world (the map names places)
  const billboards = [], beacons = [];

  // ---------- v110.43 street furniture: streetlights along the main streets (both sides, staggered, every ~34 m on the
  // sidewalk), bus shelters with a bench along South Bayshore Drive and Main Highway. All of it is solid (prop colliders)
  // and sits on the hills; the lamps and their pools of light come on at night, half on at dusk and in bad weather.
  const furniture = { lights: 0, shelters: 0 };
  {
    // a light never stands in a parking bay, a driveway, another road, a turning circle or an I-95
    // entrance (seven on the main streets did before v110.83); on small streets it also keeps a little further off, and off trees
    const clearOfTraffic = (x, z, more) => { const p = [x, z], line = (pts, d) => pts.some((q, i) => i && segDist(p, { a: pts[i - 1], b: q }) < d);
      return !relief.bays.some(q => Math.hypot(q.x - x, q.z - z) < 4) && !raster.driveways.some(d => line(d, 1.8 + more)) && !raster.accessLanes.some(d => line(d, 2 + more)) && !raster.culdesacs.some(c => Math.hypot(c.x - x, c.z - z) < c.r + .6)
        && ![...nearSegs(p)].some(q => segDist(p, q) < q.w / 2 + .2 + more) && !design.i95.mouths.some(m => m.polys.some(q => paved(q, p) || line([...q, q[0]], .6))) && !(more && raster.trees.some(t => Math.hypot(t.x - x, t.z - z) < 1.4)); };
    const lens = new Geometry(), pool = new Geometry(), placed = [], free = (x, z, d) => !placed.some(q => (q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d);
    const sidewalk = (x, z) => { const c = raster.at(x, z); return c === S.PAVE || c === S.GRASS || c === S.KERB || c === S.TREE; };
    const walk = (pts, every, start, fn) => { let acc = start; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue;
      while (acc <= l) { fn([a[0] + (b[0] - a[0]) * acc / l, a[1] + (b[1] - a[1]) * acc / l], headingOf(a, b)); acc += every; } acc -= l; } };
    // v110.83: small streets and service roads are lit too (main streets first, so their lights stay where they were)
    const lit83 = [...data.roads.filter(isMain), ...data.roads.filter(r => !isMain(r) && order(r) === 1), ...data.roads.filter(r => r.c === 'service')];
    for (const r of lit83) {
      if (r.p.length < 2 || /link/.test(r.c)) continue;
      let k = 0; const main = isMain(r), every = main ? 17 : order(r) === 1 ? 19 : 30, gap = main ? 14 : order(r) === 1 ? 24 : 34;
      walk(r.p, every, main ? 8 : 10, (p, h) => {
        const side = k++ % 2 ? 1 : -1, rx = -Math.cos(h) * side, rz = Math.sin(h) * side, off = r.w / 2 + 1.1;   // right of travel x side
        const x = p[0] + rx * off, z = p[1] + rz * off;
        if (!sidewalk(x, z) || !sidewalk(x + rx * .6, z + rz * .6) || !free(x, z, gap)) return;
        if (!clearOfTraffic(x, z, main ? 0 : .3)) return;
        placed.push([x, z]);
        const g = chunkOf(x, z).lit, top = 7.6, ax = x - rx * 1.9, az = z - rz * 1.9;
        // remodel: stepped plinth (same 0.34 m footprint), tapered pole, arm swept out to the same lamp position, slim head
        const steel = [.34, .36, .38], steelD = [.25, .27, .29], arm = (u, y) => [x - rx * 1.9 * u, y, z - rz * 1.9 * u];
        g.box(x, 0, z, .34, .28, .34, '#6f7378', '#7f8388', h); g.box(x, .28, z, .26, .17, .26, '#595e63', '#6a6f74', h);
        taperedTube(g, [[[x, .4, z], .105, steelD], [[x, 1.1, z], .09, steel], [[x, top - .5, z], .06, steel]], 8);
        taperedTube(g, [[[x, top - .5, z], .06, steel], [arm(.1, top - .08), .052, steel], [arm(.4, top + .18), .045, steel], [arm(1, top + .25), .036, steel]], 6);
        g.box(ax, top + .12, az, .66, .1, .3, '#3b3f44', '#4a4f55', h); g.box(ax, top + .22, az, .4, .07, .2, '#33373c', '#4a4f55', h);
        lens.box(ax, top + .06, az, .5, .05, .22, '#ffffff', '#ffffff', h);
        // a soft pool: bright under the lamp, fading to nothing at 6 m (vertex colour drives the additive glow)
        { const R = 6, o = pool.positions.length / 3; pool.positions.push(ax, .09, az); pool.normals.push(0, 1, 0); pool.colors.push(1, 1, 1, 1);
          for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; pool.positions.push(ax + Math.cos(a) * R, .09, az + Math.sin(a) * R); pool.normals.push(0, 1, 0); pool.colors.push(0, 0, 0, 1); }
          for (let i = 0; i < 16; i++) pool.indices.push(o, o + 1 + (i + 1) % 16, o + 1 + i); }
        props.add(x, z, .17, top, 'streetlight');   // its base plinth (0.34 m square) is the widest part a bumper meets
        furniture.lights++; triangles += 60;
      });
    }
    // bus shelters on the two main bayfront roads, one every ~220 m along the whole road (OSM splits it into many short
    // ways, so the spacing is checked against the shelters already placed), kerb side
    const shelters = [];
    for (const r of data.roads) {
      if (!/^(South Bayshore Drive|Main Highway)$/.test(r.n || '') || r.p.length < 2) continue;
      walk(r.p, 30, 15, (p, h) => {
        if (shelters.some(q => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 < 220 * 220)) return;
        // the first setback (either side of the road) where the whole shelter stands on sidewalk or lawn
        let rx, rz, x, z; const fx = Math.sin(h), fz = Math.cos(h);
        const fits = (sx, sz, ox, oz) => [-1.8, 0, 1.8].every(t => sidewalk(ox + fx * t, oz + fz * t) && sidewalk(ox + fx * t + sx * .9, oz + fz * t + sz * .9)) && free(ox, oz, 6);
        found: for (const sd of [1, -1]) for (const off of [r.w / 2 + 2.4, r.w / 2 + 3.2, r.w / 2 + 1.9, r.w / 2 + 4.2]) {
          const sx = -Math.cos(h) * sd, sz = Math.sin(h) * sd, ox = p[0] + sx * off, oz = p[1] + sz * off;
          if (fits(sx, sz, ox, oz)) { rx = sx; rz = sz; x = ox; z = oz; break found; } }
        if (x === undefined) return;
        placed.push([x, z]); shelters.push(p);
        const c = chunkOf(x, z), P = (u, v) => [x + fx * u + rx * v, z + fz * u + rz * v];
        for (const u of [-1.75, 1.75]) for (const v of [-.6, .6]) { const q = P(u, v); c.lit.beam([q[0], 0, q[1]], [q[0], 2.5, q[1]], .045, '#4b5258', 5); }
        // remodel: layered roof with a pale fascia, glass back in mullions and rails, framed ad panel, slatted bench
        const frame = '#3f464c', roof = P(0, 0), back = P(0, .62);
        c.lit.box(roof[0], 2.5, roof[1], 1.62, .07, 4.0, frame, frame, h); c.lit.box(roof[0], 2.57, roof[1], 1.7, .07, 4.1, '#d9e2e2', '#2f6f8f', h);
        c.rail.box(back[0], .25, back[1], .04, 2.1, 3.4, '#bfe0ea', '#bfe0ea', h);
        for (const y of [.2, 2.35]) c.lit.box(back[0], y, back[1], .07, .06, 3.5, frame, frame, h);
        for (const u of [-.85, 0, .85]) { const q = P(u, .62); c.lit.box(q[0], .2, q[1], .06, 2.2, .05, frame, frame, h); }
        const ad = P(1.62, 0); c.lit.box(ad[0], .22, ad[1], 1.18, 1.96, .03, frame, frame, h); c.glow.box(ad[0], .3, ad[1], 1.1, 1.8, .05, '#f4e7c8', '#f4e7c8', h);
        for (const v of [.21, .35, .49]) { const q = P(0, v); c.lit.box(q[0], .44, q[1], .11, .05, 2.6, '#8a6a48', '#a27c56', h); }
        for (const u of [-1.1, 1.1]) { const q = P(u, .35); c.lit.box(q[0], 0, q[1], .36, .44, .06, frame, frame, h); }
        for (const u of [-1.4, 0, 1.4]) { const q = P(u, .1); props.add(q[0], q[1], .55, 2.6, 'bus shelter'); }
        furniture.shelters++; triangles += 120;
      });
    }
    lift(lens); lift(pool);
    const lensMat = new pc.StandardMaterial(); lensMat.diffuse.set(.25, .25, .24); lensMat.useSkybox = false;
    const poolMat = new pc.StandardMaterial(); poolMat.useLighting = false; poolMat.diffuse.set(0, 0, 0); poolMat.emissive.set(1, .82, .55); poolMat.emissiveVertexColor = true; poolMat.blendType = pc.BLEND_ADDITIVEALPHA; poolMat.depthWrite = false; poolMat.opacity = 0;
    if (lens.indices.length) attach(app, 'Streetlight lamps', [[lens.mesh(device), lensMat]], root);
    const poolE = pool.indices.length ? attach(app, 'Streetlight pools', [[pool.mesh(device), poolMat]], root) : null;
    // lit at night (fully), at dusk and in rain / storm / fog / snow (partly); off by day
    const NIGHT = { night: 1, storm: .75, fog: .6, rain: .55, snow: .45, sunset: .4 };
    onWeather(key => { const k = NIGHT[key] || 0; lensMat.emissive.set(1.6 * k, 1.45 * k, 1.05 * k); lensMat.update(); const kp = Math.max(0, (k - .45) / .55); poolMat.opacity = .38 * kp; poolMat.update(); if (poolE) poolE.enabled = kp > 0;   /* pools only once it is properly dark */ furniture.night = k; });
  }

  // ---------- build chunk entities
  const chunkEntities = [];
  for (const c of chunks.values()) {
    for (const k of ['lit', 'road', 'bldg', 'glow', 'gloss', 'rail']) if (c[k].indices.length) lift(c[k]);
    const parts = [];
    if (c.lit.indices.length) parts.push([c.lit.mesh(device), litMat]);
    if (c.road.indices.length) parts.push([c.road.mesh(device), roadMat]);
    if (c.bldg.indices.length) parts.push([c.bldg.mesh(device), bldgMat]);
    if (c.glow.indices.length) parts.push([c.glow.mesh(device), glowMat]);
    if (c.gloss.indices.length) parts.push([c.gloss.mesh(device), glossMat]);
    if (c.rail.indices.length) parts.push([c.rail.mesh(device), railMat]);
    if (!parts.length) continue;
    const e = attach(app, 'Grove chunk ' + c.key, parts, root);
    e.render.castShadows = c.bldg.indices.length > 0; e.render.receiveShadows = true;
    chunkEntities.push({ e, x: c.cx, z: c.cz });
  }
  // roadMat tints: road ribbons use vertex colour as a brightness multiplier
  roadMat.diffuseVertexColor = true; roadMat.update();

  const workshop = placeWorkshop(raster, TH, props, S);
  if (workshop) {
    const { at, heading } = workshop;
    const g = new Geometry(), trim = new Geometry();
    const box = (mesh, u, v, y, w, h, d, color) => { const p = at(u, v); mesh.box(p[0], y, p[1], w, h, d, color, color, heading); };
    const solid = (u, v, w, d, top, kind, bottom = 0) => {
      const p = at(u, v); props.addBox(p[0], p[1], heading, w, d, top, kind, bottom);
    };
    box(g, 0, .9, .02, 12.1, .035, 14.1, '#3b4249');
    const apron = [at(-3.4, 6), at(3.4, 6), at(3.4, Math.hypot(workshop.approach[0] - workshop.x, workshop.approach[1] - workshop.z)), at(-3.4, Math.hypot(workshop.approach[0] - workshop.x, workshop.approach[1] - workshop.z))];
    polyFill(g, apron, .04, '#42494f');
    for (const u of [-5.85, 5.85]) {
      box(g, u, 0, .03, .3, 3.65, 12, '#555c62'); solid(u, 0, .3, 12, 3.68, 'Workshop wall');
      box(trim, u * .56, -.3, .075, .11, .02, 7.5, '#ffd374');
    }
    box(g, 0, -5.8, .03, 12, 3.65, .35, '#64717b'); solid(0, -5.8, 12, .35, 3.68, 'Workshop wall');
    box(g, 0, 0, 3.66, 12.45, .29, 12.45, '#343c46'); solid(0, 0, 12.45, 12.45, 3.95, 'Workshop roof', 3.66);
    box(g, 0, 5.96, 3.15, 12, .56, .25, '#222a32'); solid(0, 5.96, 12, .25, 3.72, 'Workshop header', 3.15);
    for (const u of [-4.3, 4.3]) {
      box(trim, u, 0, 3.56, .22, .09, 8, '#fff0b6');
      box(g, u, -4.4, .06, 1.1, 1.2, 1.1, '#af563c'); solid(u, -4.4, 1.1, 1.1, 1.3, 'Workshop equipment');
    }
    box(g, 4.55, 2.8, .06, 1.5, .95, 1, '#39464e'); solid(4.55, 2.8, 1.5, 1, 1.03, 'Workshop bench');
    const [sx, sz] = at(0, 6.13);
    sign(sx, sz, 3.43, heading, 8.3, .52, canvasTexture(device, textCanvas('WORKSHOP  /  OPEN BAY', { w: 768, h: 94, bg: '#232b32', fg: '#ffd374', border: '#ffd374', font: 'bold 46px system-ui' }), 'Workshop sign'));
    lift(g, 3); lift(trim, 3);
    attach(app, 'Workshop', [[g.mesh(device), litMat], [trim.mesh(device), glowMat]], root);
  }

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
    root, triangles, roadStats, buildingKinds: kinds, relief, stalls, props, workshop, chunkEntities, beacons, garageDoor, minimap, water, textCanvas, ground: TH, terrain, furniture,
    update(camera, phase) {
      frame++;
      const p = camera.getPosition();
      // distant chunks off (the fog ends at 580 m)
      if (frame % 10 === 0) { for (const c of chunkEntities) c.e.enabled = Math.hypot(c.x - p.x, c.z - p.z) < (root.viewRadius || 760); for (const t of treeRegions) { const d = Math.hypot(t.x - p.x, t.z - p.z); t.near.enabled = d < 300; t.far.enabled = d >= 300 && d < 900; } }
      // billboards turn to face the camera
      if (frame % 3 === 0) for (const b of billboards) { const d = Math.hypot(p.x - b.x, p.z - b.z); b.e.enabled = d < 700; if (d < 700) b.e.setEulerAngles(0, Math.atan2(p.x - b.x, p.z - b.z) * 180 / Math.PI, 0); }
      for (const b of beacons) { b.mat.opacity = .16 + .08 * Math.sin(phase * 2 + b.m.x); b.mat.update(); }
      water.setParameter('phase', phase);
    },
    setVisible(v) { root.enabled = v; },
    set viewRadius(v) { root.viewRadius = v; }
  };
}
