import * as pc from './vendor/playcanvas-2.24.1.min.mjs';

/* Coconut Grove buildings in the v109 Miami style, on real (OSM) footprints.
 * v109 drew these building types on Bayshore (game.js drawBuilding, ported to 3D in playcanvas-world.mjs):
 *   condo   off-white walls, floor-to-ceiling blue-grey glass that is lighter up high, white balcony slabs on every
 *           floor wrapping the corners, cyan glass railings, a dark lobby with a coloured canopy band;
 *   office  a stepped podium, the tower set back above it, punched windows with shadowed reveals, a teal curtain-wall
 *           stripe up the facade and a lighter crown;
 *   deco    pastel walls (pink, mint, butter, lilac), window ledges ("eyebrows"), a stepped parapet;
 *   shop    the Grove shopfronts: dark frames, warm interiors, striped fabric awnings, a sign band;
 *   villa   (Coconut Grove houses) stucco, white-framed windows with shutters, terracotta hip roofs with eaves.
 * Every building gets a base plinth and a cornice; flat roofs get rooftop plant.
 * Walls are textured from one facade atlas (one 3.2 m bay x one storey per row, repeated along each wall) so the
 * window detail costs two triangles per storey per wall; depth (slabs, rails, ledges, awnings, cornices, roofs) is
 * real geometry. */

export const ROW = { condo: 0, punched: 1, deco: 2, shop: 3, villa: 4, blank: 5, lobby: 6, curtain: 7 };
const ROWS = 8, RS = 256;

