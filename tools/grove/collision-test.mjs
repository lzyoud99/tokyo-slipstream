/* Collision and tunnelling at the limits (node tools/grove/collision-test.mjs): the real physics against the Grove's
 * colliders at maximum speed with boost (134 m/s), glancing, reversing, at 10 fps, head-on with traffic, against thin
 * props, and every spawn / recovery point clear of solids. */
import fs from 'fs';
import { buildDesign, headingOf } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { makePropColliders } from '../../dist/grove-colliders.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), hw = design.i95.dense;
const props = makePropColliders(), POST = { name: 'post', grip: 0, solid: true };
const surfaceAt = (x, z) => props.hit(x, z) ? POST : SURFACE[R.codeAt(x, z)];
const chiron = { wheelbase: 2.71, width: 1.02, length: 4.54, mass: 1995, perf: { power: 3.6, top: 420 / 3.6, resist: .6, grip: 1.2, brake: 1.2, mass: 1995 }, world: { surfaceAt } };
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(56) + ' ' + info); };
const solidUnder = st => { const fx = Math.sin(st.heading), fz = Math.cos(st.heading); for (const [lx, lz] of [[0, 0], [.6, 1.6], [-.6, 1.6], [.6, -1.6], [-.6, -1.6]]) { const s = surfaceAt(st.x + fz * lx + fx * lz, st.z - fx * lx + fz * lz); if (s.solid) return s.name; } return null; };
// drive at a target until time is up; returns the furthest signed distance past the plane (n . (p - p0)) and whether the car ever overlapped a solid
function drive(st, secs, dt, inp, plane, traffic = []) {
  let past = -1e9, inside = null;
  for (let t = 0; t < secs; t += dt) { advanceVehicle(st, inp, chiron, traffic, dt); if (plane) past = Math.max(past, (st.x - plane.p[0]) * plane.n[0] + (st.z - plane.p[1]) * plane.n[1]); inside ||= solidUnder(st); }
  return { past, inside };
}
const wallFrame = i => { const a = hw[i - 1], b = hw[i + 1], h = headingOf(a, b); return { p: hw[i], h, n: [Math.cos(h), -Math.sin(h)] }; };
// 1. 134 m/s (420 km/h + boost) straight into the I-95 outer wall, at 90, 30 and 8 degrees, at 60 and 10 fps
for (const [deg, dt] of [[90, 1 / 60], [30, 1 / 60], [8, 1 / 60], [90, 1 / 10], [30, 1 / 10]]) {
  let worst = -1e9, bad = 0, n = 0;
  for (let i = 60; i < hw.length - 60; i += 40) {
    const f = wallFrame(i), side = design.i95.outer, wallLine = 12.9;
    const n2 = [f.n[0] * side, f.n[1] * side], toWall = Math.atan2(n2[0], n2[1]), head = toWall + (Math.atan2(Math.sin(f.h - toWall), Math.cos(f.h - toWall)) > 0 ? 1 : -1) * (90 - deg) * Math.PI / 180;
    const st = { ...initialVehicle({ x: f.p[0] + n2[0] * 5, z: f.p[1] + n2[1] * 5, heading: head }), contactGrace: 0, speed: 134 };
    // measured as the wall test does: the car's distance from the nearest centreline point, on that wall's side
    let past = -1e9, inside = null;
    for (let t = 0; t < 1.2; t += dt) { advanceVehicle(st, { steer: 0, gas: 1, boost: true }, chiron, [], dt); inside ||= solidUnder(st);
      let k = 0, bd = 1e9; for (let j = 0; j < hw.length; j += 2) { const d = Math.hypot(hw[j][0] - st.x, hw[j][1] - st.z); if (d < bd) { bd = d; k = j; } }
      const g = wallFrame(Math.max(1, Math.min(hw.length - 2, k))), m = [g.n[0] * side, g.n[1] * side];
      past = Math.max(past, (st.x - g.p[0]) * m[0] + (st.z - g.p[1]) * m[1] - wallLine); }
    worst = Math.max(worst, past); n++; if (past > 0 || inside) bad++;
  }
  out(bad === 0, `134 m/s into the I-95 wall at ${deg}° · ${Math.round(1 / dt)} fps`, `${n} runs · centre at worst ${(-worst).toFixed(2)} m short of the wall line · ${bad} through or inside`);
}
// 2. 134 m/s at the tallest buildings, head on, at 60 and 10 fps
{ const bs = data.buildings.filter(b => !b.skip && !b.part && b.h > 30).slice(0, 12); let bad = 0, n = 0;
  for (const dt of [1 / 60, 1 / 10]) for (const b of bs) { const c = b.p.reduce((m, p) => [m[0] + p[0] / b.p.length, m[1] + p[1] / b.p.length], [0, 0]);
    // start 120 m west on the first free cell, heading east at it
    let sx = c[0] - 120; while (sx < c[0] && SURFACE[R.at(sx, c[1])].solid) sx += 2;
    const st = { ...initialVehicle({ x: sx, z: c[1], heading: Math.PI / 2 }), contactGrace: 0, speed: 134 }; if (solidUnder(st)) continue;
    const r = drive(st, 1.5, dt, { steer: 0, gas: 1, boost: true }); n++; if (r.inside) bad++; }
  out(bad === 0 && n > 10, '134 m/s head on into towers (60 and 10 fps)', `${n} runs · ${bad} ended inside a building`); }
