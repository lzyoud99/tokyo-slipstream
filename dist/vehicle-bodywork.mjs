/* Bodywork (remodel, v110.59): the raised and fitted parts that turn a car's smooth shell and flat graphics into a
 * finished body. dressBody(model, opts) returns a copy of a VehicleModels car with extra parts:
 *   - rolled lips round the wheel arches, sculpted side skirts, a splitter that follows the nose (replacing the flat board)
 *   - raised rims round lamps, grilles and vents, so they read as set into the body
 *   - door shut lines (where the damage panels split), door handles, a fuel flap and wipers
 * Every part is placed by casting onto the car's own skin after it has been scaled to the real car, so nothing here
 * changes the shell, the model's bounds, the wheels or the glass that the hitbox, cockpit, panel split and suspension
 * are measured from: measure those from the undressed model. Model frame: +x = the car's right, +y up, +z forward. */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const smooth = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const box = pts => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (const p of pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], p[i]); mx[i] = Math.max(mx[i], p[i]); } return { mn, mx, size: sub(mx, mn), mid: mn.map((v, i) => (v + mx[i]) / 2) }; };
function newell(v, ids) { const n = [0, 0, 0]; for (let j = 0; j < ids.length; j++) { const a = v[ids[j]], b = v[ids[(j + 1) % ids.length]]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } return n; }

/* the painted skin, for casting: cast(axis, sign, u, v) is the outermost painted point in that direction at the other
 * two coordinates (in x, y, z order), with a smooth normal; null where there is no paint (windows count as paint) */
export function skinOf(model) {
  const part = model.parts.find(p => p.component === 'body'); if (!part) return null;
  const V = part.v, N = V.map(() => [0, 0, 0]), tris = [];
  for (const f of part.faces) { if (f.material !== 'paint' || f.i.length > 4) continue;
    const n = newell(V, f.i); for (const i of f.i) for (let k = 0; k < 3; k++) N[i][k] += n[k];
    for (let j = 1; j < f.i.length - 1; j++) tris.push([f.i[0], f.i[j], f.i[j + 1]]); }
  const normals = N.map(unit), C = .07, index = [0, 1, 2].map(axis => {
    const [a, b] = [0, 1, 2].filter(k => k !== axis), map = new Map();
    tris.forEach((t, q) => { const A = t.map(i => V[i][a]), B = t.map(i => V[i][b]);
      for (let i = Math.floor(Math.min(...A) / C); i <= Math.floor(Math.max(...A) / C); i++) for (let j = Math.floor(Math.min(...B) / C); j <= Math.floor(Math.max(...B) / C); j++) { const k = i * 4096 + j; let l = map.get(k); if (!l) map.set(k, l = []); l.push(q); } });
    return { a, b, map };
  });
  function cast(axis, sign, u, v) {
    const { a, b, map } = index[axis], list = map.get(Math.floor(u / C) * 4096 + Math.floor(v / C)); if (!list) return null;
    let best = null, top = -Infinity;
    for (const q of list) {
      const [i, j, k] = tris[q], P = V[i], Q = V[j], R = V[k], d = (Q[b] - R[b]) * (P[a] - R[a]) + (R[a] - Q[a]) * (P[b] - R[b]); if (Math.abs(d) < 1e-12) continue;
      const w0 = ((Q[b] - R[b]) * (u - R[a]) + (R[a] - Q[a]) * (v - R[b])) / d, w1 = ((R[b] - P[b]) * (u - R[a]) + (P[a] - R[a]) * (v - R[b])) / d, w2 = 1 - w0 - w1;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const x = w0 * P[axis] + w1 * Q[axis] + w2 * R[axis]; if (x * sign <= top) continue; top = x * sign;
      const p = [0, 0, 0]; p[axis] = x; p[a] = u; p[b] = v;
      let n = unit([0, 1, 2].map(c => w0 * normals[i][c] + w1 * normals[j][c] + w2 * normals[k][c])); if (n[axis] * sign < 0) n = n.map(c => -c);
      best = { p, n };
    }
    return best;
  }
  return { cast, bounds: box(V) };
}

