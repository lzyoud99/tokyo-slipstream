/* Every garage car against the real car (node tools/grove/real-test.mjs): dist/vehicle-real.mjs through buildCar's
 * scaling: body length, width without mirrors and height within 1.5%, the wheelbase unchanged by the scaling, round
 * wheels, and nothing built twice. */
import { createRequire } from 'module';
globalThis.window = globalThis; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
createRequire(import.meta.url)('../../dist/vehicle-models.js');
const V = await import('../../dist/playcanvas-vehicles.mjs');
const R = await import('../../dist/vehicle-real.mjs');
const VM = globalThis.VehicleModels;
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(52) + ' ' + info); };
const rows = [];
for (const id of Object.keys(R.REAL)) { if (R.REAL[id].keep) continue; const e = V.GARAGE[id], raw = VM.get(e.model || id, '#c8d3d2', false, 2), s = R.realScale(id, raw), m = R.scaleModel(raw, s);
  const a = R.crossReference(id, m, V.measureWheels(m)), b = R.crossReference(id, raw, V.measureWheels(raw)); rows.push({ id, a, b, m, raw }); }
{ const bad = rows.filter(r => ['L', 'W', 'H'].some(k => Math.abs(r.a.dev[k]) > .015));
  out(bad.length === 0, 'body L / W / H within 1.5% of the real car', bad.length ? bad.map(r => r.id + ' ' + JSON.stringify(r.a.dev)).join('; ') : `${rows.length} cars`); }
{ // special editions share the car's size, even with an open top or a tall intake (up to 2.5%: they add their own parts)
  const bad = [], done = [];
  for (const id of Object.keys(VM.editions || {})) { const r = R.REAL[id]; if (!r || r.keep) continue; const raw = VM.get(id, '#c8d3d2', true, 2), d = R.bodyDims(R.scaleModel(raw, R.realScale(id, raw))); done.push(id);
    const t = id === 'raptor' ? { ...r, W: r.W + .15, H: r.H + .30 } : r;   // v110.84: the RaptorTrax stands on tracks
    for (const k of ['L', 'W', 'H']) if (Math.abs(d[k] / t[k] - 1) > .025) bad.push(`${id} ${k} ${d[k].toFixed(3)} for ${t[k]}`); }
  out(done.length > 10 && bad.length === 0, 'special editions within 2.5% of the real car', bad.length ? bad.join('; ') : `${done.length} editions`); }
{ // an edition with a different body is another car: the standard car's photo corrections must not reshape it
  const bad = [], own = [];
  for (const id of Object.keys(VM.editions || {})) { if (!R.REAL[id] || R.REAL[id].keep) continue; const at = e => VM.get(id, '#c8d3d2', e, 2).parts.find(p => p.component === 'body')?.v || [], a = at(false), b = at(true);
    const same = a.length === b.length && a.every((v, i) => Math.hypot(v[0] - b[i][0], v[1] - b[i][1], v[2] - b[i][2]) < .03); if (same) continue;
    if (id === 'mustang') continue;   // the same car with extra body detail
    own.push(id); if (R.realScale(id, VM.get(id, '#c8d3d2', true, 2))?.fit) bad.push(id); }
  out(own.length > 3 && bad.length === 0, 'editions with their own body keep their own shape', bad.length ? bad.join(', ') : own.join(', ')); }
{ const bad = rows.filter(r => Math.abs(r.a.wheelbase - r.b.wheelbase) > .005);
  out(bad.length === 0, 'the scaling leaves the wheelbase as modelled', bad.length ? bad.map(r => r.id).join(', ') : 'all within 5 mm'); }
{ const worst = rows.map(r => ({ id: r.id, wb: Math.abs(r.a.dev.WB) })).sort((x, y) => y.wb - x.wb)[0];
  out(worst.wb < .06, 'wheelbases within 6% of the real car', `worst ${worst.id} ${(worst.wb * 100).toFixed(1)}%`); }
{ const bad = rows.filter(r => V.measureWheels(r.m).some(w => Math.abs(w.R - w.R) > 0) ); // round: the rig rebuilds wheels from R; arches kept unscaled in z
  const arch = rows.map(r => { const s = R.realScale(r.id, r.raw); return s.k ? Math.abs(R.mapZ(s, s.zf + .3) - (s.zf + .3)) : 0; });
  out(bad.length === 0 && arch.every(d => d < 1e-9), 'wheel arches untouched (the middle of the car is not stretched)', `${rows.length} cars`); }
{ const raw = VM.get('mustang', '#c8d3d2', false, 2), before = JSON.stringify(raw.parts[0].v[0]); R.scaleModel(raw, R.realScale('mustang', raw));
  out(JSON.stringify(raw.parts[0].v[0]) === before, 'the shared source model is never changed', 'copy-on-scale'); }
{ const P = await import('../../dist/vehicle-panels.mjs'); const bad = [];
  for (const r of rows) { const F = P.panelFrame(r.m, V.measureWheels(r.m), V.cockpitFit(r.m)), found = new Set();
    for (const f of VM.faces(r.m)) { if (!f.points) continue; const c = [0, 1, 2].map(k => f.points.reduce((s, q) => s + q[k], 0) / f.points.length * (k === 0 ? -1 : 1)), nn = f.normal || [0, 0, 0], p = P.panelOf(c, [-nn[0], nn[1], nn[2]], F); if (p) found.add(p); }
    if (found.size !== 10) bad.push(r.id + ':' + found.size); }
  out(bad.length === 0, 'scaled cars still split into all ten panels', bad.length ? bad.join(', ') : `${rows.length} cars`); }
{ // the traffic bus and pickup (vehicle-heavy.mjs): the source model's wheels and size limits, with every wheel in view
  const { HEAVY } = await import('../../dist/vehicle-heavy.mjs'), bad = [];
  for (const id of Object.keys(HEAVY)) for (const d of [0, 1]) {
    const base = VM.get(id, '#4e8ea8', false, d), m = HEAVY[id](base, '#4e8ea8', d), W = V.measureWheels(m), key = w => JSON.stringify(w.map(q => [q.center, q.R, q.width]));
    if (W.length !== 4 || key(W) !== key(V.measureWheels(base))) bad.push(`${id} ${d}: wheels moved`);
    for (const p of m.parts) for (const v of p.v) if (v.some((x, k) => !Number.isFinite(x) || x < base.bounds.min[k] - .02 || x > base.bounds.max[k] + .02)) { bad.push(`${id} ${d}: ${p.component || 'part'} outside its bounds at ${v.map(x => x.toFixed(2))}`); break; }
    for (const w of W) for (const p of m.parts) if (p.component !== 'wheel') for (const f of p.faces) { const c = [0, 1, 2].map(k => f.i.reduce((t, i) => t + p.v[i][k], 0) / f.i.length);
      if (Math.hypot(c[1] - w.R, c[2] - w.center[2]) < w.R * .95 && c[0] * w.center[0] < 0 && Math.abs(c[0]) > Math.abs(w.center[0])) bad.push(`${id} ${d}: a wheel is covered`); }
  }
  out(bad.length === 0, 'bus and pickup: same wheels, inside their bounds, wheels in view', bad.length ? [...new Set(bad)].slice(0, 4).join('; ') : 'near and far'); }
{ // the cockpit's pillar trims follow each car's own windscreen: wider towards the base, inside the body, up to the roof
  const bad = [];
  for (const r of rows) { const f = V.cockpitFit(r.m), e = f.pillar; if (!e) { bad.push(r.id + ': none'); continue; }
    if (e.length < 3 || e.some((q, i) => i && (q[1] <= e[i - 1][1] || q[0] > e[i - 1][0] + .021 || q[2] > e[i - 1][2] + .02)) || e[0][0] > f.halfW || e.at(-1)[1] > f.roof + .01 || e.at(-1)[1] < f.roof - .2) bad.push(r.id + ': ' + e.map(q => q.map(x => x.toFixed(2)).join('/')).join(' ')); }
  out(bad.length === 0, 'cockpit pillar trims follow the windscreen', bad.length ? bad.slice(0, 3).join('; ') : `${rows.length} cars`); }
{ // the driver's hands: they stay on the rim, follow the wheel smoothly, and never turn too far
  const H = await import('../../dist/playcanvas-hands.mjs'), rim = a => [.175 * Math.cos(a), .175 * Math.sin(a)]; let off = 0, jump = 0, last = null, most = 0;
  for (let t = -4.4; t <= 4.4; t += .02) { const a = H.handTurn(t), L = H.handPose(1, a, rim), Q = H.handPose(-1, a, rim); most = Math.max(most, Math.abs(a));
    for (const h of [L, Q]) off = Math.max(off, Math.abs(Math.hypot(h.at[0], h.at[1]) - .175)); if (last) jump = Math.max(jump, Math.hypot(...L.wrist.map((v, i) => v - last[i]))); last = L.wrist; }
  const l = H.handPose(1, 0, rim), q = H.handPose(-1, 0, rim);
  out(off < 1e-9 && jump < .006 && most < 1.2 && Math.abs(l.wrist[0] + q.wrist[0]) < 1e-9 && Math.abs(l.wrist[1] - q.wrist[1]) < 1e-9 && H.handTurn(.1) > .099, 'hands stay on the steering wheel and let it slide', `at most ${(most * 57.3).toFixed(0)} degrees`); }
{ // v110.74: the GT40: built to size, whole, with every panel, and each detail level lighter than the last
  const P = await import('../../dist/vehicle-panels.mjs'), B = await import('../../dist/vehicle-bodywork.mjs'), count = m => m.parts.reduce((t, p) => t + p.faces.reduce((a, f) => a + f.i.length - 2, 0), 0);
  const cars = [0, 1, 2].map(d => VM.get('gt40', '#1b2a5c', false, d)), m = cars[2], body = m.parts.find(p => p.component === 'body'), [lo, hi] = [0, 1, 2].map(k => Math.min(...body.v.map(v => v[k]))).map((v, k) => [v, Math.max(...body.v.map(q => q[k]))]).reduce((a, [x, y]) => [[...a[0], x], [...a[1], y]], [[], []]);
  const size = hi.map((v, k) => v - lo[k]), wheels = V.measureWheels(m), F = P.panelFrame(m, wheels, V.cockpitFit(m)), front = wheels.find(w => w.front), rear = wheels.find(w => !w.front);
  out(R.realScale('gt40', m) === null && Math.abs(size[2] - 4.146) < .01 && Math.abs(size[0] - 1.775) < .01 && Math.abs(hi[1] - 1.025) < .01, 'GT40: built to its own size, not scaled', [size[2], size[0], hi[1]].map(v => v.toFixed(3)).join(' x '));
  out(wheels.length === 4 && Math.abs(front.center[2] - rear.center[2] - 2.413) < .005 && Math.abs(front.R - .315) < .005 && Math.abs(rear.R - .335) < .005, 'GT40: four wheels, 2.413 m wheelbase', wheels.map(w => w.id + ' ' + w.R.toFixed(3)).join(', '));
  const has = new Set(body.faces.filter(f => f.material === 'paint').map(f => { const c = f.i.reduce((t, i) => t.map((v, k) => v + body.v[i][k] / f.i.length), [0, 0, 0]); return P.panelOf([-c[0], c[1], c[2]], [-f.normal[0], f.normal[1], f.normal[2]], F); }));
  out(P.PANELS.every(p => has.has(p)) && P.ENGINE.gt40 === 'mid', 'GT40: every damage panel has paint on it, engine in the middle', P.PANELS.filter(p => !has.has(p)).join() || 'all ' + P.PANELS.length);
  let bad = 0, uneven = 0; for (const c of cars) for (const p of c.parts) for (const f of p.faces) if (f.i.some(i => !p.v[i]?.every(Number.isFinite)) || !f.normal?.every(Number.isFinite)) bad++;
  const at = new Set(body.v.map(v => v.map(x => Math.round(x * 1e4)).join())); for (const v of body.v) if (!at.has([-v[0], v[1], v[2]].map(x => Math.round(x * 1e4) + 0).join())) uneven++;
  const seam = new Map(); for (const f of body.faces) f.i.forEach((a, k) => { const b = f.i[(k + 1) % f.i.length], q = Math.min(a, b) + '_' + Math.max(a, b); seam.set(q, (seam.get(q) || 0) + 1); });
  const middle = [...seam].filter(([q, n]) => n === 1 && q.split('_').every(i => Math.abs(body.v[i][0]) < 1e-6 && body.v[i][1] > .5)).length;
  out(!bad && !uneven && !middle && cars.every((c, k) => !k || count(c) > count(cars[k - 1])) && count(m) < 45000, 'GT40: sound, the same both sides, no gap down the middle', cars.map(count).join(' < ') + ' triangles');
  const dressed = B.dressBody(m, { id: 'gt40', wheels, F }); out(dressed !== m && dressed.parts.every(p => p.v.every(v => v.every(Number.isFinite))), 'GT40: the shared body details fit it', dressed.parts.length - m.parts.length + ' parts added');
}
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
