import { ROW, offsetRing, addBuilding, PALETTE } from './grove-buildings.mjs';
import { parapet, rooftop } from './grove-building-details.mjs';
import { dinghy, lantern, thatch } from './grove-roadside.mjs';

/* Coconut Grove landmarks, modelled one by one on their OSM footprints (ids from building-index.csv / START-HERE.md).
 * Built from the same pieces as grove-buildings.mjs (facade atlas rows for walls, lit trim geometry for depth,
 * translucent rails) so they sit in the same v109 look.
 *   Grove at Grand Bay      two glass towers whose white floor plates twist ~38 degrees from base to roof, glass
 *                           balustrades on every plate, exposed columns that lean with the twist
 *   Ritz-Carlton            cream Mediterranean tower stepping back in three tiers, white balconies, a terracotta
 *                           hipped crown, porte-cochere on the street side
 *   Mayfair House           terracotta and copper-verdigris walls stepping back every few floors, planters spilling
 *                           green on every ledge, a tall arched entrance on Florida Avenue
 *   Miami City Hall         the 1934 Pan Am Dinner Key terminal: low white Art Moderne block, blue frieze of winged
 *                           globes under the parapet, stepped central entrance pavilion
 *   Bayshore Landing        (Monty's and Sushi Maki share it) low white waterfront block; Monty's thatched tiki
 *                           palapas on the water side; Sushi Maki's dark storefront with its red sign band
 *   Coral Reef Yacht Club   white stucco clubhouse with a terracotta roof, arched loggia to the marina, flagpole;
 *                           the boathouse and pool-house in the same style
 *   US Sailing Center       two-storey metal-clad boathouse, blue fascia, roll-up doors, boat hoists and a boat
 *                           staging yard
 *   CocoWalk                three storeys of glass shopfronts, timber screens and deep white eyebrows round the plaza
 *                           (the notch on Grand Avenue), One CocoWalk office block rising from the middle
 *   Courtyard by Marriott   slim beige hotel tower over Bayshore with a porte-cochere */

const up = [0, 1, 0], down = [0, -1, 0];
const ROWS = 8, RS = 256;
const vRow = r => [(r + 1) / ROWS - 2 / (RS * ROWS), r / ROWS + 2 / (RS * ROWS)];
const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const centroid = r => r.reduce((m, p) => [m[0] + p[0] / r.length, m[1] + p[1] / r.length], [0, 0]);
function edgesOf(ring) {
  const ccw = area(ring) > 0;
  return ring.map((a, i) => { const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return { a, b, l, d: [dx / l, dz / l], n: ccw ? [dz / l, -dx / l] : [-dz / l, dx / l], m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; });
}
const clean = r => r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .3; });
const rotate = (r, c, a) => { const cs = Math.cos(a), sn = Math.sin(a); return r.map(p => { const x = p[0] - c[0], z = p[1] - c[1]; return [c[0] + x * cs - z * sn, c[1] + x * sn + z * cs]; }); };

