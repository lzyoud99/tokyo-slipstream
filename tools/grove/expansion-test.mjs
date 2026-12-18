/* Claude (v110.115): the Grove expansion (node tools/grove/expansion-test.mjs): dist/grove-expansion.mjs on the real
 * raster, terrain and design. Checks the three seams against the authored streets, that each way out is open, that the
 * gates share one network with a loop over several cells, that nothing stands on water, I-95, the airport or the runway,
 * that the answers do not depend on the order areas are made in (negative coordinates too) or on forget(), and that the
 * authored map's answers are unchanged. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { buildTerrain } from '../../dist/grove-terrain.mjs';
import { makeGroveExpansion, groveAuthored, EXP } from '../../dist/grove-expansion.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(60) + ' ' + info); };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), T = buildTerrain(R);
const authored = groveAuthored({ data, design, raster: R, terrain: T }), make = () => makeGroveExpansion({ seed: 1, authored, links: design.links });
const X = make();
// the page's unified answers: authored where the map has something, generated beyond
const surf = (x, z) => X.owns(x, z) ? X.surfaceAt(x, z) : SURFACE[R.codeAt(x, z)];
const segX = (p, q, a, b) => { const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]); if (Math.abs(d) < 1e-9) return false; const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d, u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
const ang = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

// 1. the seams
for (const L of design.links) {
  const g = X.gates.find(q => q.link.id === L.id), r = g?.road;
  if (!r) { out(false, `${L.id} ${L.name}: has a gate road`); continue; }
  const h0 = Math.atan2(r.pts[1][0] - r.pts[0][0], r.pts[1][1] - r.pts[0][1]), dy = Math.abs(r.y[0] - T.at(L.x, L.z));
  out(Math.hypot(r.pts[0][0] - L.x, r.pts[0][1] - L.z) < 1e-6 && ang(h0 - L.heading) < .01 && r.hw === L.hw && dy < .05,
    `${L.id} ${L.name}: seam position, heading, width, height`, `(${L.x.toFixed(1)}, ${L.z.toFixed(1)}) hw ${L.hw.toFixed(1)} · heading err ${ang(h0 - L.heading).toFixed(4)} · dy ${dy.toFixed(3)} m`);
  // 2. the way out: from the authored street end, through the seam, 60 m along the gate road
  const path = [L.from, [L.x, L.z]]; for (let s = 2; s <= 60; s += 2) { const p = X.pointAt(r, s); path.push([p.x, p.z]); }
  let bad = [];
  for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n, sf = surf(x, z); if (sf.solid || !X.owns(x, z) && R.codeAt(x, z) === S.OUT || (X.owns(x, z) && sf !== SURFACE[S.ROAD])) bad.push(`${sf.name}@${x.toFixed(0)},${z.toFixed(0)}`); }
    for (const w of design.barriers) for (let i = 1; i < w.length; i++) if (segX(a, b, w[i - 1], w[i])) bad.push('barrier'); }
  const ob = path.slice(2).map(([x, z]) => X.obstacle(x, z, L.heading, 1, 2.3)).filter(Boolean);
  out(!bad.length && !ob.length, `${L.id}: open road from the street end through the seam`, bad.length ? bad.slice(0, 4).join(' ') + ` (${bad.length})` : ob.length ? `${ob.length} obstacles: ${ob[0].p.kind}` : `${path.length} points, no barrier`);
}

// 3. one network: the gates connected, a loop over several cells
const box = X.gates.reduce((b, g) => [Math.min(b[0], g.link.x), Math.min(b[1], g.link.z), Math.max(b[2], g.link.x), Math.max(b[3], g.link.z)], [1e9, 1e9, -1e9, -1e9]);
const G = X.graphIn(box[0] - 1600, box[1] - 1600, box[2] + 1600, box[3] + 1600);
const seamNode = L => G.node(L.x, L.z);
function route(a, b, avoid = new Set()) {
  const dist = new Map([[a, 0]]), prev = new Map(), todo = [a];
  while (todo.length) { todo.sort((p, q) => dist.get(p) - dist.get(q)); const n = todo.shift(); if (n === b) break;
    for (const e of n.out) { if (avoid.has(n.k + '|' + e.n.k)) continue; const d = dist.get(n) + e.L; if (d < (dist.get(e.n) ?? 1e18)) { if (!dist.has(e.n)) todo.push(e.n); dist.set(e.n, d); prev.set(e.n, [n, e]); } } }
  if (!prev.has(b)) return null; const es = [], ns = [b]; for (let n = b; n !== a; n = prev.get(n)[0]) { es.unshift(prev.get(n)[1]); ns.unshift(prev.get(n)[0]); } return { L: dist.get(b), es, ns };
}
const [gA, gB, gC] = ['A', 'B', 'C'].map(id => design.links.find(l => l.id === id)).map(seamNode);
const AB = gA && gB && route(gA, gB), AC = gA && gC && route(gA, gC);
const cells = rt => new Set(rt.es.flatMap(e => e.pts.map(p => Math.floor(p[0] / EXP.CELL) + ',' + Math.floor(p[1] / EXP.CELL)))).size;
out(!!(AB && AC), 'the three gates are one network', AB && AC ? `A to B ${(AB.L / 1000).toFixed(2)} km · A to C ${(AC.L / 1000).toFixed(2)} km · ${G.nodes.length} graph nodes` : `${!!gA} ${!!gB} ${!!gC}`);
// a loop: out at A, home by a different street (avoiding A to B's roads except the gates), through several cells
const used = new Set(AB ? AB.es.flatMap((e, k) => k < 2 || k >= AB.es.length - 2 ? [] : [AB.ns[k].k + '|' + AB.ns[k + 1].k, AB.ns[k + 1].k + '|' + AB.ns[k].k]) : []), alt = AB && route(gA, gB, used);   // shares at most the two streets at each end
out(!!alt && cells(alt) >= 4 && alt.L < AB.L * 3, 'a second way from A to B (a loop) across several cells', alt ? `${(alt.L / 1000).toFixed(2)} km (first way ${(AB.L / 1000).toFixed(2)}) · ${cells(alt)} cells` : `none (A to B is ${AB?.es.length} edges)`);
globalThis.__loop = alt;
// roads cross only where the graph has a junction
{ const A = X.areaIn(box[0] - 800, box[1] - 800, box[2] + 1200, box[3] + 800), rs = [...A.roads, ...A.gates.map(g => g.road), ...A.quads.flatMap(Q => Q.roads)], hit = [];
  const ix = (p, q, a, b) => { const d = (q[0] - p[0]) * (b[1] - a[1]) - (q[1] - p[1]) * (b[0] - a[0]); if (Math.abs(d) < 1e-9) return null; const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / d, u = ((a[0] - p[0]) * (q[1] - p[1]) - (a[1] - p[1]) * (q[0] - p[0])) / d; return t > 0 && t < 1 && u > 0 && u < 1 ? [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] : null; };
  const nodesNear = (x, z) => G.nodes.some(n => Math.abs(n.x - x) < 6 && Math.abs(n.z - z) < 6) || X.junctionAt(x, z);
  for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) { const P = rs[a], Q = rs[b]; if (P.x1 < Q.x0 || Q.x1 < P.x0 || P.z1 < Q.z0 || Q.z1 < P.z0) continue;
    for (let i = 1; i < P.pts.length; i++) for (let j = 1; j < Q.pts.length; j++) { const x = ix(P.pts[i - 1], P.pts[i], Q.pts[j - 1], Q.pts[j]); if (x && !nodesNear(...x)) hit.push(P.key + ' x ' + Q.key + ' @' + x.map(v => v.toFixed(0))); } }
  out(!hit.length, 'roads cross only at junctions', `${rs.length} roads${hit.length ? ' · ' + hit.length + ': ' + hit.slice(0, 3).join(' · ') : ''}`); }
if (process.env.DIAG && alt) console.log('loop', alt.ns.map(n => n.x.toFixed(0) + ',' + n.z.toFixed(0)).join(' '));
if (process.env.DIAG) { console.log(AB.es.map(e => e.r.key).join(' ')); for (const g of X.gates) { const n = g.node; console.log(g.link.id, n.key, n.x.toFixed(0), n.z.toFixed(0), X.roadsAt(n).map(r => r.key).join(' ')); } }

// 4. nothing on water, I-95, the airport or the runway; lots and trees off the roads
{ const A = X.areaIn(box[0] - 1600, box[1] - 1600, box[2] + 1600, box[3] + 1600); let lots = 0, trees = 0, bad = [];
  const dpoly = (x, z, l) => { let d = 1e9; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
  for (const Q of A.quads) { for (const l of Q.lots) { lots++; for (const [x, z] of X.obbCorners(l)) if (!X.land(x, z)) bad.push('lot'); const n = X.nearest(l.x, l.z, 30); if (n && n.d < n.hw + 2) bad.push('lot on road'); }
    for (const t of Q.trees) { trees++; if (!X.land(t.x, t.z)) bad.push('tree'); const n = X.nearest(t.x, t.z, 10); if (n && n.d < n.hw + .3) bad.push('tree on road ' + n.r.cls); }
    for (const l of Q.lamps) { const n = X.nearest(l.x, l.z, 10); if (n && n.d < n.hw + .3) bad.push('streetlight on road ' + n.r.cls); } }
  for (const r of [...A.roads, ...A.quads.flatMap(Q => Q.roads)]) for (const [x, z] of r.pts) { if (X.waterAt(x, z)) bad.push('road in water'); if (dpoly(x, z, authored.i95) < 30) bad.push('road on I-95'); if (authored.runway && dpoly(x, z, authored.runway) < 100) bad.push('road near runway'); }
  const kinds = [...new Set(bad)];
  out(!bad.length && lots > 200 && trees > 200, 'nothing on water, I-95, airport, runway or roads', `${lots} lots · ${trees} trees · ${A.roads.length} lattice + ${A.quads.reduce((s, Q) => s + Q.roads.length, 0)} local roads${bad.length ? ' · ' + bad.length + ' bad: ' + kinds.slice(0, 5).join(', ') : ''}`); }

// 5. order independence (negative coordinates too) and forget()
{ const probe = W => { const s = []; for (let x = -2200; x <= 2600; x += 97) for (let z = -1800; z <= 2600; z += 103) { const o = W.obstacle(x, z, .3, 1, 2.3); s.push(W.surfaceAt(x, z).name, W.reliefAt(x, z), W.groundAt(x, z).toFixed(4), o ? o.p.kind + o.pen.toFixed(3) : '-'); } return s.join('|'); };
  const W1 = make(), W2 = make();
  W1.areaIn(-2300, -1900, 2700, 2700); const a = probe(W1);
  for (const [x, z] of [[2600, 2600], [-2200, 2600], [800, -1800], [2600, -400], [-1600, 1900]]) W2.areaIn(x - 500, z - 500, x + 500, z + 500); W2.surfaceAt(0, 0); const b = probe(W2);
  W1.forget(30000, 30000); const s1 = W1.stats(); const c = probe(W1);
  out(a === b, 'the same answers in any loading order (negative coordinates too)', `${a.length} chars of probes`);
  out(a === c && s1.quads === 0, 'forget() then regenerate gives the same answers', `after forget: ${JSON.stringify(s1)}`); }

// 6. the authored map is unchanged inside it
{ let diff = 0, owned = 0, n = 0; for (let x = R.x0 + 3; x < R.x0 + R.W * R.cell; x += 37) for (let z = R.z0 + 3; z < R.z0 + R.H * R.cell; z += 41) { if (R.codeAt(x, z) === S.OUT) continue; n++; if (X.owns(x, z) && !design.links.some(L => Math.hypot(x - L.x, z - L.z) < 90)) owned++;   /* a gate road's first metres past its seam are the expansion's */ if (X.groundAt(x, z) !== T.at(x, z)) diff++; }
  out(!diff && !owned, 'authored ground and surfaces unchanged inside the map', `${n} points`); }
// 7. speed
{ const t0 = performance.now(); for (let k = 0; k < 20000; k++) { const x = 600 + Math.random() * 2000, z = -500 + Math.random() * 2000; X.surfaceAt(x, z); X.reliefAt(x, z); X.obstacle(x, z, 0, 1, 2.3); } const per = (performance.now() - t0) / 20000 * 1000;
  out(per < 60, 'fast enough for the physics', `${per.toFixed(1)} µs per surface + relief + obstacle`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
