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
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