// drawing kit bound to one chunk's geometry
function kit(t) {
  const k = { tris: 0 };
  const P = (p, n, out, y) => [p[0] + n[0] * out, y, p[1] + n[1] * out];
  const at = (e, u) => [e.a[0] + (e.b[0] - e.a[0]) * u, e.a[1] + (e.b[1] - e.a[1]) * u];
  k.P = P; k.at = at;
  k.quad = (g, pts, color, nrm, uv) => { g.polygon(pts, color, [nrm, nrm, nrm, nrm], null, uv); k.tris += 2; };
  // facade rows on (part of) an edge
  k.band = (e, y0, y1, row, color, out = 0, u0 = 0, u1 = 1, bay = 3.2) => {
    const a = at(e, u0), b = at(e, u1), U = Math.max(1, Math.round(e.l * (u1 - u0) / bay)), [vb, vt] = vRow(row);
    k.quad(t.wall, [P(a, e.n, out, y0), P(b, e.n, out, y0), P(b, e.n, out, y1), P(a, e.n, out, y1)], color, [e.n[0], 0, e.n[1]], [[0, vb], [U, vb], [U, vt], [0, vt]]);
  };
  // plain coloured vertical panel on an edge
  k.panel = (e, y0, y1, color, out = .02, u0 = 0, u1 = 1) => { const a = at(e, u0), b = at(e, u1);
    k.quad(t.trim, [P(a, e.n, out, y0), P(b, e.n, out, y0), P(b, e.n, out, y1), P(a, e.n, out, y1)], color, [e.n[0], 0, e.n[1]]); };
  k.slab = (e, y, depth, thick, color, wrap = 0, under = null, u0 = 0, u1 = 1) => {
    const a0 = at(e, u0), b0 = at(e, u1), a = [a0[0] - e.d[0] * wrap, a0[1] - e.d[1] * wrap], b = [b0[0] + e.d[0] * wrap, b0[1] + e.d[1] * wrap], nn = [e.n[0], 0, e.n[1]];
    k.quad(t.trim, [P(a, e.n, depth, y), P(b, e.n, depth, y), P(b, e.n, depth, y + thick), P(a, e.n, depth, y + thick)], color, nn);
    k.quad(t.trim, [P(a, e.n, 0, y + thick), P(b, e.n, 0, y + thick), P(b, e.n, depth, y + thick), P(a, e.n, depth, y + thick)], color, up);
    k.quad(t.trim, [P(a, e.n, 0, y), P(b, e.n, 0, y), P(b, e.n, depth, y), P(a, e.n, depth, y)], under || color, down);
  };
  k.flat = (r, y, color, nrm = up, g = t.trim) => {
    const pts = r.map(p => [p[0], y, p[1]]), tr = t.tri(pts.map((_, i) => i), pts);
    if (tr.length) { g.polygon(pts, color, pts.map(() => nrm), tr); k.tris += tr.length; }
  };
  // a solid prism: walls from facade rows chosen per storey, roof cap
  k.prism = (r, y0, y1, FH, rowOf, colorOf, roofColor = '#dcd6cb') => {
    const E = edgesOf(r), floors = Math.max(1, Math.round((y1 - y0) / FH)), fh = (y1 - y0) / floors;
    for (let s = 0; s < floors; s++) for (const e of E) k.band(e, y0 + s * fh, y0 + (s + 1) * fh, rowOf(s, e), colorOf(s, e));
    k.flat(r, y1 + .02, roofColor);
    return E;
  };
  // v110.68: what stands on a flat roof, with an optional parapet round it (drawn only)
  k.roof = (r, y, seed, o = {}) => {
    if (!r) return; const before = t.trim.indices.length;
    if (o.wall) parapet(t, r, offsetRing(r, -.28), y, o.high || .6, o.wall);
    rooftop(t, r, y, { kind: 'office', seed, ...o }); k.tris += (t.trim.indices.length - before) / 3;
  };
  k.glassRail = (a, b, n, y0, y1) => {
    const nn = [n[0], 0, n[1]], q = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
    t.rail.polygon(q, '#bfe0e6', [nn, nn, nn, nn]); t.rail.polygon([...q].reverse(), '#bfe0e6', [nn, nn, nn, nn].map(v => v.map(x => -x))); k.tris += 4;
  };
  // round-headed opening on a wall: dark recess with a half-disc head, light surround
  k.arch = (e, u, w, y0, spring, color = '#2a2f33', frame = '#ffffff', out = .05) => {
    const c = at(e, u), nn = [e.n[0], 0, e.n[1]], r = w / 2, pt = (s, y, o = out) => [c[0] + e.d[0] * s + e.n[0] * o, y, c[1] + e.d[1] * s + e.n[1] * o];
    k.quad(t.trim, [pt(-r - .25, y0, out - .01), pt(r + .25, y0, out - .01), pt(r + .25, spring, out - .01), pt(-r - .25, spring, out - .01)], frame, nn);
    const head = [pt(0, spring, out - .01)]; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; head.push(pt(Math.cos(a) * (r + .25), spring + Math.sin(a) * (r + .25), out - .01)); }
    t.trim.polygon(head, frame, head.map(() => nn)); k.tris += 8;
    k.quad(t.trim, [pt(-r, y0), pt(r, y0), pt(r, spring), pt(-r, spring)], color, nn);
    const top = [pt(0, spring)]; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; top.push(pt(Math.cos(a) * r, spring + Math.sin(a) * r)); }
    t.trim.polygon(top, color, top.map(() => nn)); k.tris += 8;
  };
  k.hipRoof = (r, y, rise, color, overhang = .6, soffit = '#ece5d6') => {
    const E = edgesOf(r), n = r.length, eave = offsetRing(r, overhang) || r;
    const A = Math.abs(area(r)), per = E.reduce((s, e) => s + e.l, 0), inset = Math.min(rise * 1.6, .45 * 2 * A / per), top = offsetRing(r, -inset), c = centroid(r);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = E[i], ti = top ? top[i] : c, tj = top ? top[j] : c;
      const v = [e.n[0] * rise, inset + overhang, e.n[1] * rise], l = Math.hypot(...v), nrm = v.map(x => x / l);
      t.trim.polygon([[eave[i][0], y, eave[i][1]], [eave[j][0], y, eave[j][1]], [tj[0], y + rise, tj[1]], [ti[0], y + rise, ti[1]]], i % 2 ? color : shade(color, .9), [nrm, nrm, nrm, nrm]); k.tris += 2;
      k.quad(t.trim, [[r[i][0], y, r[i][1]], [r[j][0], y, r[j][1]], [eave[j][0], y, eave[j][1]], [eave[i][0], y, eave[i][1]]], soffit, down);
      // barrel-tile courses: thin darker lines down the slope
      const courses = Math.min(14, Math.floor(e.l / 1.2));
      for (let s = 1; s < courses; s++) {
        const u = s / courses, p0 = [eave[i][0] + (eave[j][0] - eave[i][0]) * u, eave[i][1] + (eave[j][1] - eave[i][1]) * u];
        const p1 = [ti[0] + (tj[0] - ti[0]) * u, ti[1] + (tj[1] - ti[1]) * u], w = .07;
        t.trim.polygon([[p0[0] - e.d[0] * w, y + .03, p0[1] - e.d[1] * w], [p0[0] + e.d[0] * w, y + .03, p0[1] + e.d[1] * w], [p1[0] + e.d[0] * w, y + rise + .03, p1[1] + e.d[1] * w], [p1[0] - e.d[0] * w, y + rise + .03, p1[1] - e.d[1] * w]], shade(color, .78), [nrm, nrm, nrm, nrm]); k.tris += 2;
      }
    }
    if (top) k.flat(top, y + rise, color);
  };
  // v110.47 (QA): columns that stand on the ground are solid where drawn (t.props: grove-colliders, from the renderer)
  k.columns = (pts, y0, y1, w, color) => { for (const p of pts) { t.trim.beam([p[0], y0, p[1]], [p[0], y1, p[1]], w, color, 8); k.tris += 16; if (t.props && y0 < 1.3) t.props.add(p[0], p[1], w, y1, 'column', y0); } };
  return k;
}
function shade(c, f) { const n = parseInt(c.slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(Math.min(255, v * f)).toString(16).padStart(2, '0')).join(''); }

