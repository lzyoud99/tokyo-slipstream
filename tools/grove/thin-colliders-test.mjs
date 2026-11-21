/* Thin solids (node tools/grove/thin-colliders-test.mjs): v110.47 QA regressions. The Regatta Park fence and the
 * start-gantry sign used to be driven / flown through (the fence was a 0.5 m stroke on the 1 m raster that missed
 * cells; the sign panel had no collider); posts carried up to 19 cm of invisible padding. Real physics, the same
 * colliders the renderer registers (grove-colliders.mjs addTrackColliders). */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, SURFACE } from '../../dist/grove-raster.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { makePropColliders, addTrackColliders } from '../../dist/grove-colliders.mjs';
import { stepPerson } from '../../dist/grove-onfoot.mjs';
import { groundOutline, openRing } from '../../dist/grove-landmark-shapes.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), T = design.track;
const props = makePropColliders(), gantry = addTrackColliders(props, T);
const segX = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(60) + ' ' + info); };
let alt = 0; const H = 1.3;   // the car's flying height (Roadster jets) and its body height
const world = { surfaceAt: (x, z) => SURFACE[R.codeAt(x, z)], obstacle: (x, z, h, B, L) => props.box(x, z, h, B, L, alt, alt + H) };
const rennsport = { wheelbase: 2.45, width: .95, length: 4.5, mass: 1450, perf: null, world };
const roadster = { wheelbase: 2.58, width: .99, length: 4.18, mass: 1800, perf: null, world };
const overlaps = (st, car) => !!props.box(st.x, st.z, st.heading, car.width, car.length / 2, alt, alt + H);
function run(st, car, secs, dt, inp) {
  let contacts = 0, overlap = 0;
  for (let t = 0; t < secs; t += dt) { const l0 = st.lastImpact || 0; advanceVehicle(st, inp, car, [], dt); if ((st.lastImpact || 0) > l0) contacts++; if (overlaps(st, car)) overlap++; }
  return { contacts, overlap };
}
// 1. Codex's replay: the Rennsport at 18 km/h from (-392.18, -189.28), heading -1.633, at the fence at x -398.17
{ const st = { ...initialVehicle({ x: -392.18, z: -189.28, heading: -1.633 }), contactGrace: 0, speed: 5 };
  const r = run(st, rennsport, 4, 1 / 60, { steer: 0, gas: .15 });
  out(r.contacts > 0 && !r.overlap && st.x > -398.17 + 2, 'QA1 replay: Rennsport at the fence (x -398.17) stops at the rails', `contacts ${r.contacts} · overlapping 0 · nose stopped at x ${(st.x + Math.sin(st.heading) * 2.25).toFixed(2)}`); }
// 2. every 12 m along every fence run, from both sides, square on and at 35 degrees, 18 and 50 km/h, 60 and 10 fps
{ let n = 0, through = 0, ov = 0, worstGap = 0;
  for (const f of T.fences) for (let i = 1; i < f.length; i += 6) {
    const a = f[i - 1], b = f[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .3) continue;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    for (const side of [1, -1]) for (const ang of [0, .6]) for (const [v, dt] of [[5, 1 / 60], [14, 1 / 10]]) {
      const dir = [-nx * side, -nz * side], h0 = Math.atan2(dir[0], dir[1]) + ang, sx = m[0] + nx * side * 5 - Math.sin(h0) * .0, sz = m[1] + nz * side * 5;
      if (SURFACE[R.at(sx, sz)].solid) continue;
      const st = { ...initialVehicle({ x: sx, z: sz, heading: h0 }), contactGrace: 0, speed: v };
      if (overlaps(st, rennsport)) continue;
      // crossed = the centre's path crosses any fence rail (not just the line through this one: runs near a fence's
      // end can legitimately pass round it)
      let crossed = false; const cross = (p0, p1) => { for (const g of T.fences) for (let k = 1; k < g.length; k++) if (segX(p0, p1, g[k - 1], g[k])) return true; return false; };
      for (let t = 0; t < 2; t += dt) { const p0 = [st.x, st.z]; const l0 = st.lastImpact || 0; advanceVehicle(st, { steer: 0, gas: .3 }, rennsport, [], dt); if (overlaps(st, rennsport)) ov++; if (cross(p0, [st.x, st.z])) crossed = true; }
      n++; if (crossed) through++;
    }
  }
  out(n >= 40 && !through && !ov, 'QA1: fence approaches from both sides (square / 35°, 18 / 50 km/h, 60 / 10 fps)', `${n} runs · ${through} through · ${ov} overlapping the rails`); }
