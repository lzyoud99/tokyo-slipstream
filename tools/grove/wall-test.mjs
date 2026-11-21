/* Coconut Grove I-95 walls and closures (node tools/grove/wall-test.mjs).
 * Drives the real physics into the motorway walls from the lanes, on both sides, at many points along the whole
 * length (shallow and steep angles, 25 and 45 m/s), and straight at the two closures. Passes when the car's centre
 * never gets past the wall line (12.9 m from the centreline) or the closure line, and never reaches a cell outside
 * the district (the east-side scenery). */
import fs from 'fs';
import { buildDesign, headingOf } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), hw = design.i95.dense;
const surfaceAt = (x, z) => SURFACE[R.codeAt(x, z)];
const car = { wheelbase: 2.55, width: .96, length: 4.55, perf: null, mass: 1400, world: { surfaceAt } };
const openings = [...data.layout.junctions.map(j => j.anchor), data.layout.airport.highwayRoad[0], ...design.i95.connections.map(c => c.at)];   // ramps and designated connections
let runs = 0, fails = [], minOuter = 1e9, minInner = 1e9, minFace = 1e9;
const distLine = (line, x, z) => { let d = 1e9; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (Math.abs(a[0] - x) > 60 && Math.abs(b[0] - x) > 60) continue; const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
const frame = i => { const a = hw[Math.max(0, i - 1)], b = hw[Math.min(hw.length - 1, i + 1)], h = headingOf(a, b); return { h, n: [Math.cos(h), -Math.sin(h)] }; };
for (let i = 20; i < hw.length - 20; i += 12) {
  const p = hw[i], { h, n } = frame(i);
  for (const side of [design.i95.inner, design.i95.outer]) {
    if (side === design.i95.inner && openings.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 70)) continue;   // ramp openings
    for (const [ang, v] of [[.35, 25], [1.1, 25], [.35, 45], [1.3, 45]]) {
      // start in the lane nearest that wall, heading towards it
      const st = { ...initialVehicle({ x: p[0] + n[0] * side * 6, z: p[1] + n[1] * side * 6, heading: h }), contactGrace: 0 };
      const toWall = Math.atan2(n[0] * side, n[1] * side), head = h + Math.atan2(Math.sin(toWall - h), Math.cos(toWall - h)) * ang / 1.5708;
      Object.assign(st, { heading: head, speed: v });
      let worst = 0, outside = false, faceGap = 1e9;
      for (let t = 0; t < 2.5; t += 1 / 60) {
        advanceVehicle(st, { steer: 0, gas: .3, reverse: 0, handbrake: false }, car, [], 1 / 60);
        // signed distance from the centreline towards that wall, using the nearest centreline point
        let bi = i, bd = 1e9; for (let k = Math.max(0, i - 30); k < Math.min(hw.length, i + 30); k++) { const d = Math.hypot(hw[k][0] - st.x, hw[k][1] - st.z); if (d < bd) { bd = d; bi = k; } }
        const f = frame(bi), fx = Math.sin(st.heading), fz = Math.cos(st.heading);
        const lat = Math.max(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b2]) => { const cx = st.x + fz * a * car.width + fx * b2 * car.length / 2, cz = st.z - fx * a * car.width + fz * b2 * car.length / 2; return ((cx - hw[bi][0]) * f.n[0] + (cz - hw[bi][1]) * f.n[1]) * side; }));
        worst = Math.max(worst, lat);
        // v110.47: the collider is the drawn wall now (0.32 m either side of its line): no body point may get closer
        for (const [a, b2] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1], [.5, 1], [-.5, 1], [.5, -1], [-.5, -1]]) { const cx = st.x + fz * a * car.width + fx * b2 * car.length / 2, cz = st.z - fx * a * car.width + fz * b2 * car.length / 2;
          for (const w of design.barriers) { if (Math.abs(w[0][0] - cx) > 2000) continue; const d = distLine(w, cx, cz); if (d < faceGap) faceGap = d; } }
        if (R.at(st.x, st.z) === S.OUT) outside = true;
      }
      runs++;
      if (side === design.i95.outer) minOuter = Math.min(minOuter, 12.9 - worst); else minInner = Math.min(minInner, 12.9 - worst);
      minFace = Math.min(minFace, faceGap);
      if (faceGap < .32 - .03 || outside) fails.push(`#${i} ${side === design.i95.outer ? 'outer' : 'inner'} ${ang} rad ${v} m/s: body within ${faceGap.toFixed(2)} m of the wall line (face at 0.32)${outside ? ' (outside the map)' : ''}`);
    }
  }
}
console.log((fails.length ? 'FAIL' : 'OK  ') + ' I-95 walls'.padEnd(37), `${runs} runs into both walls · the body never closer than ${minFace.toFixed(2)} m to a wall's line (its face is at 0.32 m: the drawn 0.64 m jersey wall, v110.47 exact) · centreline reference ${minOuter.toFixed(2)} / ${minInner.toFixed(2)} m`);
// the closures: straight at them along the lanes at 45 m/s
let cfail = [];
for (const cl of design.i95.closures) {
  const u = [Math.sin(cl.h), Math.cos(cl.h)], nrm = [Math.cos(cl.h), -Math.sin(cl.h)];
  for (const lane of [-9.2, -5.5, -1.9, 1.9, 5.5, 9.2]) {
    const st = { ...initialVehicle({ x: cl.p[0] - u[0] * 60 + nrm[0] * lane, z: cl.p[1] - u[1] * 60 + nrm[1] * lane, heading: cl.h }), contactGrace: 0, speed: 45 };
    let past = -1e9;
    for (let t = 0; t < 3; t += 1 / 60) { advanceVehicle(st, { steer: 0, gas: 1, reverse: 0, handbrake: false }, car, [], 1 / 60); past = Math.max(past, (st.x - cl.p[0]) * u[0] + (st.z - cl.p[1]) * u[1]); }
    if (past > -.2) cfail.push(`${cl.id} lane ${lane}: centre ${past.toFixed(2)} m past the line`);
  }
}
console.log((cfail.length ? 'FAIL' : 'OK  ') + ' I-95 closures (north and south)'.padEnd(37), cfail.length ? cfail.join(' · ') : 'all six lanes stopped at both barricades at 45 m/s');
process.exitCode = fails.length || cfail.length ? 1 : 0;