// first raster code (from `codes`) found walking out from an edge's midpoint
function looksAt(ctx, e, codes, max = 30) {
  for (let d = 2; d <= max; d += 2) { const c = ctx.raster.at(e.m[0] + e.n[0] * d, e.m[1] + e.n[1] * d); if (codes.includes(c)) return d; }
  return 0;
}
function inside(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }
function segDist(a, b, p) { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); }
const longest = (E, f = () => true) => E.filter(f).reduce((m, e) => !m || e.l > m.l ? e : m, null);

// ---------------------------------------------------------------- Grove at Grand Bay (BIG, 2016)
// OSM stores each tower as a jagged union footprint plus single-storey "parts" for the upper floors. One part ring is
// used as the floor plate; it is centred on the tower and turned a little more on every storey.
function grandBay(t, ring, ctx, plateId, dir) {
  const k = kit(t), plate0 = clean(ctx.ringOf(plateId) || ring), c = ctx.centre || centroid(ring), pc0 = centroid(plate0);
  const plate = plate0.map(p => [p[0] - pc0[0] + c[0], p[1] - pc0[1] + c[1]]);   // = grove-landmark-shapes grandBayPlate (the collision's outline)
  const floors = 20, FH = 3.66, twist = 38 * Math.PI / 180 * dir;
  const ringAt = s => rotate(plate, c, (s / floors - 1) * twist);
  const cols = [0, 1, 2, 3].map(q => Math.floor(q * plate.length / 4));
  let prev = null;
  for (let s = 0; s <= floors; s++) {
    const y = s * FH, r = ringAt(s), E = edgesOf(r), inner = offsetRing(r, -1.7) || r;
    // floor plate: white slab edge, top, soffit
    for (const e of E) k.quad(t.trim, [k.P(e.a, e.n, 0, y), k.P(e.b, e.n, 0, y), k.P(e.b, e.n, 0, y + .42), k.P(e.a, e.n, 0, y + .42)], '#f6f6f2', [e.n[0], 0, e.n[1]]);
    k.flat(r, y + .42, s === floors ? '#e6e8e6' : '#e9e7e1');
    if (s > 0) k.flat(r, y - .01, '#cfd3d4', down);
    if (s === floors) break;
    // recessed glass storey (lobby glazing on the two lowest floors), balustrade at the slab edge
    for (const e of edgesOf(inner)) k.band(e, y + .42, y + FH, s < 2 ? ROW.lobby : ROW.condo, s < 2 ? '#ffffff' : shade('#e7eef2', 1 + s / floors * .1), 0, 0, 1, 3.2);
    if (s >= 2) for (const e of E) k.glassRail(e.a, e.b, e.n, y + .42, y + 1.45);
    // columns follow the twist from storey to storey (they lean)
    const r1 = ringAt(s + 1), inset = offsetRing(r, -.9) || r, inset1 = offsetRing(r1, -.9) || r1;
    for (const i of cols) { t.trim.beam([inset[i][0], y + .42, inset[i][1]], [inset1[i][0], y + FH, inset1[i][1]], .32, '#f1f0eb', 6); k.tris += 12;
      // v110.47 (QA): the ground storey's leaning columns are solid along their lean (a capsule from foot to the first floor)
      if (s === 0) t.props?.addSegment([inset[i][0], inset[i][1]], [inset1[i][0], inset1[i][1]], .32, y + FH, 'column', y + .42); }
    prev = r;
  }
  // rooftop: pool deck pavilion and plant
  const top = floors * FH + .42, core = offsetRing(ringAt(floors), -7);
  if (core) { k.prism(core, top, top + 3.2, 3.2, () => ROW.lobby, () => '#ffffff', '#dcdfdf'); k.roof(core, top + 3.22, 5 + dir, { kind: 'condo', floors, wall: '#f1f2ef', high: .5 }); } else k.roof(ringAt(floors), top + .02, 5 + dir, { kind: 'condo', floors, wall: '#f1f2ef', high: .7 });
  // landscaped base: stepped planters around the lobby
  const base = offsetRing(ringAt(0), 2.2);
  if (base) for (const e of edgesOf(base)) if (e.l > 3) { k.slab(e, 0, .9, .7, '#d8d2c4', 0, null); t.props?.addSegment([e.a[0] + e.n[0] * .45, e.a[1] + e.n[1] * .45], [e.b[0] + e.n[0] * .45, e.b[1] + e.n[1] * .45], .47, .7, 'planter'); k.quad(t.trim, [k.P(e.a, e.n, .05, .72), k.P(e.b, e.n, .05, .72), k.P(e.b, e.n, .85, .72), k.P(e.a, e.n, .85, .72)], '#4f8a45', up); }
  return k.tris;
}

