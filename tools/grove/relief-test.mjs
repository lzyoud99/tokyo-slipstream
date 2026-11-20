/* Raised sidewalks, kerbs and curb cuts with the real physics and suspension (node tools/grove/relief-test.mjs). */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, SURFACE } from '../../dist/grove-raster.mjs';
import { buildRelief, RELIEF } from '../../dist/grove-relief.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { makeSuspension, stepSuspension, rigSuspension } from '../../dist/vehicle-suspension.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), rel = buildRelief(data, design, R);
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(54) + ' ' + info); };
// 1. the runs: main streets only, a sensible total, every run's middle reads the kerb height, the road beside it 0
{ let good = 0, total = 0, km = 0;
  for (const r of rel.runs) { km += r.s1 - r.s0; const s = (r.s0 + r.s1) / 2, mid = r.w / 2 + RELIEF.walk / 2;
    const p = [r.a[0] + r.fx * s + r.rx * mid * r.side, r.a[1] + r.fz * s + r.rz * mid * r.side], q = [r.a[0] + r.fx * s - r.rx * .5 * r.side, r.a[1] + r.fz * s - r.rz * .5 * r.side];
    total++; if (Math.abs(rel.heightAt(...p) - RELIEF.kerb) < 1e-6 && rel.heightAt(...q) === 0) good++; }
  out(good === total && km > 8000, 'every raised run reads 0.13 m, the road beside it 0', `${good}/${total} runs · ${(km / 1000).toFixed(1)} km of sidewalk`); }
// 2. junction mouths stay flush: the centre of every street end that meets another street is road (0)
{ const ends = []; for (const r of data.roads) for (const p of [r.p[0], r.p.at(-1)]) ends.push(p); const raised = ends.filter(p => rel.heightAt(p[0], p[1]) > 0);
  out(raised.length === 0, 'street ends and junction centres are flush', `${raised.length} of ${ends.length} raised`); }
// 3. the Rennsport driven at 30 km/h straight across a sidewalk: the wheels climb the kerb, the body follows, it drives on
{ const r = rel.runs.reduce((m, q) => q.s1 - q.s0 > m.s1 - m.s0 ? q : m), s = (r.s0 + r.s1) / 2;
  const toward = Math.atan2(r.rx * r.side, r.rz * r.side), start = [r.a[0] + r.fx * s - r.rx * r.side * 3, r.a[1] + r.fz * s - r.rz * r.side * 3];
  const st = { ...initialVehicle({ x: start[0], z: start[1], heading: toward }), speed: 8.3, contactGrace: 0 };
  const rig = { carId: 'rennsport', mass: 1300, wheels: [[.845, 1.425], [-.845, 1.425], [.845, -1.18], [-.845, -1.18]].map(([x, z], i) => ({ center: [x, .34, z], front: i < 2 })) };
  const car = { wheelbase: 2.6, width: .97, length: 4.6, perf: null, world: { surfaceAt: (x, z) => SURFACE[R.at(x, z)] } };
  let maxWheel = 0, maxHeave = 0, maxPitch = 0, minPitch = 0;
  for (let t = 0; t < 1.6; t += 1 / 60) {
    advanceVehicle(st, { steer: 0, gas: st.speed < 8.3 ? .5 : 0 }, car, [], 1 / 60);
    const p = rigSuspension(rig, st, 1 / 60, { heightAt: rel.heightAt });
    maxWheel = Math.max(maxWheel, ...p.travel); maxHeave = Math.max(maxHeave, p.heave); maxPitch = Math.max(maxPitch, p.pitch); minPitch = Math.min(minPitch, p.pitch);
  }
  out(maxWheel > .12 && maxHeave > .08 && minPitch < -.005 && st.speed > 5, 'Rennsport at 30 km/h up the kerb: wheels climb, body follows', `wheel ${maxWheel.toFixed(3)} m · heave ${(maxHeave * 1000).toFixed(0)} mm · pitch ${(minPitch * 57.3).toFixed(1)}..${(maxPitch * 57.3).toFixed(1)}° · ${(st.speed * 3.6).toFixed(0)} km/h after`); }
// 4. lookups are cheap enough for every wheel every frame
{ const t = performance.now(); for (let i = 0; i < 100000; i++) rel.heightAt(-1200 + (i % 997) * 2.4, -800 + (i % 991) * 1.9); const ms = performance.now() - t;
  out(ms < 200, '100k height lookups', ms.toFixed(1) + ' ms'); }
process.exitCode = fail ? 1 : 0;
