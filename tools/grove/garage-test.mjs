/* Garage customization and the drive-in garage's clearances (node tools/grove/garage-test.mjs):
 * dist/garage-tune.mjs (upgrades, saves, trim) with the real garage cars (vehicle-models.js). */
import { createRequire } from 'module';
globalThis.window = globalThis; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
createRequire(import.meta.url)('../../dist/vehicle-models.js');
const V = await import('../../dist/playcanvas-vehicles.mjs');
const T = await import('../../dist/garage-tune.mjs');
const { CHASSIS } = await import('../../dist/vehicle-suspension.mjs');
const VM = globalThis.VehicleModels;
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(58) + ' ' + info); };
const fakeStorage = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };
const driveAt = (P, u) => Math.min(11.8 * P.grip * Math.min(1, P.power ** .6), 360 * P.power / u);
const resistAt = (P, u) => .48 + (u * .035 + u * u * .00035) * P.resist;

// 1. stock is untouched (the physics sees the very same record; the Rennsport keeps its null tune)
{ const base = V.performance(V.GARAGE.mustang);
  out(T.tunedPerf(base, T.STOCK_TUNE) === base && T.tunedPerf(null, T.STOCK_TUNE) === null, 'stock tune: same performance record', 'mustang + rennsport'); }
// 2. Stage 3 engine: more power, and the drag is re-solved so the car tops out at its new top speed
{ const base = V.performance(V.GARAGE.mustang), P = T.tunedPerf(base, { engine: 3, brakes: 0, tyres: 0, susp: 0 });
  const balance = driveAt(P, P.top) / resistAt(P, P.top), balance0 = driveAt(base, base.top) / resistAt(base, base.top);
  out(P.power > base.power * 1.3 && P.top > base.top * 1.08 && Math.abs(balance - balance0) < .02, 'Stage 3: +32% power, +9% top, drag re-solved', `${(base.top * 3.6).toFixed(0)} -> ${(P.top * 3.6).toFixed(0)} km/h · balance ${balance0.toFixed(3)} / ${balance.toFixed(3)}`); }
// 3. brakes, tyres and suspension
{ const base = V.performance(V.GARAGE.civic), P = T.tunedPerf(base, { engine: 0, brakes: 2, tyres: 2, susp: 2 });
  out(Math.abs(P.brake / base.brake - 1.25) < 1e-9 && Math.abs(P.grip / base.grip - 1.1 * 1.04) < 1e-9, 'race brakes, semi-slicks, track suspension', `brake ×${(P.brake / base.brake).toFixed(2)} · grip ×${(P.grip / base.grip).toFixed(3)}`); }
// 4. the Rennsport (null tune) can be upgraded too
{ const P = T.tunedPerf(null, { engine: 2, brakes: 1, tyres: 0, susp: 0 });
  out(P && Math.abs(P.power - 1.2) < 1e-9 && Math.abs(P.top * 1.03 * 3.6 - 288 * 1.06) < .5 && P.resist > 0, 'Rennsport: upgrades on its own tune', `power ×${P.power} · top ${(P.top * 1.03 * 3.6).toFixed(0)} km/h`); }
// 5. track suspension: stiffer springs and bars, lower body
{ const o = T.suspOverrides(CHASSIS.muscle, 2), none = T.suspOverrides(CHASSIS.muscle, 0);
  out(o.hz > CHASSIS.muscle.hz * 1.4 && o.arb > CHASSIS.muscle.arb && Object.keys(none).length === 0 && T.rideDrop(2) > T.rideDrop(1) && T.rideDrop(0) === 0, 'suspension upgrade: stiffer, lower', `hz ${CHASSIS.muscle.hz} -> ${o.hz.toFixed(2)} · drop ${T.rideDrop(2) * 1000} mm`); }