// ---------------------------------------------------------------- Ritz-Carlton Coconut Grove
function ritz(t, ring, ctx, H) {
  const k = kit(t), FH = 3.4, wall = '#efe3c8', E0 = edgesOf(ring);
  const podium = 5 * FH, yB = Math.round(H / FH) * FH;
  // podium over the whole parcel: arcaded ground floor, punched windows above, cornice
  for (let s = 0; s < 5; s++) for (const e of E0) k.band(e, s * FH, (s + 1) * FH, s === 0 ? ROW.lobby : e.l > 3 ? ROW.deco : ROW.blank, s === 0 ? '#ffffff' : wall);
  for (const e of E0) if (e.l > 7) { const n = Math.floor(e.l / 4.2); for (let i = 0; i < n; i++) k.arch(e, (i + .5) / n, 2.4, 0, 2.6, '#3a3f44', '#f6efe0', .12); }
  for (const e of E0) k.slab(e, podium - .35, .5, .5, '#f8f3e8', .5, '#d9cfbd');
  k.flat(ring, podium + .02, '#cfc6b4');
  const pool = offsetRing(ring, -14); if (pool) k.flat(pool, podium + .06, '#86a86c');
  // the hotel tower: two wings on the longest side joined by a recessed core, white balconies, terracotta crown
  const tier = (r, y0, y1, balconies = true) => {
    const E = edgesOf(r), floors = Math.round((y1 - y0) / FH);
    for (let s = 0; s < floors; s++) for (const e of E) k.band(e, y0 + s * FH, y0 + (s + 1) * FH, e.l > 3 ? ROW.deco : ROW.blank, shade(wall, 1 + s / floors * .04));
    if (balconies) for (const e of E) {
      if (e.l < 12) continue;
      for (let s = 1; s < floors; s++) {
        const y = y0 + s * FH - .25;
        k.slab(e, y, 1.4, .25, '#faf7f0', 0, '#d8d0c2', .12, .88);
        const a = k.at(e, .12), b = k.at(e, .88);
        k.quad(t.trim, [k.P(a, e.n, 1.38, y + .25), k.P(b, e.n, 1.38, y + .25), k.P(b, e.n, 1.38, y + 1.2), k.P(a, e.n, 1.38, y + 1.2)], '#fbf8f2', [e.n[0], 0, e.n[1]]);
      }
    }
    for (const e of E) k.slab(e, y1 - .3, .4, .4, '#f8f3e8', .4, '#d9cfbd');
    k.flat(r, y1 + .02, '#cfc6b4');
  };
  const L = longest(E0), rect = (u0, u1, inset, depth) => { const a = k.at(L, u0), b = k.at(L, u1), m = (p, d) => [p[0] - L.n[0] * d, p[1] - L.n[1] * d]; return [m(a, inset), m(b, inset), m(b, inset + depth), m(a, inset + depth)]; };
  const span = Math.min(.3, 32 / L.l);
  for (const [u0, u1] of [[.5 - span - .03, .47], [.53, .5 + span + .03]]) { const w = rect(u0, u1, 7, 19); tier(w, podium, yB - 3 * FH); tier(offsetRing(w, -1.5) || w, yB - 3 * FH, yB, false); k.hipRoof(offsetRing(w, -1.5) || w, yB, 3.6, '#b5643f', .9); }
  k.roof(pool || ring, podium + (pool ? .06 : .02), 11, { garden: true, avoid: [rect(.5 - span - .03, .5 + span + .03, 5, 23)] });
  const core = rect(.45, .55, 11, 13); tier(core, podium, yB - 2 * FH, false); k.hipRoof(core, yB - 2 * FH, 2.6, '#b5643f', .6);
  // porte-cochere on the street side
  const e = longest(E0, e => looksAt(ctx, e, [ctx.S.ROAD], 24)) || longest(E0);
  if (e && e.l > 14) {
    const a = k.at(e, .5); k.slab({ ...e, a: k.at(e, .5 - 7 / e.l), b: k.at(e, .5 + 7 / e.l) }, 5.2, 8, .55, '#f6efe0', 0, '#e8dcc4');
    k.columns([-5.5, 5.5].map(s => [a[0] + e.d[0] * s + e.n[0] * 7.3, a[1] + e.d[1] * s + e.n[1] * 7.3]), 0, 5.2, .35, '#f3ead8');
  }
  return k.tris;
}

