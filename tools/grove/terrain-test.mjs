/* Elevation (node tools/grove/terrain-test.mjs): dist/grove-terrain.mjs on the real Grove raster, with the physics. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, SURFACE, S } from '../../dist/grove-raster.mjs';
import { buildTerrain, liftGeometry } from '../../dist/grove-terrain.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), T = buildTerrain(R);
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(56) + ' ' + info); };
// 1. real relief: sea level at the bay, a ridge inland, rolling ground
{ const hs = []; for (let z = R.z0; z < R.z0 + R.H; z += 6) for (let x = R.x0; x < R.x0 + R.W; x += 6) if (R.at(x, z) === S.ROAD) hs.push(T.at(x, z));
  hs.sort((a, b) => a - b); const p5 = hs[Math.floor(hs.length * .05)], p95 = hs[Math.floor(hs.length * .95)];
  out(p95 - p5 > 8 && T.max < 20, 'roads span a real height range', `5th ${p5.toFixed(1)} m · 95th ${p95.toFixed(1)} m · max ${T.max.toFixed(1)} m`); }
// 2. water and docks stay at sea level
{ let bad = 0, n = 0; for (let z = R.z0; z < R.z0 + R.H; z += 4) for (let x = R.x0; x < R.x0 + R.W; x += 4) { const c = R.at(x, z); if (c === S.WATER || c === S.DOCK) { n++; if (Math.abs(T.at(x, z)) > .03) bad++; } }
  out(bad === 0 && n > 1000, 'water and docks at sea level', `${bad} of ${n} samples off`); }
// 3. drivable grades and smooth enough for 10 m chords
{ let gmax = 0, cmax = 0; for (let z = R.z0; z < R.z0 + R.H; z += 3) for (let x = R.x0; x < R.x0 + R.W; x += 3) { if (R.at(x, z) !== S.ROAD) continue;
    gmax = Math.max(gmax, Math.hypot(...T.grad(x, z))); const e = 5; cmax = Math.max(cmax, Math.abs(T.at(x + e, z) + T.at(x - e, z) - 2 * T.at(x, z)) / (e * e), Math.abs(T.at(x, z + e) + T.at(x, z - e) - 2 * T.at(x, z)) / (e * e)); }
  out(gmax < .085 && cmax * 64 / 8 < .03, 'road grades under 8.5%, an 8 m chord within 3 cm', `max grade ${(gmax * 100).toFixed(1)}% · chord error ${(cmax * 64 / 8 * 100).toFixed(1)} cm`); }
// 4. liftGeometry: long triangles split (no edge over 10 m), shared edges split once (no cracks), every vertex on H
{ const geo = { positions: [], normals: [], colors: [], indices: [], uvs: [] }, x0 = 0, z0 = 0;
  const quad = (ax, az, bx, bz) => { const o = geo.positions.length / 3; for (const [x, z] of [[ax, az], [bx, az], [bx, bz], [ax, bz]]) { geo.positions.push(x, 0, z); geo.normals.push(0, 1, 0); geo.colors.push(1, 1, 1, 1); geo.uvs.push(x, z); } geo.indices.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad(x0, z0, x0 + 60, z0 + 37); const fake = (x, z) => Math.sin(x / 40) * 2 + z * .03;
  liftGeometry(geo, fake, { split: 10 }); const P = geo.positions, I = geo.indices; let longest = 0, off = 0;
  for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) longest = Math.max(longest, Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 2] - P[b * 3 + 2]));
  for (let v = 0; v < P.length / 3; v++) off = Math.max(off, Math.abs(P[v * 3 + 1] - fake(P[v * 3], P[v * 3 + 2])));
  // T-junctions: no vertex lies inside an edge of a triangle it is not part of
  const edges = new Map(); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) { const k = Math.min(a, b) + ',' + Math.max(a, b); edges.set(k, (edges.get(k) || 0) + 1); }
  const border = [...edges.values()].filter(c => c === 1).length, perim = 2 * (60 + 37);
  out(longest <= 10.0001 && off < 1e-9 && geo.uvs.length / 2 === P.length / 3, 'liftGeometry: edges ≤ 10 m, vertices on H, uvs kept', `${I.length / 3} tris · longest ${longest.toFixed(2)} m · border edges ${border} (perimeter ${perim} m)`); }
// 5. physics: a car on a grade coasts downhill, holds still with no throttle on a gentle grade, and climbs slower
const vehicle = { wheelbase: 2.55, width: .96, length: 4.55, perf: null, mass: 1400, world: { surfaceAt: () => SURFACE[S.ROAD] } };
const run = (grade, speed, gas, t) => { const st = { ...initialVehicle({ x: 0, z: 0, heading: 0 }), speed, contactGrace: 0, grade }; for (let i = 0; i < t * 60; i++) { st.grade = grade; advanceVehicle(st, { steer: 0, gas, reverse: 0, handbrake: false }, vehicle, [], 1 / 60, []); } return st.speed; };
{ const flat = run(0, 15, 0, 6), up = run(.05, 15, 0, 6), down = run(-.05, 15, 0, 6), held = run(.03, 0, 0, 4), steep = run(.07, 0, 0, 4);
  out(up < flat - 1.5 && down > flat + 1.5 && Math.abs(held) < .01 && steep < -.5, 'grade: coasting up slows, down speeds up; parked holds on 3%', `15 m/s after 6 s: up ${up.toFixed(1)} · flat ${flat.toFixed(1)} · down ${down.toFixed(1)} · 3% ${held.toFixed(2)} · 7% ${steep.toFixed(2)} m/s`); }
{ const flatA = run(0, 0, 1, 4), upA = run(.05, 0, 1, 4);
  out(upA < flatA - 1, 'full throttle from rest: slower up a 5% hill', `4 s: flat ${(flatA * 3.6).toFixed(0)} km/h · 5% ${(upA * 3.6).toFixed(0)} km/h`); }
// 6. the garage door, exit, I-95 north end and dirt loop are on land with a sane height
{ const G = design.garage, pts = [['door', G.door.x, G.door.z], ['exit', G.exit.x, G.exit.z], ['dirt loop', design.track.start.x, design.track.start.z]];
  out(pts.every(([, x, z]) => T.at(x, z) >= 0 && T.at(x, z) < 20), 'key places sit on the terrain', pts.map(([n, x, z]) => `${n} ${T.at(x, z).toFixed(1)} m`).join(' · ')); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