// 6. saves: per car, survive a round trip, and junk is cleaned up
{ const S = fakeStorage();
  T.saveMods(S, 'mustang', { paint: '#2e8b57', rims: 'gold', trim: 'chrome', tune: { engine: 3, brakes: 2, tyres: 1, susp: 2 } });
  T.saveMods(S, 'civic', { paint: 'red', rims: 'black', trim: 'stock', tune: { engine: 1 } });
  const m = T.loadMods(S, 'mustang', V.PAINTS), c = T.loadMods(S, 'civic', V.PAINTS), n = T.loadMods(S, 'g63', V.PAINTS);
  S.setItem(T.MODS_KEY, JSON.stringify({ x: { paint: 'javascript:1', rims: 'plutonium', trim: 9, tune: { engine: 99, brakes: -4, tyres: 'a' } } }));
  const j = T.loadMods(S, 'x', V.PAINTS); S.setItem(T.MODS_KEY, '{oops'); const broken = T.loadMods(S, 'mustang', V.PAINTS);
  out(m.paint === '#2e8b57' && m.rims === 'gold' && m.tune.engine === 3 && c.rims === 'black' && c.tune.engine === 1 && n.rims === 'stock' && n.paint === null
    && j.paint === null && j.rims === 'stock' && j.trim === 'stock' && j.tune.engine === 3 && j.tune.brakes === 0 && j.tune.tyres === 0 && broken.rims === 'stock',
    'saves: per car, round trip, junk and broken JSON cleaned', `mustang ${m.rims}/${m.trim}/E${m.tune.engine} · civic ${c.rims} · junk -> ${j.rims}, E${j.tune.engine}`); }
// 7. trim: only the window line, mirror caps and wing change; grilles stay black
{ const model = VM.get('mustang', '#2c4a7a', false, 2), kinds = rc => { const g = V.partsToGeometry(VM, model, p => p.component === 'wheel', [0, 0, 0], null, false, rc); const o = {}; for (const [k, geo] of g) o[k.split('#')[0]] = (o[k.split('#')[0]] || 0) + geo.indices.length / 3; return o; };
  const a = kinds(null), b = kinds(T.trimRecolor('chrome', '#2c4a7a')), c = kinds(T.trimRecolor('body', '#2c4a7a'));
  const moved = (b.metal || 0) - (a.metal || 0), painted = (c.paint || 0) - (a.paint || 0);
  out(moved > 50 && moved < a.trim * .2 && painted > 10 && painted < moved && b.trim > a.trim * .8, 'trim: chrome window line and mirrors, body-colour caps', `chrome +${moved} tris · body colour +${painted} · black trim kept ${b.trim}/${a.trim}`); }
// 8. the door, ramp tunnel and room take every garage car: width under the 6 m door with a lane to spare, height
//    under the ceiling beams (3.05 m), and the turntable (3.6 m radius) holds the longest
{ const bad = [], dims = [];
  for (const id of Object.keys(V.GARAGE)) { const e = V.GARAGE[id]; const m = VM.get(e.model || id, '#c8d3d2', id === 'rennsport', 2), b = m.bounds;
    const w = (b.max[0] - b.min[0]), h = b.max[1], l = b.max[2] - b.min[2]; dims.push([id, w, h, l]);
    if (w > 6 - 2.2 || h > 3.05 - .15 || l / 2 > 3.6 + .9) bad.push(`${id} ${w.toFixed(2)}×${h.toFixed(2)}×${l.toFixed(2)}`); }
  const tall = dims.sort((a, b) => b[2] - a[2])[0], wide = dims.sort((a, b) => b[1] - a[1])[0], low = dims.sort((a, b) => a[2] - b[2])[0];
  out(bad.length === 0, 'door / tunnel / ceiling clear every car', bad.length ? bad.join(', ') : `tallest ${tall[0]} ${tall[2].toFixed(2)} m · widest ${wide[0]} ${wide[1].toFixed(2)} m · lowest ${low[0]} ${low[2].toFixed(2)} m`); }
// 9. race brakes get yellow calipers, rims have a finish each
out(T.caliperColors(2).caliper !== T.caliperColors(1).caliper && T.caliperColors(0) === null && Object.values(T.RIMS).filter(r => r.colors).length === 5, 'visible parts: calipers by brake level, five rim finishes', 'ok');
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