// ---------------------------------------------------------------- Mayfair House Hotel & Garden
function mayfair(t, ring, ctx, H) {
  const k = kit(t), FH = 3.6, floors = Math.max(4, Math.round(H / FH)), brick = '#b56a4b', copper = '#5f9c88';
  let r = ring;
  for (let s = 0; s < floors; s++) {
    if (s && s % 3 === 0) r = offsetRing(r, -.9) || r;         // stepped facade
    const E = edgesOf(r), y = s * FH;
    for (const e of E) k.band(e, y, y + FH, s === 0 ? ROW.lobby : e.l > 2.6 ? ROW.deco : ROW.blank, s === 0 ? '#ffffff' : s % 2 ? brick : shade(brick, 1.08));
    // planters on every ledge, greenery spilling over
    if (s > 0) for (const e of E) if (e.l > 3) {
      k.slab(e, y - .05, .9, .6, '#6d5444', 0, '#4f3b30');
      const n = Math.floor(e.l / 2.4);
      for (let i = 0; i < n; i++) { const p = k.at(e, (i + .5) / n); t.trim.ellipsoid(p[0] + e.n[0] * .5, y + .75, p[1] + e.n[1] * .5, 1.05, .55, 1.05, i % 2 ? '#3f7d3a' : '#558f43', 5, 3); k.tris += 25; }
    }
    if (s % 3 === 2) for (const e of E) k.slab(e, y + FH - .25, .35, .3, copper, .35, shade(copper, .75));
  }
  k.flat(r, floors * FH + .02, '#a8988a');
  k.roof(offsetRing(r, -2), floors * FH + .02, 7, { kind: 'deco' });
  // rooftop pergola
  const top = offsetRing(r, -1.5);
  if (top) for (const e of edgesOf(top)) { const n = Math.max(1, Math.floor(e.l / 3)); k.columns(Array.from({ length: n }, (_, i) => k.at(e, i / n)), floors * FH, floors * FH + 2.6, .14, '#7a5c45'); k.slab(e, floors * FH + 2.6, .2, .2, '#7a5c45'); }
  // tall arched entrance with a copper canopy on the street
  const E0 = edgesOf(ring), e = longest(E0, e => looksAt(ctx, e, [ctx.S.ROAD], 20)) || longest(E0);
  if (e) { k.arch(e, .5, Math.min(5, e.l * .45), 0, 4.6, '#2c2f2c', '#d8c9b4', .14); k.slab(e, 3.4, 2.4, .25, copper, 0, shade(copper, .7), .5 - 3.4 / e.l, .5 + 3.4 / e.l); }
  return k.tris;
}

// ---------------------------------------------------------------- Miami City Hall (Pan Am Dinner Key terminal, 1934)
function cityHall(t, ring, ctx) {
  const k = kit(t), FH = 4.6, H = 2 * FH, white = '#f7f5ef', blue = '#2c5e9e', E = edgesOf(ring);
  for (let s = 0; s < 2; s++) for (const e of E) k.band(e, s * FH, (s + 1) * FH, e.l > 3 ? ROW.deco : ROW.blank, white, 0, 0, 1, 2.6);
  // horizontal Moderne bands, blue frieze with winged globes, white parapet
  for (const e of E) {
    k.slab(e, FH - .2, .25, .2, '#ffffff', .25);
    k.panel(e, H, H + 1.3, blue, .03);
    k.slab(e, H + 1.3, .35, .45, '#ffffff', .35, '#e1ded5');
    const n = Math.floor(e.l / 4.5);
    for (let i = 0; i < n; i++) {
      const p = k.at(e, (i + .5) / n), nn = [e.n[0], 0, e.n[1]], q = (s, y) => [p[0] + e.d[0] * s + e.n[0] * .08, y, p[1] + e.d[1] * s + e.n[1] * .08];
      const disc = []; for (let j = 0; j < 10; j++) { const a = j / 10 * Math.PI * 2; disc.push(q(Math.cos(a) * .36, H + .65 + Math.sin(a) * .36)); }
      t.trim.polygon(disc, '#f3f1ea', disc.map(() => nn)); k.tris += 8;
      for (const sg of [-1, 1]) { t.trim.polygon([q(sg * .4, H + .55), q(sg * 1.45, H + .78), q(sg * 1.35, H + .9), q(sg * .4, H + .78)], '#f3f1ea', [nn, nn, nn, nn]); k.tris += 2; }
    }
  }
  k.flat(ring, H + 1.77, '#d8d4ca'); k.roof(ring, H + 1.77, 4, { kind: 'deco', wall: '#ffffff', high: .45 });
  // stepped entrance pavilion facing Pan American Drive
  const e = longest(E, e => looksAt(ctx, e, [ctx.S.ROAD, ctx.S.PAVE], 30)) || longest(E);
  if (e) {
    const m = k.at(e, .5), h0 = Math.atan2(e.n[0], e.n[1]);
    for (const [w, d, h] of [[12, 2.6, H + 2.2], [8, 3.2, H + 3.6], [4.5, 3.6, H + 4.8]]) { t.trim.box(m[0] + e.n[0] * (d / 2 - .4), 0, m[1] + e.n[1] * (d / 2 - .4), w, h, d, white, '#e4e0d6', h0); k.tris += 10;
      t.props?.addBox(m[0] + e.n[0] * (d / 2 - .4), m[1] + e.n[1] * (d / 2 - .4), h0, w, d, h, 'entrance'); }   // solid as drawn (v110.47 QA)
    const fe = { ...e, a: [m[0] - e.d[0] * 2.4 + e.n[0] * 2.25, m[1] - e.d[1] * 2.4 + e.n[1] * 2.25], b: [m[0] + e.d[0] * 2.4 + e.n[0] * 2.25, m[1] + e.d[1] * 2.4 + e.n[1] * 2.25], l: 4.8 };
    k.band(fe, 0, 6.2, ROW.lobby, '#ffffff', .02);
    k.panel(fe, H + .6, H + 1.8, blue, .03);
    for (const s of [-7.5, 7.5]) { const p = [m[0] + e.d[0] * s + e.n[0] * 6, m[1] + e.d[1] * s + e.n[1] * 6]; t.trim.beam([p[0], 0, p[1]], [p[0], 12, p[1]], .08, '#e8e8e8', 6); k.tris += 12; t.props?.add(p[0], p[1], .08, 12, 'flagpole'); }
  }
  return k.tris;
}