/* a strip through matching rows of points; each face is turned to point away from its row's centre */
function sweep(rows, centers, { closed = false, material = 'paint', color, component = 'bodywork', caps = false } = {}) {
  const M = rows[0].length, v = rows.flat(), faces = [], n = rows.length;
  const put = (i, away) => { let nn = newell(v, i); if (Math.hypot(...nn) < 1e-10) return; if (dot(nn, away) < 0) { i = [...i].reverse(); nn = nn.map(x => -x); } faces.push({ i, normal: unit(nn), material, color }); };
  for (let r = 0; r < (closed ? n : n - 1); r++) { const s = (r + 1) % n, c = centers[r].map((x, k) => (x + centers[s][k]) / 2);
    for (let j = 0; j < M - 1; j++) { const ids = [r * M + j, r * M + j + 1, s * M + j + 1, s * M + j], mid = ids.reduce((t, q) => add(t, v[q], .25), [0, 0, 0]); put(ids, sub(mid, c)); } }
  if (caps && !closed) for (const [r, s] of [[0, 1], [n - 1, n - 2]]) put(Array.from({ length: M }, (_, j) => r * M + j), sub(centers[r], centers[s]));
  return faces.length ? { v, faces, closed: true, material, component, crease: .5 } : null;
}
/* a round bar along points (each [point, radius]) */
function bar(points, { sides = 6, material = 'trim', color, component } = {}) {
  const rows = points.map(([p, r], i) => { const d = unit(sub(points[Math.min(points.length - 1, i + 1)][0], points[Math.max(0, i - 1)][0])), u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u);
    return Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * Math.PI * 2; return add(add(p, u, Math.cos(a) * r), w, Math.sin(a) * r); }); });
  return sweep(rows, points.map(q => q[0]), { material, color, component });
}
/* a thin flat line on the skin (drawn like the models' own shut lines) */
function line(points, width, color = '#20262b') {
  const v = [], faces = [];
  points.forEach(({ p, n }, i) => { const d = unit(sub(points[Math.min(points.length - 1, i + 1)].p, points[Math.max(0, i - 1)].p)), o = unit(cross(n, d)); v.push(add(add(p, o, width / 2), n, .0012), add(add(p, o, -width / 2), n, .0012)); });
  for (let i = 0; i < points.length - 1; i++) { const ids = [i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]; let nn = newell(v, ids); if (Math.hypot(...nn) < 1e-10) continue; if (dot(nn, points[i].n) < 0) { ids.reverse(); nn = nn.map(x => -x); } faces.push({ i: ids, normal: unit(nn), material: 'seam', color }); }
  return faces.length ? { v, faces, closed: false, material: 'seam', component: 'bodywork' } : null;
}

/* the closed outlines of a flat graphic that has been clipped onto the skin (its edges that belong to one face only;
 * edges are first split where another face's corner touches them) */
function outlines(part) {
  const id = new Map(), P = [], N = [], key = p => p.map(x => Math.round(x * 4000)).join(',');
  const at = (p, n) => { const k = key(p); let i = id.get(k); if (i === undefined) { i = P.length; id.set(k, i); P.push(p); N.push([0, 0, 0]); } for (let c = 0; c < 3; c++) N[i][c] += n[c]; return i; };
  const loops = part.faces.map(f => { const n = newell(part.v, f.i); return f.i.map(i => at(part.v[i], n)); });
  if (P.length > 900) return [];
  const seen = new Map();
  for (const l of loops) for (let j = 0; j < l.length; j++) {
    const a = l[j], b = l[(j + 1) % l.length]; if (a === b) continue;
    const A = P[a], d = sub(P[b], A), L2 = dot(d, d), on = [[0, a], [1, b]];
    for (let q = 0; q < P.length; q++) { if (q === a || q === b) continue; const e = sub(P[q], A), t = dot(e, d) / L2; if (t <= 1e-4 || t >= 1 - 1e-4) continue; const off = sub(e, d.map(x => x * t)); if (dot(off, off) < 4e-8) on.push([t, q]); }
    on.sort((x, y) => x[0] - y[0]);
    for (let q = 1; q < on.length; q++) { const x = on[q - 1][1], y = on[q][1]; if (x === y) continue; const k = Math.min(x, y) + ':' + Math.max(x, y), s = seen.get(k); if (s) s.n++; else seen.set(k, { n: 1, x, y }); }
  }
  const next = new Map(); for (const e of seen.values()) if (e.n === 1) for (const [x, y] of [[e.x, e.y], [e.y, e.x]]) { if (!next.has(x)) next.set(x, []); next.get(x).push(y); }
  const out = [], used = new Set();
  for (const start of next.keys()) { if (used.has(start) || next.get(start).length !== 2) continue;
    const loop = [start]; used.add(start); let prev = -1, cur = start, ok = false;
    for (let guard = 0; guard < 4000; guard++) { const opts = next.get(cur); if (!opts || opts.length !== 2) break; const to = opts[0] === prev ? opts[1] : opts[0]; if (to === start) { ok = true; break; } if (used.has(to)) break; used.add(to); loop.push(to); prev = cur; cur = to; }
    if (ok && loop.length >= 4) out.push(loop.map(i => ({ p: P[i], n: unit(N[i]) }))); }
  return out;
}
/* drop points closer than `min`, keeping corners */
function thin(loop, min) { const out = []; loop.forEach((q, i) => { const a = loop[(i + loop.length - 1) % loop.length].p, b = loop[(i + 1) % loop.length].p, turn = dot(unit(sub(q.p, a)), unit(sub(b, q.p))); if (!out.length || Math.hypot(...sub(q.p, out.at(-1).p)) > min || turn < .9) out.push(q); }); return out; }