export function facadeMaterial(device) {
  const W = RS, H = RS * ROWS;
  const col = document.createElement('canvas'); col.width = W; col.height = H;
  const glo = document.createElement('canvas'); glo.width = W; glo.height = H;
  const g = col.getContext('2d'), s = glo.getContext('2d');
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wall = (y0, tone = 255) => {           // stucco: white with a faint grain (tinted by the vertex colour)
    g.fillStyle = `rgb(${tone},${tone},${tone})`; g.fillRect(0, y0, W, RS);
    for (let i = 0; i < 900; i++) { const v = rnd() < .5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${.025 + rnd() * .03})`; g.fillRect(rnd() * W, y0 + rnd() * RS, 2, 2); }
    s.fillStyle = '#262626'; s.fillRect(0, y0, W, RS);
  };
  // v109 glass: sky reflection (light at the top of each pane, darker toward the street) and a diagonal glint
  const glass = (x, y, w, h, top, bottom, glint = true) => {
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, top); gr.addColorStop(.55, bottom); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (glint) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(255,255,255,.16)';
      g.beginPath(); g.moveTo(x + w * .15, y + h); g.lineTo(x + w * .38, y + h); g.lineTo(x + w * .78, y); g.lineTo(x + w * .55, y); g.fill(); g.restore(); }
    s.fillStyle = '#f0f0f0'; s.fillRect(x, y, w, h);
  };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // 0 condo: floor-to-ceiling glass, mullions every half bay (~1.6 m), slab edge at the top
  { const y = ROW.condo * RS; wall(y); glass(0, y + 10, W, RS - 14, '#b9d5ea', '#6f9cc4');
    for (const x of [0, W / 2 - 3, W - 6]) rect(x, y + 10, 6, RS - 14, '#e9ecec'); rect(0, y + RS - 6, W, 6, '#d8dbdb'); }
  // 1 office: punched window 20-80 % x 22-80 %, shadowed reveal top and left
  { const y = ROW.punched * RS; wall(y); glass(52, y + 56, 152, 150, '#a9c8e2', '#5d87ad');
    rect(52, y + 56, 152, 14, 'rgba(70,62,52,.55)'); rect(52, y + 56, 11, 150, 'rgba(70,62,52,.35)'); rect(48, y + 206, 160, 8, '#f7f4ee'); rect(128, y + 70, 4, 136, '#d9dcdc'); }
  // 2 deco / residential: 60 % pane, white sill and head band, reveal
  { const y = ROW.deco * RS; wall(y); glass(51, y + 66, 154, 112, '#a9cbe6', '#6795c2');
    rect(51, y + 66, 154, 9, 'rgba(70,62,52,.45)'); rect(43, y + 178, 170, 12, '#ffffff'); rect(43, y + 190, 170, 4, 'rgba(90,80,70,.35)');
    rect(36, y + 50, 184, 9, '#ffffff'); rect(126, y + 75, 4, 103, '#f1f1ee'); }
  // 3 shopfront (ground floor): plain band for the sign, dark frame, warm interior behind glass, mullion
  { const y = ROW.shop * RS; wall(y); rect(8, y + 72, W - 16, RS - 72, '#383b3f');
    glass(16, y + 80, W - 32, RS - 92, '#e1d2b6', '#a8977c'); rect(W / 2 - 3, y + 80, 6, RS - 92, '#45494d'); rect(16, y + 150, W - 32, 4, '#45494d');
    s.fillStyle = '#d0d0d0'; s.fillRect(16, y + 80, W - 32, RS - 92); }
  // 4 villa: white-framed window with green shutters and a sill
  { const y = ROW.villa * RS; wall(y); rect(78, y + 64, 100, 132, '#ffffff'); glass(86, y + 72, 84, 116, '#a9cbe6', '#5f86a9', false);
    rect(126, y + 72, 4, 116, '#ffffff'); rect(86, y + 126, 84, 4, '#ffffff');
    for (const x of [52, 180]) { rect(x, y + 64, 24, 132, '#2f5d4e'); for (let k = 0; k < 12; k++) rect(x + 2, y + 70 + k * 10.5, 20, 2, 'rgba(0,0,0,.25)'); }
    rect(70, y + 196, 116, 10, '#ffffff'); rect(70, y + 206, 116, 3, 'rgba(90,80,70,.35)'); }
  // 5 blank stucco
  wall(ROW.blank * RS);
  // 6 lobby: dark glazing with a frame grid
  { const y = ROW.lobby * RS; rect(0, y, W, RS, '#2f3a43'); glass(6, y + 30, W - 12, RS - 36, '#55697a', '#2b3a46');
    for (const x of [0, W / 2 - 3, W - 6]) rect(x, y, 6, RS, '#2f3a43'); rect(0, y + 24, W, 8, '#2f3a43'); }
  // 7 teal curtain wall
  { const y = ROW.curtain * RS; rect(0, y, W, RS, '#2b7f88'); glass(0, y, W, RS, '#7fc4c9', '#2f8c95');
    for (const x of [0, 62, 126, 190, 250]) rect(x, y, 6, RS, '#d4e3e4'); rect(0, y + 124, W, 6, '#d4e3e4'); }
  const tex = (canvas, name) => { const t = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 8,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE }); t.setSource(canvas); return t; };
  const m = new pc.StandardMaterial();
  m.diffuseMap = tex(col, 'Grove facades'); m.diffuseVertexColor = true;
  m.glossMap = tex(glo, 'Grove facade gloss'); m.glossMapChannel = 'r'; m.gloss = .82; m.specular.set(.32, .33, .35);
  m.useSkybox = false; m.update();
  return m;
}

const hex = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const toHex = v => '#' + v.map(x => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));

export const PALETTE = {
  condo: ['#f4f2ec', '#eef1f2', '#f1ece2'], office: ['#efe9df', '#e9ecea', '#f2ece6'],
  deco: ['#f4d9df', '#d9eee8', '#f6ecd0', '#e2dcf2', '#f3e6d6', '#e3eef4'], shop: ['#f3ece0', '#f7f4ee', '#efe2cf', '#f2dfd6', '#e7edf0'],
  villa: ['#f3ead8', '#f6e1cc', '#efe6d2', '#f2d9cc', '#e9eee6', '#f6efe2', '#e6dccb', '#f0e0c0'],
  canopy: ['#2a8f8a', '#c84d78', '#e08a3c'], awning: ['#c4475a', '#2f8f86', '#e3a03c', '#2f5f9a'], roof: ['#b8613f', '#a85a3c', '#c27a52', '#9b5a44', '#b5704a']
};

function signedArea(r) { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
// outward unit normal of each edge (in X-Z)
function normals(ring) {
  const ccw = signedArea(ring) > 0;
  return ring.map((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return ccw ? [dz / l, -dx / l] : [-dz / l, dx / l]; });
}
// offset a ring outward by d (negative: inward) with mitred corners; null when the result folds over
export function offsetRing(ring, d) {
  const N = normals(ring), n = ring.length, out = [];
  for (let i = 0; i < n; i++) {
    const n0 = N[(i - 1 + n) % n], n1 = N[i], m = [n0[0] + n1[0], n0[1] + n1[1]], ml = Math.hypot(...m) || 1, cos = Math.max(.35, (m[0] * n1[0] + m[1] * n1[1]) / ml);
    out.push([ring[i][0] + m[0] / ml * d / cos, ring[i][1] + m[1] / ml * d / cos]);
  }
  const a0 = signedArea(ring), a1 = signedArea(out);
  if (Math.sign(a0) !== Math.sign(a1) || Math.abs(a1) < Math.abs(a0) * (d < 0 ? .2 : 1)) return null;
  for (let i = 0; i < n; i++) {   // every edge keeps its direction
    const a = ring[i], b = ring[(i + 1) % n], p = out[i], q = out[(i + 1) % n];
    if ((b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1]) <= 0) return null;
  }
  return out;
}

/* Add one building. t = { wall (Geometry with uvs, facade material), trim (Geometry, lit vertex colour),
 * rail (Geometry, translucent glass), tri (triangulate) }.
 * spec = { h, kind, seed, faces(x, z, nx, nz) -> true when that side of the wall faces a street }. Returns triangles. */
export function addBuilding(t, ringIn, spec) {
  let ring = ringIn.slice();
  // drop near-duplicate points (degenerate edges)
  ring = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .3; });
  if (ring.length < 3) return 0;
  const { kind, seed } = spec, H = spec.h, R = n => (seed >> n) & 7;
  let tris = 0;
  const pick = list => list[seed % list.length];
  const wallCol = spec.wall || pick(PALETTE[kind] || PALETTE.shop);
  const FH = kind === 'villa' ? 3.0 : kind === 'deco' || kind === 'shop' ? 3.6 : 3.3;
  const floors = Math.max(1, Math.round(H / FH)), h = kind === 'villa' ? Math.max(3, Math.min(H, 7)) : floors * FH;
  const vRow = r => [(r + 1) / ROWS - 2 / (RS * ROWS), r / ROWS + 2 / (RS * ROWS)];   // [bottom, top]
  const N = normals(ring), n = ring.length;
  const up = [0, 1, 0], down = [0, -1, 0];
  const P = (p, nn, out, y) => [p[0] + nn[0] * out, y, p[1] + nn[1] * out];
  const quad = (g, pts, color, nrm, uv) => { g.polygon(pts, color, [nrm, nrm, nrm, nrm], null, uv); tris += 2; };
  const edges = ring.map((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, l, n: N[i], d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; });
  // a band of facade rows on one edge
  const band = (e, y0, y1, row, color, out = 0, u0 = 0, u1 = 1) => {
    const a = [e.a[0] + (e.b[0] - e.a[0]) * u0, e.a[1] + (e.b[1] - e.a[1]) * u0], b = [e.a[0] + (e.b[0] - e.a[0]) * u1, e.a[1] + (e.b[1] - e.a[1]) * u1];
    const U = Math.max(1, Math.round(e.l * (u1 - u0) / 3.2)), [vb, vt] = vRow(row), nn = [e.n[0], 0, e.n[1]];
    quad(t.wall, [P(a, e.n, out, y0), P(b, e.n, out, y0), P(b, e.n, out, y1), P(a, e.n, out, y1)], color, nn, [[0, vb], [U, vb], [U, vt], [0, vt]]);
  };
  // a projecting slab along an edge: front, top and underside (extended by `wrap` past both corners)
  const slab = (g, e, y, depth, thick, color, wrap = 0, under = null) => {
    const a = [e.a[0] - e.d[0] * wrap, e.a[1] - e.d[1] * wrap], b = [e.b[0] + e.d[0] * wrap, e.b[1] + e.d[1] * wrap], nn = [e.n[0], 0, e.n[1]];
    quad(g, [P(a, e.n, depth, y), P(b, e.n, depth, y), P(b, e.n, depth, y + thick), P(a, e.n, depth, y + thick)], color, nn);
    quad(g, [P(a, e.n, 0, y + thick), P(b, e.n, 0, y + thick), P(b, e.n, depth, y + thick), P(a, e.n, depth, y + thick)], color, up);
    quad(g, [P(a, e.n, 0, y), P(b, e.n, 0, y), P(b, e.n, depth, y), P(a, e.n, depth, y)], under || color, down);
  };
  const flatRoof = (r, y, color) => {
    const pts = r.map(p => [p[0], y, p[1]]), tr = t.tri(pts.map((_, i) => i), pts);
    if (tr.length) { t.trim.polygon(pts, color, pts.map(() => up), tr); tris += tr.length; }
  };
  const plinth = () => { for (const e of edges) { const nn = [e.n[0], 0, e.n[1]];
    quad(t.trim, [P(e.a, e.n, .12, -.05), P(e.b, e.n, .12, -.05), P(e.b, e.n, .12, .55), P(e.a, e.n, .12, .55)], '#8f8a82', nn);
    quad(t.trim, [P(e.a, e.n, 0, .55), P(e.b, e.n, 0, .55), P(e.b, e.n, .12, .55), P(e.a, e.n, .12, .55)], '#a29d94', up); } };
  const cornice = (y, color = '#f2ece2') => { for (const e of edges) slab(t.trim, e, y - .32, .32, .38, color, .32, '#d9d3c8'); };
  const roofPlant = (r, y) => {
    const xs = r.map(p => p[0]), zs = r.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const span = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    if (span < 8) return;
    for (let k = 0; k < 1 + R(3) % 3; k++) {
      const x = cx + ((R(k * 3) / 7) - .5) * span * .4, z = cz + ((R(k * 3 + 5) / 7) - .5) * span * .4, w = 1.4 + R(k + 7) * .25;
      t.trim.box(x, y, z, w, .9 + R(k + 2) * .1, w * .8, '#b9bcbd', '#d6d8d8'); tris += 10;
    }
  };

  if (kind === 'villa') {
    // stucco walls, shuttered windows, a terracotta hip roof with eaves; a plinth
    for (let k = 0; k < Math.max(1, Math.round(h / FH)); k++) for (const e of edges) band(e, k * FH, Math.min(h, (k + 1) * FH), e.l > 2.4 ? ROW.villa : ROW.blank, wallCol);
    plinth();
    const roofCol = pick(PALETTE.roof), eave = offsetRing(ring, .6) || ring;
    const A = Math.abs(signedArea(ring)), per = edges.reduce((s, e) => s + e.l, 0), inset = Math.min(4, .45 * 2 * A / per), rise = Math.min(2.6, inset * .62 + .4);
    const top = offsetRing(ring, -inset);
    const cx = ring.reduce((s, p) => s + p[0], 0) / n, cz = ring.reduce((s, p) => s + p[1], 0) / n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = edges[i];
      const ti = top ? top[i] : [cx, cz], tj = top ? top[j] : [cx, cz];
      const nrm = (() => { const v = [e.n[0] * rise, inset + .6, e.n[1] * rise], l = Math.hypot(...v); return v.map(x => x / l); })();
      const shade = i % 2 ? roofCol : mix(roofCol, '#000000', .08);
      t.trim.polygon([[eave[i][0], h, eave[i][1]], [eave[j][0], h, eave[j][1]], [tj[0], h + rise, tj[1]], [ti[0], h + rise, ti[1]]], shade, [nrm, nrm, nrm, nrm]); tris += 2;
      quad(t.trim, [[ring[i][0], h, ring[i][1]], [ring[j][0], h, ring[j][1]], [eave[j][0], h, eave[j][1]], [eave[i][0], h, eave[i][1]]], '#ece5d6', down);   // soffit
    }
    if (top) flatRoof(top, h + rise, roofCol);
    return tris;
  }

  if (kind === 'condo') {
    const canopy = pick(PALETTE.canopy);
    for (let k = 0; k < floors; k++) {
      const tk = k / Math.max(1, floors - 1), c = mix(wallCol, '#ffffff', tk * .35);   // glass lighter toward the sky
      for (const e of edges) band(e, k * FH, (k + 1) * FH, k === 0 ? ROW.lobby : e.l >= 4 ? ROW.condo : ROW.blank, k === 0 ? '#ffffff' : c);
    }
    // balconies on every floor (wrapping the corners), glass railings; a coloured canopy over the lobby
    for (const e of edges) {
      if (e.l < 4) continue;
      slab(t.trim, e, FH - .3, 2, .3, canopy, 0, mix(canopy, '#000000', .25));
      for (let k = 1; k < floors; k++) {
        const y = k * FH - .28;                                  // slab at the floor line of storey k
        slab(t.trim, e, y, 1.6, .28, '#f7f7f4', 1.6, '#c4c9cb');
        const a = [e.a[0] - e.d[0] * 1.55, e.a[1] - e.d[1] * 1.55], b = [e.b[0] + e.d[0] * 1.55, e.b[1] + e.d[1] * 1.55], nn = [e.n[0], 0, e.n[1]];
        const rail = [P(a, e.n, 1.55, y + .28), P(b, e.n, 1.55, y + .28), P(b, e.n, 1.55, y + 1.3), P(a, e.n, 1.55, y + 1.3)];
        t.rail.polygon(rail, '#bfe0e6', [nn, nn, nn, nn]); t.rail.polygon([...rail].reverse(), '#bfe0e6', [nn, nn, nn, nn].map(v => v.map(x => -x))); tris += 4;
        quad(t.trim, [P(a, e.n, 1.55, y + 1.26), P(b, e.n, 1.55, y + 1.26), P(b, e.n, 1.58, y + 1.33), P(a, e.n, 1.58, y + 1.33)], '#e9eaea', up);   // top rail
      }
    }
    plinth(); cornice(h, '#f7f7f4'); flatRoof(ring, h + .06, '#e9ebea'); roofPlant(ring, h);
    const plant = offsetRing(ring, -Math.min(6, Math.sqrt(Math.abs(signedArea(ring))) * .25));
    if (plant && floors > 6) { for (const e of normalsEdges(plant)) band(e, h, h + 2.4, ROW.blank, '#dcdfdf'); flatRoof(plant, h + 2.4, '#dcdfdf'); }
    return tris;
  }

  if (kind === 'office') {
    // stepped podium (2-3 floors), tower set back above it, punched windows, teal stripe, lighter crown
    const pf = floors > 5 ? 2 + seed % 2 : 0, tower = pf ? offsetRing(ring, -1.8) : null, upper = tower || ring;
    const podiumEdges = edges, towerEdges = tower ? normalsEdges(tower) : edges;
    for (let k = 0; k < floors; k++) {
      const list = k < pf ? podiumEdges : towerEdges, c = mix(wallCol, '#ffffff', k / floors * .2);
      for (const e of list) band(e, k * FH, (k + 1) * FH, k === 0 ? ROW.lobby : e.l >= 3 ? ROW.punched : ROW.blank, k === 0 ? '#ffffff' : c);
    }
    if (pf && tower) { flatRoof(ring, pf * FH + .02, '#cfc8bc'); for (const e of edges) slab(t.trim, e, pf * FH - .3, .3, .4, '#f4f1ea', .3); }
    const long = towerEdges.reduce((m, e) => e.l > m.l ? e : m, towerEdges[0]);
    if (floors > 3 && long.l > 10) band(long, (pf || 1) * FH, h, ROW.curtain, '#ffffff', .06, .42, .58);
    for (const e of towerEdges) band(e, h - FH * .5, h + .9, ROW.blank, '#f7f5f0', .05);   // crown band and parapet
    plinth(); flatRoof(upper, h + .9, '#d6d2ca'); roofPlant(upper, h + .9);
    return tris;
  }

  // deco and shop: low pastel blocks (Coconut Grove commercial streets), eyebrow ledges, stepped parapet, shopfronts
  const shopFront = kind === 'shop', awn = pick(PALETTE.awning), sign = ['#2c4a5a', '#f2efe7', '#7a2f3a', '#1f5f4e'][R(4) % 4];
  for (let k = 0; k < floors; k++) for (const e of edges) {
    const street = shopFront && k === 0 && e.l >= 4 && spec.faces?.((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2, e.n[0], e.n[1]);
    band(e, k * FH, (k + 1) * FH, street ? ROW.shop : e.l >= 2.6 ? ROW.deco : ROW.blank, wallCol);
    if (street) {
      // striped fabric awning (sloped, alternate stripes), valance, sign band; the wall above the frame
      const stripes = Math.max(2, Math.round(e.l / 1.3));
      for (let s2 = 0; s2 < stripes; s2++) {
        const u0 = s2 / stripes, u1 = (s2 + 1) / stripes, A0 = [e.a[0] + (e.b[0] - e.a[0]) * u0, e.a[1] + (e.b[1] - e.a[1]) * u0], B0 = [e.a[0] + (e.b[0] - e.a[0]) * u1, e.a[1] + (e.b[1] - e.a[1]) * u1];
        const q = [P(A0, e.n, .1, 3.0), P(B0, e.n, .1, 3.0), P(B0, e.n, 1.3, 2.5), P(A0, e.n, 1.3, 2.5)];
        const nrm = (() => { const v = [e.n[0] * .5, 1.2, e.n[1] * .5], l = Math.hypot(...v); return v.map(x => x / l); })();
        t.trim.polygon(q, s2 % 2 ? '#f4efe6' : awn, [nrm, nrm, nrm, nrm]); t.trim.polygon([...q].reverse(), '#cfc6b8', [nrm, nrm, nrm, nrm].map(v => v.map(x => -x))); tris += 4;
      }
      const nn = [e.n[0], 0, e.n[1]];
      quad(t.trim, [P(e.a, e.n, 1.3, 2.28), P(e.b, e.n, 1.3, 2.28), P(e.b, e.n, 1.3, 2.5), P(e.a, e.n, 1.3, 2.5)], awn, nn);
      quad(t.trim, [P(e.a, e.n, .06, 3.08), P(e.b, e.n, .06, 3.08), P(e.b, e.n, .06, 3.5), P(e.a, e.n, .06, 3.5)], sign, nn);
    } else if (e.l >= 2.6 && k < floors) slab(t.trim, e, k * FH + 2.62, .42, .12, '#ffffff', 0, '#e4ddd2');   // eyebrow over the windows
  }
  plinth(); cornice(h, '#fbf7ef');
  // stepped parapet in the middle of the longest wall (Art Deco)
  const long = edges.reduce((m, e) => e.l > m.l ? e : m, edges[0]);
  if (long.l > 9) { band(long, h, h + 1.3, ROW.blank, mix(wallCol, '#ffffff', .3), .02, .36, .64); band(long, h + 1.3, h + 2, ROW.blank, mix(wallCol, '#ffffff', .3), .02, .44, .56); }
  flatRoof(ring, h + .06, '#ddd6ca'); roofPlant(ring, h);
  return tris;
}
function normalsEdges(ring) {
  const N = normals(ring);
  return ring.map((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, b, l, n: N[i], d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; });
}