// ---------------------------------------------------------------- Bayshore Landing: Monty's Raw Bar and Sushi Maki
function palapa(t, k, x, z, r, h) {
  for (const a of [0, 1, 2, 3]) { const ang = a / 4 * Math.PI * 2 + .4; k.columns([[x + Math.cos(ang) * r * .62, z + Math.sin(ang) * r * .62]], 0, h * .55, .16, '#6b4a30'); }
  const N = 12, eave = h * .5, rim = [];
  k.tris += thatch(t.trim, x, z, r, eave, h);   // v110.76: layers over the plain roof below
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; rim.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
  for (let i = 0; i < N; i++) {
    const p = rim[i], q = rim[(i + 1) % N], mx = (p[0] + q[0]) / 2 - x, mz = (p[1] + q[1]) / 2 - z, ml = Math.hypot(mx, mz);
    const v = [mx / ml * (h - eave), r, mz / ml * (h - eave)], vl = Math.hypot(...v), nrm = v.map(c => c / vl);
    t.trim.polygon([[p[0], eave, p[1]], [q[0], eave, q[1]], [x, h, z]], i % 2 ? '#a8864f' : '#9c7a45', [nrm, nrm, nrm]);
    t.trim.polygon([[x, h - .3, z], [q[0], eave + .05, q[1]], [p[0], eave + .05, p[1]]], '#5e4529', [[0, -1, 0], [0, -1, 0], [0, -1, 0]]);
    k.tris += 2;
    // ragged thatch skirt
    const sk = [[p[0], eave, p[1]], [q[0], eave, q[1]], [q[0] + mx / ml * .3, eave - .55, q[1] + mz / ml * .3], [p[0] + mx / ml * .3, eave - .55, p[1] + mz / ml * .3]];
    t.trim.polygon(sk, '#8e6c3c', [0, 1, 2, 3].map(() => [mx / ml, 0, mz / ml])); k.tris += 2;
  }
}
function bayshoreLanding(t, ring, ctx, seed) {
  const k = kit(t);
  k.tris += addBuilding(t, ring, { h: 11, kind: 'deco', seed, wall: '#f5f2ea', faces: ctx.faces });
  // Monty's palapas and raw-bar deck on the water side
  const E = edgesOf(clean(ring)), w = longest(E, e => looksAt(ctx, e, [ctx.S.WATER, ctx.S.DOCK], 40)) || longest(E);
  if (w) {
    const n = Math.max(2, Math.min(4, Math.floor(w.l / 14)));
    const deckA = k.at(w, .08), deckB = k.at(w, .92);
    k.quad(t.trim, [k.P(deckA, w.n, .5, .14), k.P(deckB, w.n, .5, .14), k.P(deckB, w.n, 12, .14), k.P(deckA, w.n, 12, .14)], '#9a7552', up);
    for (let i = 0; i < n; i++) { const p = k.at(w, (i + .5) / n); palapa(t, k, p[0] + w.n[0] * 7.5, p[1] + w.n[1] * 7.5, 5.8, 7.6); }
  }
  return k.tris;
}
function sushiMaki(t, ring, ctx) {
  const k = kit(t), r = clean(ring), E = edgesOf(r), H = 5.2;
  for (const e of E) {
    const street = e.l > 3 && looksAt(ctx, e, [ctx.S.ROAD, ctx.S.PAVE], 16);
    k.band(e, 0, 3.6, street ? ROW.shop : ROW.blank, street ? '#ffffff' : '#4a4b4f');
    k.band(e, 3.6, H, ROW.blank, '#3d3e42');
    if (street) { k.panel(e, 3.75, 4.6, '#c8202f', .06, .1, .9); k.slab(e, 3.1, 1.4, .18, '#1d1d1f', 0, '#2c2c2e'); }
  }
  for (const e of E) k.slab(e, H - .25, .3, .35, '#26272a', .3);
  k.flat(r, H + .1, '#9a9a96'); k.roof(r, H + .1, 2, { kind: 'shop', wall: '#26272a', high: .45 });
  return k.tris;
}

// ---------------------------------------------------------------- Coral Reef Yacht Club
function clubhouse(t, ring, ctx, seed) {
  const k = kit(t), r = clean(ring), E = edgesOf(r), FH = 3.6, H = 2 * FH, white = '#f8f4ea';
  for (let s = 0; s < 2; s++) for (const e of E) k.band(e, s * FH, (s + 1) * FH, e.l > 2.6 ? ROW.villa : ROW.blank, white);
  // arched loggia to the marina
  const w = longest(E, e => looksAt(ctx, e, [ctx.S.WATER, ctx.S.DOCK], 40)) || longest(E);
  for (const e of E) if (e.l > 6 && (e === w || e.l > 14)) { const n = Math.floor(e.l / 3.4); for (let i = 0; i < n; i++) k.arch(e, (i + .5) / n, 2.2, 0, 2.3, '#3b3a36', '#ffffff', .1); }
  for (const e of E) k.slab(e, FH - .2, .3, .22, '#ffffff', .3);
  k.hipRoof(r, H, Math.min(3, Math.sqrt(Math.abs(area(r))) * .14), '#b8613f', .8);
  // v110.76: a lantern on the roof, at the footprint's middle when that is inside it
  { const c = centroid(r), rise = Math.min(3, Math.sqrt(Math.abs(area(r))) * .14); if (inside(r, c[0], c[1])) k.tris += lantern(t.trim, c[0], H + rise - .5, c[1]); }
  // flagpole with the burgee
  if (w) { const p = k.at(w, .5), f = [p[0] + w.n[0] * 9, p[1] + w.n[1] * 9]; t.trim.beam([f[0], 0, f[1]], [f[0], 14, f[1]], .08, '#ededed', 6);
    t.trim.polygon([[f[0], 13.9, f[1]], [f[0] + w.d[0] * 1.8, 13.4, f[1] + w.d[1] * 1.8], [f[0], 12.9, f[1]]], '#1f3f86', null); t.trim.polygon([[f[0], 12.9, f[1]], [f[0] + w.d[0] * 1.8, 13.4, f[1] + w.d[1] * 1.8], [f[0], 13.9, f[1]]], '#1f3f86', null); k.tris += 14; }
  return k.tris;
}
function clubAnnex(t, ring, ctx, seed) {
  return addBuilding(t, ring, { h: 5.5, kind: 'villa', seed: seed * 4 + 1, wall: '#f8f4ea' });   // seed % 5 -> terracotta roof variants
}