const ROUGH = new Set(['g63', 'raptor', 'rsq8', 'bronco']);          // have their own flares and sills
/* opts: { id, wheels (measureWheels), F (panelFrame), light: only the arches and rims (traffic) } */
export function dressBody(model, { id = '', wheels = [], F = null, light = false } = {}) {
  const skin = skinOf(model); if (!skin || !wheels.length) return model;
  const parts = [...model.parts], extra = [], push = p => { if (p) extra.push(p); }, B = skin.bounds, half = B.mx[0], { cast } = skin;
  const sideAt = (s, y, z) => { const h = cast(0, s, y, z); return h && h.p[0] * s > half * .5 ? h : null; };
  const sill = (s, z) => { for (let y = B.mn[1] + .006; y < .75; y += .008) { const h = sideAt(s, y, z); if (h && Math.abs(h.n[0]) > .35) return { y, x: h.p[0] }; } return null; };
  const fz = Math.max(...wheels.map(w => w.center[2])), rz = Math.min(...wheels.map(w => w.center[2])), dark = '#15181b';

  // ---- rolled lips round the wheel arches
  if (!ROUGH.has(id)) for (const w of wheels) { const s = -w.side, cz = w.center[2], cy = w.R, steps = light ? 15 : 33, runs = [[]];
    for (let k = 0; k < steps; k++) {
      const a = (.03 + .94 * k / (steps - 1)) * Math.PI, cs = Math.cos(a), sn = Math.sin(a); let edge = null;
      for (let r = w.R * 1.01; r < w.R * 1.42; r += .003) if (sideAt(s, cy + sn * r, cz + cs * r)) { edge = r; break; }
      const at = r => sideAt(s, cy + sn * r, cz + cs * r), h0 = edge && at(edge + .004), h1 = edge && at(edge + .018), h2 = edge && at(edge + .034);
      // the lip stops above the sill, where the skin turns under, and wherever the arch edge jumps
      const last = runs.at(-1).at(-1), low = cy + sn * edge < B.mn[1] + .13 || [h0, h1, h2].some(h => h && Math.abs(h.n[0]) < .5), jump = last && Math.abs(last.edge - edge) > .03 || h0 && h2 && Math.abs(h0.p[0] - h2.p[0]) > .03;
      if (!h0 || !h1 || !h2 || low || jump || edge < w.R * 1.03) { if (runs.at(-1).length) runs.push([]); continue; }
      const q = (r, x) => [x, cy + sn * r, cz + cs * r];
      runs.at(-1).push({ edge, c: q(edge + .016, h1.p[0] - s * .03),
        row: e => [q(edge - .003 * e, h0.p[0] - s * .035), q(edge - .003 * e, h0.p[0] + s * (.007 * e - .002)), q(edge + .004, h0.p[0] + s * (.011 * e - .002)), q(edge + .018, h1.p[0] + s * (.009 * e - .002)), q(edge + .034, h2.p[0] - s * .002)] });
    }
    const run = runs.sort((x, y) => y.length - x.length)[0];
    const ease = k => smooth(Math.min(k, run.length - 1 - k) / (light ? 1.5 : 3));               // it rises out of the skin at both ends
    if (run.length > steps * .45) push(sweep(run.map((q, k) => q.row(ease(k))), run.map(q => q.c)));
  }

  // ---- raised rims round lamps, grilles and vents
  const flat = parts.filter(p => !p.closed && !p.component && p.faces.length && p.faces.length < 700).map(p => ({ p, m: p.faces[0].material, b: box(p.v) }))
    .filter(q => ['grille', 'tail', 'glass'].includes(q.m) && Math.hypot(...q.b.size) > .16 && q.b.size.slice().sort((a, b) => a - b)[1] > .03 && !(q.m === 'glass' && q.b.mx[1] > (F?.belt ?? .9) - .04))
    .sort((a, b) => Math.hypot(...b.b.size) - Math.hypot(...a.b.size));
  const framed = [];
  for (const q of flat) {
    if (framed.some(o => q.b.mid.every((v, i) => v > o.mn[i] - .02 && v < o.mx[i] + .02))) continue;       // already inside a rimmed opening
    for (const raw of outlines(q.p)) {
      const loop = thin(raw, light ? .05 : .014), n = loop.length; if (n < 4 || n > 260) continue;
      const len = loop.reduce((t, a, i) => t + Math.hypot(...sub(a.p, loop[(i + 1) % n].p)), 0); if (len < .3) continue;
      const c = loop.reduce((t, a) => add(t, a.p, 1 / n), [0, 0, 0]);
      // the graphics' normals can point inward: turn them away from the middle of the car
      const N = loop.map(a => dot(a.n, [a.p[0], a.p[1] - .5, a.p[2]]) < 0 ? a.n.map(x => -x) : a.n);
      const out = loop.map((a, i) => unit(cross(unit(sub(loop[(i + 1) % n].p, loop[(i + n - 1) % n].p)), N[i])));
      const flip = out.reduce((t, o, i) => t + dot(o, sub(loop[i].p, c)), 0) < 0 ? -1 : 1, w = q.m === 'grille' ? .011 : .007, up = q.m === 'grille' ? .015 : .012;
      const rows = loop.map((a, i) => { const o = out[i].map(x => x * flip), at = (k, l) => add(add(a.p, o, k), N[i], l); return [at(-w * .35, .0005), at(-w * .1, up * .8), at(w * .35, up), at(w * .95, up * .6), at(w * 1.5, -.002)]; });
      push(sweep(rows, loop.map((a, i) => add(add(a.p, out[i], flip * w * .6), N[i], -.006)), q.m === 'grille' ? { closed: true } : { closed: true, material: 'trim', color: '#101316' }));
    }
    framed.push(q.b);
  }
  if (!light && F) {
    // ---- a splitter that follows the nose, in place of the flat board
    const plank = parts.findIndex(p => { if (!p.closed || p.component || p.v.length !== 8) return false; const b = box(p.v); return b.size[1] < .07 && b.size[0] > 1 && b.mx[1] < .2 && b.mx[2] > B.mx[2] - .3 && Math.abs(b.mid[0]) < .05; });
    if (plank >= 0) {
      const b = box(parts[plank].v), y0 = b.mn[1], hw = Math.min(b.size[0] / 2, half * .96), K = 24, pts = [];
      const nose = x => { let z = null; for (let y = y0 + .02; y < y0 + .2; y += .015) { const h = cast(2, 1, x, y); if (h && h.p[2] > fz && (z === null || h.p[2] > z)) z = h.p[2]; } return z; };
      for (let k = 0; k <= K; k++) { const x = -hw + 2 * hw * k / K, z = nose(x); if (z !== null && z > fz + wheels[0].R + .09) pts.push([x, z]); }
      if (pts.length > K * .5) {
        const clear = fz + wheels[0].R + .05, rear = z => Math.max(z - .22, Math.min(clear, z - .03));
        const rows = pts.map(([x, z]) => { const e = Math.min(1, (hw - Math.abs(x)) / .12 + .35), f = z + .016 * e, r = rear(z); return [[x, y0, r], [x, y0, f - .012], [x, y0 + .006, f], [x, y0 + .014, f - .006], [x, y0 + .02, z - .025], [x, y0 + .022, r]]; });
        parts.splice(plank, 1);
        push(sweep(rows, pts.map(([x, z]) => [x, y0 + .01, z - .1]), { material: 'trim', color: dark, component: 'splitter', caps: true }));
        for (const [x, z] of [pts[0], pts.at(-1)]) { const s = Math.sign(x), r = rear(z), plate = dx => [[x + dx, y0, r], [x + dx, y0, z + .008], [x + dx, y0 + .035, z - .004], [x + dx, y0 + .05, (z + r) / 2], [x + dx, y0 + .04, r]];
          push(sweep([plate(-s * .006).concat([plate(-s * .006)[0]]), plate(s * .006).concat([plate(s * .006)[0]])], [[x, y0 + .03, z - .1], [x, y0 + .03, z - .1]], { material: 'trim', color: dark, component: 'splitter', caps: true })); }
      }
    }
    // ---- side skirts between the wheels
    if (!ROUGH.has(id) && id !== 'batmobile' && id !== 'roadster') for (const s of [-1, 1]) {   // the Roadster has its own rising sills
      const z1 = fz - wheels[0].R * 1.32, z0 = rz + wheels[0].R * 1.32, K = 22, rows = [], cs = [];
      for (let k = 0; k <= K; k++) { const t = k / K, z = z0 + (z1 - z0) * t, q = sill(s, z), hi = q && sideAt(s, q.y + .085, z); if (!q || !hi) continue;
        const e = smooth(Math.min(t, 1 - t) / .1), kick = .008 * smooth((.3 - t) / .3), P = (x, y) => [x, y, z];
        rows.push([P(hi.p[0] - s * .001, q.y + .085), P(q.x + s * (.004 + .012 * e), q.y + .058), P(q.x + s * (.004 + (.02 + kick) * e), q.y + .02), P(q.x + s * (.002 + (.02 + kick) * e), q.y - .004), P(q.x + s * .004 * e, q.y - .014), P(q.x - s * .08, q.y - .014)]);
        cs.push(P(q.x - s * .03, q.y + .03)); }
      if (rows.length > K * .6) push(sweep(rows, cs, { material: 'trim', color: dark, caps: true }));
    }
    // ---- shut lines where the doors come off, unless the car already has one there
    const has = (s, z) => parts.some(p => { if (p.closed || !p.faces.length || p.faces[0].material !== 'seam') return false; const b = box(p.v); return b.mid[0] * s > half * .4 && b.size[1] > .15 && Math.abs(b.mid[2] - z) < .16; });
    for (const s of [-1, 1]) {
      const runs = [];
      for (const z of id === 'roadster' ? [] : [F.doorF, F.doorR]) { const lo = sill(s, z), pts = []; if (!lo) continue; for (let y = lo.y + .09; y < F.belt - .015; y += .03) { const h = sideAt(s, y, z); if (h && Math.abs(h.n[0]) > .3) pts.push(h); } if (pts.length > 4) runs.push(pts); if (pts.length > 4 && !has(s, z)) push(line(pts, .006)); }
      // door handle: a bar standing off the skin, its ends turned in to the door
      if (runs.length === 2 && id !== 'roadster' && id !== 'batmobile' && id !== 'bronco') {   // the Bronco draws its own four
        const y = F.belt - .14, za = F.doorR + .13, L = .17, pts = Array.from({ length: 9 }, (_, k) => { const t = k / 8, h = sideAt(s, y, za + L * t); return h && [add(h.p, h.n, -.004 + .023 * smooth(Math.min(t, 1 - t) / .2)), .0075 + .0025 * Math.sin(t * Math.PI)]; });
        if (pts.every(Boolean)) {
          for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if (p.closed || p.component || p.faces[0]?.material !== 'metal') continue; const b = box(p.v); if (b.mid[0] * s > half * .5 && b.size[2] > .1 && b.size[2] < .26 && b.size[1] < .05 && b.mid[1] > .5 && b.mid[2] < F.doorF && b.mid[2] > F.doorR - .45) parts.splice(i, 1); }
          push(bar(pts, { sides: 8, material: 'paint' }));
        }
      }
    }
    // ---- fuel flap on the right rear wing
    if (id !== 'roadster' && id !== 'batmobile') { const z = rz + wheels[0].R * .25, y = Math.min(F.belt - .06, wheels[0].R * 2 + .16), pts = Array.from({ length: 25 }, (_, k) => { const a = k / 24 * Math.PI * 2; return sideAt(1, y + Math.sin(a) * .062, z + Math.cos(a) * .062); }); if (pts.every(h => h && h.n[0] > .55)) push(line(pts, .004)); }
    // ---- wipers along the bottom of the windscreen
    if (id !== 'batmobile') for (const [x0, x1] of [[-.5, -.02], [.02, .5]]) {
      const w = F.halfW * .78, on = (x, dz, lift) => { const z = F.wsZ - .035 - dz, h = cast(1, 1, x * w, z); return h && h.p[1] > F.belt - .12 ? add(h.p, h.n, lift) : null; };
      const blade = Array.from({ length: 8 }, (_, k) => on(x0 + (x1 - x0) * k / 7, .02 + .03 * k / 7, .015)), arm = [on(x0 - .06, -.02, .008), on(x0 + .06, .0, .024), on((x0 + x1) / 2, .035, .022)];
      if (blade.every(Boolean)) push(bar(blade.map(p => [p, .0045]), { color: '#0c0e10' }));
      if (arm.every(Boolean)) push(bar(arm.map((p, k) => [p, [.009, .006, .004][k]]), { color: '#0c0e10' }));
    }
  }
  return { ...model, parts: [...parts, ...extra], _faces: undefined, dressed: extra.length };
}