// 3. thin props: a 0.06 m sign post and a 0.2 m signal pole, struck dead centre and at the car's corner, 60 m/s
{ let bad = 0, n = 0;
  for (const [r, off] of [[.06, 0], [.06, .9], [.2, 0], [.2, -.95]]) for (const dt of [1 / 60, 1 / 10]) {
    const p = props.add(-600 + n * 37, 2200, r, 3); const st = { ...initialVehicle({ x: p.x + off, z: p.z - 40, heading: 0 }), contactGrace: 0, speed: 60 };
    if (solidUnder({ ...st, z: p.z - 40 })) { n++; continue; }
    let passed = false; for (let t = 0; t < 1.5; t += dt) { advanceVehicle(st, { steer: 0, gas: 1 }, chiron, [], dt); if (st.z > p.z + 2.6 && Math.abs(st.x - p.x - off) < .5) passed = true; }
    n++; if (passed && Math.abs(off) < 1) bad++; }
  out(bad === 0, 'sign posts and signal poles at 60 m/s (centre and corner)', `${n} runs · ${bad} passed through`); }
// 4. reversing into a wall at 12 m/s, and a glancing scrape at 100 m/s at 4°: stays on its side, keeps moving along
{ const f = wallFrame(400), side = design.i95.outer, n2 = [f.n[0] * side, f.n[1] * side];
  const st = { ...initialVehicle({ x: f.p[0] + n2[0] * 9, z: f.p[1] + n2[1] * 9, heading: Math.atan2(-n2[0], -n2[1]) }), contactGrace: 0, speed: -12 };
  const r = drive(st, 1.5, 1 / 60, { steer: 0, gas: 0, reverse: 1 }, { p: [f.p[0] + n2[0] * 12.9, f.p[1] + n2[1] * 12.9], n: n2 });
  out(r.past < 0 && !r.inside, 'reversing into the wall at 12 m/s', `centre ${(-r.past).toFixed(2)} m short`);
  const g = { ...initialVehicle({ x: f.p[0] + n2[0] * 11.1, z: f.p[1] + n2[1] * 11.1, heading: f.h + 4 * Math.PI / 180 * side }), contactGrace: 0, speed: 100 };
  let past = -1e9, inside = null, touched = 0;
  for (let t = 0; t < 1; t += 1 / 60) { advanceVehicle(g, { steer: 0, gas: 1 }, chiron, [], 1 / 60); inside ||= solidUnder(g); touched += g.touching ? 1 : 0;
    let k = 0, bd = 1e9; for (let j = 0; j < hw.length; j += 2) { const d = Math.hypot(hw[j][0] - g.x, hw[j][1] - g.z); if (d < bd) { bd = d; k = j; } }
    const q = wallFrame(Math.max(1, Math.min(hw.length - 2, k))); past = Math.max(past, (g.x - q.p[0]) * q.n[0] * side + (g.z - q.p[1]) * q.n[1] * side - 12.9); }
  out(past < 0 && !inside && g.speed > 60 && touched > 0, 'glancing scrape at 100 m/s, 4°: slides along, keeps going', `centre ${(-past).toFixed(2)} m short · ${(g.speed * 3.6).toFixed(0)} km/h after · touched ${touched} frames`); }