// ---------------------------------------------------------------- US Sailing Center Miami
function sailboat(t, k, x, z, hd) {
  const c = Math.cos(hd), s = Math.sin(hd);
  k.tris += dinghy(t.trim, x, z, hd);   // v110.76
  t.props?.addBox(x, z, hd, 1.7, 5.2, 1.5, 'boat on trailer');   // v110.47 (QA): the trailer and the hull on it are solid
}
function usSailing(t, ring, ctx, seed) {
  const k = kit(t), r = clean(ring), E = edgesOf(r), FH = 4.2, H = 2 * FH, clad = '#d3d9dd';
  const w = longest(E, e => looksAt(ctx, e, [ctx.S.WATER, ctx.S.DOCK], 40)) || longest(E);
  for (const e of E) {
    k.band(e, 0, FH, ROW.blank, clad); k.band(e, FH, H, e.l > 3 ? ROW.punched : ROW.blank, clad);
    // ribbed metal cladding
    const n = Math.floor(e.l / .9); for (let i = 1; i < n; i++) { const p = k.at(e, i / n); k.quad(t.trim, [k.P([p[0] - e.d[0] * .05, p[1] - e.d[1] * .05], e.n, .04, .2), k.P([p[0] + e.d[0] * .05, p[1] + e.d[1] * .05], e.n, .04, .2), k.P([p[0] + e.d[0] * .05, p[1] + e.d[1] * .05], e.n, .04, FH - .3), k.P([p[0] - e.d[0] * .05, p[1] - e.d[1] * .05], e.n, .04, FH - .3)], '#b9c0c5', [e.n[0], 0, e.n[1]]); }
    k.panel(e, H - 1.1, H + .4, '#1f4f8f', .05);
  }
  // roll-up doors on the water side
  if (w) { const n = Math.max(1, Math.floor(w.l / 7)); for (let i = 0; i < n; i++) { const u = (i + .5) / n, hw = 2.4 / w.l;
    k.panel(w, .05, 3.6, '#7d858c', .08, u - hw, u + hw); for (let j = 1; j < 9; j++) k.panel(w, j * .4, j * .4 + .05, '#5b6268', .1, u - hw, u + hw); } }
  k.flat(r, H + .42, '#aeb4b8'); k.roof(r, H + .42, 3, { kind: 'shop' });
  // boat hoists and the staging yard
  if (w) {
    for (const u of [.25, .75]) { const p = k.at(w, u), b = [p[0] + w.n[0] * 9, p[1] + w.n[1] * 9];
      t.trim.beam([b[0], 0, b[1]], [b[0], 7, b[1]], .22, '#e2b13c', 6); t.props?.add(b[0], b[1], .22, 7, 'hoist post'); t.trim.beam([b[0], 6.8, b[1]], [b[0] + w.n[0] * 4.5, 6.8, b[1] + w.n[1] * 4.5], .16, '#e2b13c', 6);
      t.trim.beam([b[0] + w.n[0] * 4.3, 6.7, b[1] + w.n[1] * 4.3], [b[0] + w.n[0] * 4.3, 3, b[1] + w.n[1] * 4.3], .03, '#333333', 4); k.tris += 32; }
    const back = longest(E, e => e !== w && !looksAt(ctx, e, [ctx.S.WATER], 14)), hd = Math.atan2(w.n[0], w.n[1]);
    if (back) for (let i = 0; i < 4; i++) { const p = k.at(back, (i + .5) / 4); sailboat(t, k, p[0] + back.n[0] * 7, p[1] + back.n[1] * 7, hd); }
  }
  return k.tris;
}

