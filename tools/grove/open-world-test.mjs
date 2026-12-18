/* Claude (v110.113): Open Roads' generator (node tools/grove/open-world-test.mjs): dist/open-world.mjs. */
import { makeOpenWorld, OPEN } from '../../dist/open-world.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
const W = makeOpenWorld(1), R = 4000;
const es = W.edgesIn(-R, -R, R, R);

// 1. the same seed is the same world; another seed is another
{ const W2 = makeOpenWorld(1), W3 = makeOpenWorld(2), pts = [[0, 0], [1234, -567], [-3300, 2100], [90000, -45000]];
  const same = pts.every(([x, z]) => W.heightAt(x, z) === W2.heightAt(x, z)), differ = pts.some(([x, z]) => Math.abs(W.heightAt(x, z) - W3.heightAt(x, z)) > .5);
  out(same && differ, 'deterministic from the seed (any distance)', `${pts.length} points, 90 km out included`); }
// 2. grade and junctions
{ let worst = 0, endErr = 0, flat = 0;
  for (const e of es) { endErr = Math.max(endErr, Math.abs(e.y[0] - e.a.y), Math.abs(e.y.at(-1) - e.b.y));
    for (let k = 1; k < e.pts.length; k++) { worst = Math.max(worst, Math.abs(e.y[k] - e.y[k - 1]) / (e.S[k] - e.S[k - 1])); if (e.S[k] <= 10) flat = Math.max(flat, Math.abs(e.y[k] - e.a.y)); } }
  out(worst <= OPEN.GRADE + 1e-6, 'no road steeper than the grade limit', `${es.length} roads · worst ${(worst * 100).toFixed(1)}%`);
  out(endErr < 1e-6 && flat < 1e-6, 'roads meet their junctions level (flat last 10 m)', `height error ${endErr.toFixed(4)} m`); }
// 3. no two roads cross except at a junction
{ const inter = (p, q, r, s) => { const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]); if (Math.abs(d) < 1e-9) return null; const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d; return t > 0 && t < 1 && u > 0 && u < 1 ? [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] : null; };
  let bad = 0;
  for (let a = 0; a < es.length; a++) for (let b = a + 1; b < es.length; b++) { const A = es[a], B = es[b]; if (A.x1 < B.x0 || B.x1 < A.x0 || A.z1 < B.z0 || B.z1 < A.z0) continue;
    for (let i = 1; i < A.pts.length; i++) for (let j = 1; j < B.pts.length; j++) { const x = inter(A.pts[i - 1], A.pts[i], B.pts[j - 1], B.pts[j]);
      if (x && ![A.a, A.b, B.a, B.b].some(n => Math.hypot(n.x - x[0], n.z - x[1]) < 4)) bad++; } }
  out(bad === 0, 'roads only cross at junctions', `${bad} stray crossings`); }
// 4. every junction is reachable (one network), with 3 or 4 roads, never sharply angled
{ const js = W.junctionsIn(-R, -R, R, R), key = n => n.x.toFixed(2) + ',' + n.z.toFixed(2), adj = new Map();
  for (const e of es) { for (const [p, q] of [[e.a, e.b], [e.b, e.a]]) { if (!adj.has(key(p))) adj.set(key(p), []); adj.get(key(p)).push(key(q)); } }
  const seen = new Set([key(js[0])]), queue = [key(js[0])]; while (queue.length) for (const n of adj.get(queue.shift()) || []) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  const inner = js.filter(j => Math.abs(j.x) < R - 700 && Math.abs(j.z) < R - 700), deg = inner.map(j => j.roads.length);
  let minAng = 9; for (const j of inner) { const hs = j.roads.map(e => e.a === j || (e.a.x === j.x && e.a.z === j.z) ? Math.atan2(e.pts[4][0] - e.pts[0][0], e.pts[4][1] - e.pts[0][1]) : Math.atan2(e.pts.at(-5)[0] - e.pts.at(-1)[0], e.pts.at(-5)[1] - e.pts.at(-1)[1]));
    for (let p = 0; p < hs.length; p++) for (let q = p + 1; q < hs.length; q++) minAng = Math.min(minAng, Math.abs(Math.atan2(Math.sin(hs[p] - hs[q]), Math.cos(hs[p] - hs[q])))); }
  out(inner.every(j => seen.has(key(j))), 'one connected network (every junction reachable)', `${inner.length} junctions · ${seen.size} reached`);
  out(deg.every(d => d >= 3) && deg.some(d => d === 3) && deg.some(d => d === 4), 'T junctions and crossroads, no dead ends', `3-way ${deg.filter(d => d === 3).length} · 4-way ${deg.filter(d => d === 4).length}`);
  out(minAng > 50 * Math.PI / 180, 'roads leave a junction at least 50 degrees apart', `${(minAng * 57.3).toFixed(0)}°`); }
// 5. the ground: continuous, on the road equal to the road, the grid equals the point query
{ let step = 0; for (let x = -1500; x < 1500; x += .5) step = Math.max(step, Math.abs(W.heightAt(x, 333) - W.heightAt(x + .5, 333)), Math.abs(W.heightAt(-222, x) - W.heightAt(-222, x + .5)));
  out(step < .36, 'the ground has no steps (0.5 m apart along two 3 km lines)', `largest change ${step.toFixed(3)} m`);
  let off = 0; for (const e of es.slice(0, 60)) for (let k = 0; k < e.pts.length; k += 7) off = Math.max(off, Math.abs(W.heightAt(...e.pts[k]) - e.y[k]));
  out(off < .02, 'on the asphalt the ground is the road', `worst ${off.toFixed(3)} m`);
  const { H } = W.heightGrid(400, -200, 200, 40); let d = 0; for (let j = 0; j <= 40; j += 5) for (let i = 0; i <= 40; i += 5) d = Math.max(d, Math.abs(H[j * 41 + i] - W.heightAt(400 + i * 5, -200 + j * 5)));
  out(d < 1e-6, 'heightGrid matches heightAt', `${d}`); }