// 5. head on with a traffic car at 45 + 28 m/s on an open runway: they never pass through each other
{ const rw = data.layout.airport.runways[2], h = Math.atan2(rw.from[0] - rw.to[0], rw.from[1] - rw.to[1]); let bad = 0;
  for (const dt of [1 / 60, 1 / 10]) { const st = { ...initialVehicle({ x: rw.to[0] + Math.sin(h) * 40, z: rw.to[1] + Math.cos(h) * 40, heading: h }), contactGrace: 0, speed: 45 };
    const tc = { x: st.x + Math.sin(h) * 90, z: st.z + Math.cos(h) * 90, heading: h + Math.PI, speed: 28, width: .95, length: 4.6, vx: -Math.sin(h) * 28, vz: -Math.cos(h) * 28, w: 0, dynamic: true, mass: 1500 };
    let crossed = false; const d0 = 90; for (let t = 0; t < 3; t += dt) { advanceVehicle(st, { steer: 0, gas: 1 }, chiron, [tc], dt); const d = (tc.x - st.x) * Math.sin(h) + (tc.z - st.z) * Math.cos(h); if (d < -2) crossed = true; }
    if (crossed || st.contacts === 0) bad++; }
  out(bad === 0, 'head on with traffic at 45 + 28 m/s (60 and 10 fps)', bad ? `${bad} passed through or never touched` : 'stopped at contact both times'); }
// 6. spawns and recovery points: the garage exit, the I-95 return pose, the runway, the dirt loop start: clear of solids
{ const h0 = headingOf(data.layout.highway[0], data.layout.highway[1]), ux = Math.sin(h0), uz = Math.cos(h0), rx = -Math.cos(h0), rz = Math.sin(h0), hw0 = data.layout.highway[0];
  const pts = { 'garage exit': design.garage.exit, 'I-95 return': { x: hw0[0] + ux * 80 + rx * 5.5, z: hw0[1] + uz * 80 + rz * 5.5, heading: h0 }, 'dirt loop start': design.track.start };
  const bad = Object.entries(pts).filter(([, p]) => solidUnder({ x: p.x, z: p.z, heading: p.heading || 0 })).map(([k]) => k);
  out(bad.length === 0, 'spawn and recovery points clear of solids', bad.length ? 'blocked: ' + bad.join(', ') : Object.keys(pts).join(' · ')); }
// v110.43: tree trunks are round colliders fitted to the drawn trunk (no longer the whole 1 m raster cell): the car stops
// at the bark, not up to 0.3 m short, and never passes through
{ const trees = R.trees.filter((t, i) => i % 97 === 0).slice(0, 12); let bad = 0, gap = 0, n = 0;
  for (const t of trees) props.add(t.x, t.z, t.kind === 'palm' ? .25 : .32, t.kind === 'palm' ? 8 : 4.5, 'trunk');
  for (const t of trees) { const r = t.kind === 'palm' ? .25 : .32; let ok = false;
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const sx = t.x - Math.sin(a) * 9, sz = t.z - Math.cos(a) * 9;
      const st = { ...initialVehicle({ x: sx, z: sz, heading: a }), contactGrace: 0, speed: 12 }; if (solidUnder(st)) continue;
      let passed = false, closest = 1e9; for (let k = 0; k < 90; k++) { advanceVehicle(st, { steer: 0, gas: .4 }, chiron, [], 1 / 60); const along = (t.x - st.x) * Math.sin(a) + (t.z - st.z) * Math.cos(a); closest = Math.min(closest, along); if (along < -1) passed = true; }
      ok = true; n++; if (passed) bad++; gap = Math.max(gap, closest - chiron.length / 2 - r); break; }
    if (!ok) continue; }
  out(bad === 0 && n >= 6 && gap < .45, 'tree trunks: stop at the bark, never through', `${n} trees · ${bad} passed · stopped at most ${gap.toFixed(2)} m from the bark`); }
process.exitCode = fail ? 1 : 0;