// ---------------------------------------------------------------- CocoWalk
function cocowalk(t, ring, ctx, H) {
  const k = kit(t), r = clean(ring), E = edgesOf(r), FH = 4.6, retail = 3 * FH, wood = '#b07a4f';
  for (const e of E) {
    const street = e.l > 4 && looksAt(ctx, e, [ctx.S.ROAD, ctx.S.PAVE], 18);
    k.band(e, 0, FH, street ? ROW.shop : ROW.lobby, '#ffffff');
    for (let s = 1; s < 3; s++) {
      const y = s * FH;
      k.band(e, y, y + FH, (s + Math.round(e.l)) % 3 ? ROW.punched : ROW.condo, '#fbfaf6');
      // timber screens over part of each long upper facade
      if (e.l > 9) { const n = Math.floor(e.l * .4 / .45), u0 = (s + Math.round(e.l)) % 2 ? .05 : .55;
        for (let i = 0; i < n; i++) { const u = u0 + (i + .5) / n * .4; k.panel(e, y + .3, y + FH - .35, i % 2 ? wood : shade(wood, .86), .35, u - .14 / e.l, u + .14 / e.l); } }
      k.slab(e, y - .3, 1.5, .3, '#fbfbf8', 1.5, '#d7d9d6');        // deep white eyebrows
    }
    if (street && e.l > 6) k.slab(e, 3.4, 1.1, .2, '#2d3236', 0);       // shopfront canopy line
  }
  for (const e of E) k.slab(e, retail - .3, .5, .7, '#fbfbf8', .5);
  k.flat(r, retail + .02, '#cfd1cc');
  const garden = offsetRing(r, -3.5); if (garden) k.flat(garden, retail + .08, '#6f9a54');
  // One CocoWalk office block over the middle
  let tower = null;
  { // a block centred on the parcel, squared to its longest side, shrunk until it sits inside the footprint
    const L = longest(E), xs = r.map(p => p[0]), zs = r.map(p => p[1]);
    let c = centroid(r), best = -1;      // the point deepest inside the footprint
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 2) for (let z = Math.min(...zs); z < Math.max(...zs); z += 2) {
      if (!inside(r, x, z)) continue; const dd = Math.min(...E.map(e => segDist(e.a, e.b, [x, z]))); if (dd > best) { best = dd; c = [x, z]; }
    }
    for (let f = 1; f > .3 && !tower; f *= .85) {
      const a = 24 * f, b = 16 * f, q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [c[0] + L.d[0] * u + L.n[0] * v, c[1] + L.d[1] * u + L.n[1] * v]);
      if (q.every(p => inside(r, p[0], p[1]) && E.every(e => segDist(e.a, e.b, p) > 6))) tower = q;
    }
  }
  if (tower && H > retail + 4) {
    const TE = edgesOf(tower), floors = Math.max(2, Math.round((H - retail) / 3.9)), fh = (H - retail) / floors;
    for (let s = 0; s < floors; s++) for (const e of TE) { k.band(e, retail + s * fh, retail + (s + 1) * fh, e.l > 3 ? ROW.condo : ROW.blank, '#f4f6f6'); k.slab(e, retail + (s + 1) * fh - .3, .9, .3, '#fbfbf8', .9); }
    k.flat(tower, H + .02, '#d9dad6'); k.roof(tower, H + .02, 8, { floors: 4, wall: '#fbfbf8', high: .7 });
  }
  k.roof(garden || r, retail + (garden ? .08 : .02), 9, { garden: true, avoid: tower ? [offsetRing(tower, 1) || tower] : [] });
  return k.tris;
}

// ---------------------------------------------------------------- Courtyard by Marriott Coconut Grove
function courtyard(t, ring, ctx, seed) {
  const k = kit(t), H = 15 * 3.3;
  k.tris += addBuilding(t, ring, { h: H, kind: 'office', seed: seed - (seed % 2), wall: '#eadcc4', faces: ctx.faces });
  const E = edgesOf(clean(ring)), e = longest(E, e => looksAt(ctx, e, [ctx.S.ROAD], 24)) || longest(E);
  if (e) { const a = k.at(e, .5); k.slab({ ...e, a: k.at(e, .5 - 5 / e.l), b: k.at(e, .5 + 5 / e.l) }, 4.4, 7, .5, '#f4efe4', 0, '#e2d8c6');
    k.columns([-4, 4].map(s => [a[0] + e.d[0] * s + e.n[0] * 6.4, a[1] + e.d[1] * s + e.n[1] * 6.4]), 0, 4.4, .3, '#efe8da'); }
  return k.tris;
}

/* id -> builder(t, ring, ctx, b). Footprints in SKIP are floor-plate parts already drawn by a landmark. */
export const LANDMARKS = {
  w1529521451: (t, r, c) => grandBay(t, r, c, 'w1528212240', 1),
  w1529521452: (t, r, c) => grandBay(t, r, c, 'w1528212261', 1),
  w435808547: (t, r, c, b) => ritz(t, r, c, b.h),
  r6474399: (t, r, c, b) => mayfair(t, r, c, b.h),
  w435746373: (t, r, c) => cityHall(t, r, c),
  w483500395: (t, r, c, b) => bayshoreLanding(t, r, c, c.seed),
  w749259902: (t, r, c) => sushiMaki(t, r, c),
  w436108009: (t, r, c) => clubhouse(t, r, c, c.seed),
  w435746001: (t, r, c) => clubAnnex(t, r, c, c.seed),
  w435883624: (t, r, c) => clubAnnex(t, r, c, c.seed),
  w435529572: (t, r, c) => clubAnnex(t, r, c, c.seed),
  w435745046: (t, r, c) => clubAnnex(t, r, c, c.seed),
  w435844342: (t, r, c) => usSailing(t, r, c, c.seed),
  w483481841: (t, r, c, b) => cocowalk(t, r, c, b.h),
  w916266981: (t, r, c) => courtyard(t, r, c, c.seed)
};
export const LANDMARK_SKIP = { has: id => /^w15282122\d\d$/.test(id) };   // every single-storey floor part of the two towers
export { PALETTE };