// 6. surfaces
{ const e = es.find(q => q.art), m = e.pts[Math.floor(e.pts.length / 2)], h = Math.atan2(e.pts[Math.floor(e.pts.length / 2) + 1][0] - m[0], e.pts[Math.floor(e.pts.length / 2) + 1][1] - m[1]), at = o => W.surfaceAt(m[0] - Math.cos(h) * o, m[1] + Math.sin(h) * o).name;
  out(at(0) === 'asphalt' && at(e.hw - .3) === 'asphalt' && at(e.hw + .7) === 'kerb' && at(e.hw + 4) === 'grass', 'asphalt, gravel shoulder, then grass', [0, e.hw - .3, e.hw + .7, e.hw + 4].map(at).join(' · ')); }
// 7. the garage: on the first road, its drive paved, nothing in the way
{ const G = W.garage, sp = W.spawn, trees = W.treesIn(Math.floor(G.x / 200) * 200, Math.floor(G.z / 200) * 200, 200);
  out(W.surfaceAt(sp.x, sp.z).name === 'concrete' && W.surfaceAt(...G.drive[1]).name !== 'grass' && !trees.some(t => Math.hypot(t.x - G.x, t.z - G.z) < 30), 'the garage: paved drive to the road, no trees on it', `spawn ${W.surfaceAt(sp.x, sp.z).name}`);
  const flat = Math.abs(W.heightAt(sp.x, sp.z) - G.y) + Math.abs(W.heightAt(G.door.x, G.door.z) - G.y);
  out(flat < .05, 'the garage stands on level ground', `${flat.toFixed(3)} m`); }
// 8. trees and houses keep off the roads
{ let bad = 0, n = 0; for (let tx = -600; tx < 600; tx += 200) for (let tz = -600; tz < 600; tz += 200) for (const t of W.treesIn(tx, tz, 200)) { n++; const r = W.nearest(t.x, t.z, 20); if (r && r.d < r.hw + 6) bad++; }
  let hb = 0, hn = 0; for (const e of es) for (const h of e.houses) { hn++; const r = W.nearest(h.x, h.z, 30); if (r && r.d < r.hw + h.d / 2 + 4) hb++; }
  out(n > 300 && bad === 0, 'trees clear of the roads', `${n} trees`); out(hn > 20 && hb === 0, 'farmhouses set back from the roads', `${hn} houses`); }
// 9. forgetting and coming back gives the same world
{ const p = [2000, 1500], before = W.heightAt(...p); W.forget(-30000, -30000); const after = W.heightAt(...p);
  out(Math.abs(before - after) < 1e-9 && W.stats().edges < es.length, 'forget far roads, regenerate them the same', `${before.toFixed(3)} = ${after.toFixed(3)}`); }
// 9b. Claude (v110.115): neighbouring tiles agree along their shared edges, negative coordinates included
{ let d = 0; for (const [x, z] of [[-1400, -1000], [-200, -3400], [600, 200]]) { const A = W.heightGrid(x, z, 200, 40).H, Bx = W.heightGrid(x + 200, z, 200, 40).H, Bz = W.heightGrid(x, z + 200, 200, 40).H;
    for (let k = 0; k <= 40; k++) d = Math.max(d, Math.abs(A[k * 41 + 40] - Bx[k * 41]), Math.abs(A[40 * 41 + k] - Bz[k])); }
  out(d < 1e-9, 'tiles agree along their shared edges (negative coordinates too)', `worst ${d}`); }
// 9c. the same roads whatever order the areas are made in
{ const sig = (Wd, x0, z0, x1, z1) => Wd.edgesIn(x0, z0, x1, z1).map(e => e.key + ':' + e.pts.length + ':' + e.y.at(-1).toFixed(4)).sort().join('|');
  const A = makeOpenWorld(1), B = makeOpenWorld(1);
  A.edgesIn(-7000, -7000, -3000, -3000); A.edgesIn(-5000, -5000, -1000, -1000);
  B.edgesIn(-5000, -5000, -1000, -1000); B.edgesIn(-7000, -7000, -3000, -3000); B.edgesIn(2000, 2000, 3000, 3000);
  const a = sig(A, -6000, -6000, -2000, -2000), b = sig(B, -6000, -6000, -2000, -2000);
  out(a === b && a.length > 100, 'the same roads in any loading order (negative coordinates)', `${a.split('|').length} roads`); }
// 10. speed
{ const t0 = performance.now(); for (let k = 0; k < 4000; k++) W.heightAt(Math.random() * 3000, Math.random() * 3000); const per = (performance.now() - t0) / 4000 * 1000;
  const t1 = performance.now(); W.heightGrid(1000, 1000, 200, 40); const tile = performance.now() - t1;
  out(per < 200 && tile < 120, 'fast enough to stream', `${per.toFixed(0)} µs per height · ${tile.toFixed(0)} ms per fine tile`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