// 3. the openings stay open: the entry lane from Pan American Drive is clear of every rail
{ let minGap = 1e9; const E = T.entry;
  for (let i = 1; i < E.length; i++) { const a = E[i - 1], b = E[i], h = Math.atan2(b[0] - a[0], b[1] - a[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0; s <= l; s += .5) { const x = a[0] + (b[0] - a[0]) * s / l, z = a[1] + (b[1] - a[1]) * s / l; if (props.box(x, z, h, .95, 2.25)) minGap = -1; } }
  out(minGap !== -1, 'QA1: the entry opening stays open (a car along the entry lane)', minGap === -1 ? 'blocked' : 'clear all along'); }
// 4. on foot: walking and running into the fence stops at the rails
{ const f = T.fences[0], a = f[2], b = f[3], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
  let worst = 1e9;
  for (const side of [1, -1]) for (const run of [false, true]) {
    const p = { x: m[0] + nx * side * 3, z: m[1] + nz * side * 3, heading: Math.atan2(-nx * side, -nz * side) };
    const env = { solid: (x, z) => SURFACE[R.at(x, z)].solid, groundAt: () => 0, cars: [], circle: (x, z, r) => !!props.circle(x, z, r, 0, 1.75) };
    for (let t = 0; t < 4; t += 1 / 60) stepPerson(p, { fwd: 1, run, yaw: p.heading }, 1 / 60, env);
    worst = Math.min(worst, (p.x - m[0]) * nx * side + (p.z - m[1]) * nz * side);
  }
  out(worst > .3, 'QA1: on foot, walking and running into the fence stops at it', `closest centre ${worst.toFixed(2)} m from the rail line (body radius 0.30, rail 0.07)`); }
// 5. the start-gantry sign: the Roadster flying at the panel's height hits it; cars drive underneath
{ const d = [.482, .876], c = [-386, -170], h0 = Math.atan2(d[0], d[1]);
  const pass = (a, v) => { alt = a; const st = { ...initialVehicle({ x: c[0] - d[0] * 9, z: c[1] - d[1] * 9, heading: h0 }), contactGrace: 0, speed: v };
    const r = run(st, roadster, 2.5, 1 / 60, { steer: 0, gas: .4 }); const past = (st.x - c[0]) * d[0] + (st.z - c[1]) * d[1]; alt = 0; return { ...r, past }; };
  const air = pass(6.3, 20), ground = pass(0, 12), ceiling = pass(9, 20);
  out(air.contacts > 0 && air.past < 0 && !air.overlap, 'QA2: Roadster at 6.3 m (the panel 5.75-7.45 m) hits the sign', `contacts ${air.contacts} · stopped ${(-air.past).toFixed(1)} m before the panel line`);
  out(!ground.contacts && ground.past > 10, 'QA2: on the ground it drives cleanly under the sign', `contacts ${ground.contacts} · ${ground.past.toFixed(1)} m past`);
  out(!ceiling.contacts && ceiling.past > 10, 'QA2: flying above it (9 m) clears it', `contacts ${ceiling.contacts} · ${ceiling.past.toFixed(1)} m past`); }
// 6. thin poles, exact: a 0.11 m signal pole, a 0.10 m sign post, a 0.17 m streetlight base, head-on and on the corner,
// at 60 and 10 fps: never inside, and the car stops within a few centimetres of the visible surface (no padding)
{ const P = makePropColliders(), x0 = -300, z0 = -60; let worstIn = 0, worstGap = 0, n = 0;
  for (const r of [.1, .11, .17]) for (const lat of [0, .85]) for (const dt of [1 / 60, 1 / 10]) {
    P.all.length = 0; const Q = makePropColliders(); Q.add(x0, z0, r, 6, 'pole');
    const w = { surfaceAt: () => SURFACE[2], obstacle: (x, z, h, B, L) => Q.box(x, z, h, B, L, 0, 1.3) }, car = { ...rennsport, world: w };
    const st = { ...initialVehicle({ x: x0 - lat, z: z0 - 8, heading: 0 }), contactGrace: 0, speed: 8 };
    for (let t = 0; t < 2; t += dt) advanceVehicle(st, { steer: 0, gas: .2 }, car, [], dt);
    // distance from the pole's centre to the car's rectangle, minus the radius: < 0 inside, small > 0 a near touch
    const dx = x0 - st.x, dz = z0 - st.z, fx = Math.sin(st.heading), fz = Math.cos(st.heading), u = dx * Math.cos(st.heading) - dz * Math.sin(st.heading), v = dx * fx + dz * fz;
    const qu = Math.max(-car.width, Math.min(car.width, u)), qv = Math.max(-car.length / 2, Math.min(car.length / 2, v)), gap = Math.hypot(u - qu, v - qv) - r;
    n++; worstIn = Math.min(worstIn, gap); if (lat === 0) worstGap = Math.max(worstGap, gap);
  }
  out(worstIn > -.01 && worstGap < .12, 'QA7: thin poles: never inside, stops at the visible surface', `${n} runs · deepest ${(Math.min(0, worstIn) * 100).toFixed(1)} cm in · head-on rest gap at most ${(worstGap * 100).toFixed(0)} cm (was up to 19 cm of padding)`); }
// 7. QA4: the Grove tree at (596.515, -726.079) (0.32 m trunk), the Mustang at 24 m/s: head-on it stops; a corner
// scrape 1.17 m off-centre (11 cm of overlap) glances off and keeps most of its speed (it used to drop to 13 km/h)
{ const Q = makePropColliders(), tx = 596.515, tz = -726.079; Q.add(tx, tz, .32, 4.5, 'tree trunk');
  const w = { surfaceAt: (x, z) => Q.hit(x, z) ? { name: 'post', grip: 0, solid: true } : SURFACE[2], obstacle: (x, z, h, B, L) => Q.box(x, z, h, B, L, 0, 1.38) };
  const mustang = { wheelbase: 2.72, width: .958, length: 4.818, mass: 1900, perf: null, world: w };
  const go = lat => { const st = { ...initialVehicle({ x: tx - lat, z: tz - 12, heading: 0 }), contactGrace: 0, speed: 24 }; let before = 0, after = null;
    for (let t = 0; t < 2; t += 1 / 60) { const s0 = Math.hypot(st.speed, st.vLat || 0), l0 = st.lastImpact || 0; advanceVehicle(st, { steer: 0, gas: 0 }, mustang, [], 1 / 60); if ((st.lastImpact || 0) > l0 && after === null) { before = s0; after = Math.hypot(st.speed, st.vLat || 0); } }
    return { before, after, passed: st.z > tz + 3, end: st }; };
  const head = go(0), scrape = go(1.17);
  out(!head.passed && head.end.speed < .5, 'QA4: a tree trunk head-on stops the car', `bumper stopped ${(tz - head.end.z - 2.409 - .32).toFixed(2)} m from the bark`);
  out(scrape.passed && scrape.after > scrape.before * .6, 'QA4: a corner scrape (1.17 m off-centre) glances off and keeps going', `${(scrape.before * 3.6).toFixed(0)} -> ${(scrape.after * 3.6).toFixed(0)} km/h at the contact, then past the tree`); }
// 8. QA5 / QA6: the solid edge is the drawn one. Every kept building footprint, sampled every 2 m along its walls:
// 0.15 m inside is solid, 0.15 m outside is open (unless that point is in another building, a wall or water); every
// jersey wall: solid within 0.32 m of its line (its 0.64 m base), open from 0.40 m
{ const kept = data.buildings.filter(b => !b.skip && !b.part), G = new Map(), key = (x, z) => Math.floor(x / 50) + ',' + Math.floor(z / 50);
  const inP = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[i], [bx, bz] = p[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  for (const b of kept) { const xs = b.p.map(q => q[0]), zs = b.p.map(q => q[1]); for (let gx = Math.floor(Math.min(...xs) / 50); gx <= Math.floor(Math.max(...xs) / 50); gx++) for (let gz = Math.floor(Math.min(...zs) / 50); gz <= Math.floor(Math.max(...zs) / 50); gz++) { const k = gx + ',' + gz; if (!G.has(k)) G.set(k, []); G.get(k).push(b); } }
  const inAny = (x, z) => (G.get(key(x, z)) || []).some(b => inP(b.solidRing || b.p, x, z));
  const dl = (line, x, z) => { let d = 1e9; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
  const nearWall = (x, z) => design.barriers.some(w => dl(w, x, z) < .45);
  let n = 0, badIn = 0, badOut = 0;
  for (const b of kept) { const ring = b.solidRing || b.p; for (let i = 1; i < ring.length; i++) { const a = ring[i - 1], c = ring[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .8) continue;
    const nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l;
    for (let t = .4; t < l - .4; t += 2) { const x = a[0] + (c[0] - a[0]) * t / l, z = a[1] + (c[1] - a[1]) * t / l; const sg = inP(ring, x + nx * .15, z + nz * .15) ? 1 : -1; n++;
      if (!R.solidAt(x + nx * .15 * sg, z + nz * .15 * sg)) badIn++;
      const ox = x - nx * .15 * sg, oz = z - nz * .15 * sg; if (R.solidAt(ox, oz) && !inAny(ox, oz) && !nearWall(ox, oz) && !/water|outside/.test(SURFACE[R.at(ox, oz)].name)) badOut++; } } }
  out(!badIn && !badOut, 'QA5: building collision follows the drawn footprints (±0.15 m)', `${kept.length} buildings · ${n} wall samples · ${badIn} open just inside · ${badOut} solid just outside`);
  let wn = 0, wIn = 0, wOut = 0;
  for (const w of design.barriers) for (let i = 1; i < w.length; i++) { const a = w[i - 1], c = w[i], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < .8) continue; const nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l;
    for (let t = .4; t < l - .4; t += 3) { const x = a[0] + (c[0] - a[0]) * t / l, z = a[1] + (c[1] - a[1]) * t / l; wn++;
      for (const sd of [1, -1]) { if (!R.solidAt(x + nx * sd * .28, z + nz * sd * .28)) wIn++; const ox = x + nx * sd * .4, oz = z + nz * sd * .4; if (R.solidAt(ox, oz) && dl(w, ox, oz) > .35 && !design.barriers.some(w2 => w2 !== w && dl(w2, ox, oz) < .33) && !inAny(ox, oz) && !/water|outside/.test(SURFACE[R.at(ox, oz)].name)) wOut++; } } }
  out(!wIn && !wOut, 'QA6: I-95 / closure walls: solid to their 0.64 m base, open beyond', `${wn} samples · ${wIn} open within 0.28 m · ${wOut} solid at 0.40 m (was solid up to 1.4 m out)`); }
// 9. QA5 landmarks: the Grand Bay towers stand on their twisted floor plate, not the OSM footprint: solid exactly where
// drawn; and the Shake-A-Leg replay (x -661.22, z 105.51): the car stops at the drawn wall, not early
{ const byId = new Map(data.buildings.map(b => [b.id, b])), inP = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [ax, az] = p[i], [bx, bz] = p[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  let open = 0, ghost = 0;
  for (const id of ['w1529521451', 'w1529521452']) { const b = byId.get(id), g = groundOutline(b, i => byId.get(i) && openRing(byId.get(i).p)), xs = b.p.map(q => q[0]).concat(g.map(q => q[0])), zs = b.p.map(q => q[1]).concat(g.map(q => q[1]));
    for (let x = Math.min(...xs) - 2; x < Math.max(...xs) + 2; x += .5) for (let z = Math.min(...zs) - 2; z < Math.max(...zs) + 2; z += .5) { const sd = R.solidAt(x, z), dr = inP(g, x, z); if (dr && !sd) open++; if (sd && !dr && inP(b.p, x, z) && !data.buildings.some(o => o !== b && !o.skip && !o.part && Math.abs(o.p[0][0] - x) < 200 && inP(o.solidRing || o.p, x, z)) && !design.barriers.some(() => false)) { ghost++; if (ghost < 4) console.log('     ghost at', x.toFixed(1), z.toFixed(1), SURFACE[R.codeAt(x, z)].name); } } }
  out(!open && !ghost, 'QA5: Grand Bay towers solid exactly where drawn (twisted plate)', `${open * .25} m2 drawn but open · ${ghost * .25} m2 solid with nothing drawn`);
  const car = { ...rennsport, world: { surfaceAt: (x, z) => SURFACE[R.codeAt(x, z)] } }, q = [-661.22, 105.51], b = byId.get('w435519990');
  let k = 1, bd = 1e9; for (let i = 1; i < b.p.length; i++) { const a = b.p[i - 1], c = b.p[i], dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / l2)), d = Math.hypot(a[0] + dx * t - q[0], a[1] + dz * t - q[1]); if (d < bd) { bd = d; k = i; } }
  const a = b.p[k - 1], c = b.p[k], l = Math.hypot(c[0] - a[0], c[1] - a[1]); let nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l; if (inP(b.p, q[0] + nx * .3, q[1] + nz * .3)) { nx = -nx; nz = -nz; }
  const st = { ...initialVehicle({ x: q[0] + nx * 9, z: q[1] + nz * 9, heading: Math.atan2(-nx, -nz) }), contactGrace: 0, speed: 8 }; for (let t = 0; t < 3; t += 1 / 60) advanceVehicle(st, { steer: 0, gas: .1 }, car, [], 1 / 60);
  const gap = (st.x + Math.sin(st.heading) * 2.25 - q[0]) * nx + (st.z + Math.cos(st.heading) * 2.25 - q[1]) * nz;
  out(gap > -.01 && gap < .1, 'QA5: Shake-A-Leg Miami replay: the car stops at the drawn wall', `nose ${(gap * 100).toFixed(0)} cm from the wall (was 40 cm early)`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
