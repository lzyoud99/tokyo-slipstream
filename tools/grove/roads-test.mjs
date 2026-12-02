/* v110.82: roads, entrances, exits and curbs (node tools/grove/roads-test.mjs).
 *  - a car with the real physics drives through every I-95 entrance both ways, in the middle and near each side, and
 *    touches nothing; the paving there is all drivable
 *  - no wall collision anywhere that a wall is not drawn (every solid wall point is on a drawn wall line)
 *  - every street that meets I-95 goes through the wall (v110.84)
 *  - v110.84: streets are joined up (few dead ends left), car parks have marked stalls on paving, narrow two-way roads are widened
 *  - raised curbs never overlap each other and never stand on a road; joined pieces meet without a step
 *  - the endless I-95's exits: the car can use the whole drawn road, and stops at the drawn walls */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { buildRelief, RELIEF, runSpan } from '../../dist/grove-relief.mjs';
import { parkingBays, parkingSlots } from '../../dist/grove-traffic.mjs';
import { lineDistance } from '../../dist/grove-mouths.mjs';
import { lotStalls, STALL } from '../../dist/grove-lots.mjs';
import { continuations } from '../../dist/grove-streets.mjs';
import { HIGHWAY, exitEdge, highwayCode, exitCuts, DIVIDER, END_WALL, CLOSED_EXIT } from '../../dist/highway-exit.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(66) + ' ' + info); };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), I = design.i95;
const fmt = p => `(${p[0].toFixed(0)}, ${p[1].toFixed(0)})`;
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > z) !== (poly[j][1] > z) && x < (poly[j][0] - poly[i][0]) * (z - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; };
const car = surfaceAt => ({ wheelbase: 2.7, width: 1.0, length: 4.9, perf: null, mass: 1500, world: { surfaceAt } });
const grove = car((x, z) => SURFACE[R.codeAt(x, z)]);

// 1. entrances
{ const names = I.mouths.map(m => m.name), need = ['I-95 · SW 27th Avenue', 'I-95 · Grand Avenue', 'Miami International Airport', 'South Dixie Highway', 'Southwest 22nd Avenue', 'Aviation Avenue', 'Tigertail Avenue', 'Mary Street', 'Hibiscus Street', 'Southwest 25th Terrace', 'service'];
  out(need.every(n => names.includes(n)) && names.filter(n => n === 'South Dixie Highway').length === 2, 'every entrance is there (both sides of South Dixie Highway)', `${names.length} entrances, ${I.gaps.length} openings in the wall`);
  const blocked = [];
  for (const m of I.mouths) for (const q of m.polys) { const xs = q.map(p => p[0]), zs = q.map(p => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += .25) for (let z = Math.min(...zs); z < Math.max(...zs); z += .25)
      if (inPoly(q, x, z) && R.solidAt(x, z) && !design.barriers.some(b => lineDistance([x, z], b) < .33)) blocked.push(m.name + fmt([x, z])); }
  out(!blocked.length, 'entrance paving: nothing solid except the drawn wall ends', blocked.slice(0, 4).join(' ') || 'all clear');
  // from one side of the opening to the other, and out along the street: paving all the way, no wedge of grass
  const soft = []; for (const m of I.mouths) for (let k = 1; k < m.spine.length - 1; k++) { const p0 = m.spine[k], q = m.spine[k + 1], l0 = Math.hypot(q[0] - p0[0], q[1] - p0[1]) || 1, u = [(q[0] - p0[0]) / l0, (q[1] - p0[1]) / l0], half = m.w / 2 - .9;
    for (let l = -half; l <= half; l += .3) { const p = [p0[0] - u[1] * l, p0[1] + u[0] * l], c = R.codeAt(...p); if (c !== S.ROAD && c !== S.PAVE && c !== S.BARRIER) soft.push(m.name + fmt(p)); } }
  out(!soft.length, 'entrances are paved right across, with no grass left in them', soft.length ? `${soft.length} points, such as ${soft[0]}` : `${I.mouths.length} entrances`);
  let runs = 0; const hits = [];
  for (const m of I.mouths) for (const way of [1, -1]) for (const off of [-.5, 0, .5]) for (const v of [8, 16]) {
    // along the street's own line on the town side, straight on to the near lanes
    const lat = off * Math.max(0, m.w - 2.8), side = [-m.u[1] * lat, m.u[0] * lat], a = [m.at[0] + m.u[0] * 9 + side[0], m.at[1] + m.u[1] * 9 + side[1]];
    const b = [m.at[0] - m.u[0] * 9 + side[0], m.at[1] - m.u[1] * 9 + side[1]], [from, to] = way > 0 ? [a, b] : [b, a];
    const st = { ...initialVehicle({ x: from[0], z: from[1], heading: Math.atan2(to[0] - from[0], to[1] - from[1]) }), speed: v, contactGrace: 0 };
    if (R.solidAt(...from) || R.solidAt(...to)) { hits.push(`${m.name}: an end point is solid`); continue; }
    const c0 = st.contacts || 0; let far = 0;
    for (let t = 0; t < 18 / v; t += 1 / 60) { advanceVehicle(st, { steer: 0, gas: .3, reverse: 0, handbrake: false }, grove, [], 1 / 60); far = Math.hypot(st.x - from[0], st.z - from[1]); if (far > 17) break; }
    runs++; if ((st.contacts || 0) !== c0 || far < 14) hits.push(`${m.name} ${way > 0 ? 'on' : 'off'} ${off}: ${st.contacts - c0} contacts, ${far.toFixed(1)} m`);
  }
  out(!hits.length, 'a 2 m wide car drives on and off I-95 at every entrance', hits.slice(0, 4).join(' · ') || `${runs} runs at 29 and 58 km/h, no contact`);
}
// 2. no invisible walls: every wall cell is solid only where a drawn wall is
{ let ghosts = 0, first = ''; for (let i = 0; i < R.codes.length; i++) { if (R.codes[i] !== S.BARRIER) continue; const cx = R.x0 + i % R.W, cz = R.z0 + Math.floor(i / R.W);
    for (const [u, v] of [[.2, .2], [.8, .2], [.5, .5], [.2, .8], [.8, .8]]) { const p = [cx + u, cz + v]; if (R.codeAt(...p) === S.BARRIER && !design.barriers.some(b => lineDistance(p, b) < .34)) { ghosts++; first ||= fmt(p); } } }
  out(!ghosts, 'district: no solid wall without a drawn wall', ghosts ? `${ghosts} points, first ${first}` : `${design.barriers.length} walls`);
  // v110.84: the wall opens for every street that reaches it
  const shut = I.mouths.filter(m => R.codeAt(...m.at) === S.BARRIER || R.codeAt(m.at[0] + m.u[0] * 2, m.at[1] + m.u[1] * 2) === S.BARRIER);
  out(!I.deadEnds.length && !shut.length && I.mouths.filter(m => m.kind === 'street').length > 35, 'every street that reaches I-95 goes through the wall', shut.map(m => m.name + fmt(m.at)).join(' ') || `${I.mouths.length} openings, no closed street`);
}
// 3. curbs
{ const rel = buildRelief(data, design, R), runs = rel.runs, G = 20, key = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G), grid = new Map(), roads = new Map();
  const at = (r, s, l) => [r.a[0] + r.fx * s + r.rx * l * r.side, r.a[1] + r.fz * s + r.rz * l * r.side];
  const points = (r, step, lats, fn) => { for (const o of lats) { const l = r.w / 2 + o, [a, b] = runSpan(r, l); for (let s = a + .06; s < b - .06; s += step) fn(at(r, s, l), s, l); } };
  for (const r of runs) { const ks = new Set(); points(r, 2, [0, r.walk / 2, r.walk], p => { for (const dx of [-2, 0, 2]) for (const dz of [-2, 0, 2]) ks.add(key(p[0] + dx, p[1] + dz)); }); for (const k of ks) { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(r); } }
  for (const r of data.roads) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5) + 1, ks = new Set();
    for (let k = 0; k <= n; k++) for (const dx of [-12, 0, 12]) for (const dz of [-12, 0, 12]) ks.add(key(a[0] + (b[0] - a[0]) * k / n + dx, a[1] + (b[1] - a[1]) * k / n + dz)); for (const k of ks) { if (!roads.has(k)) roads.set(k, []); roads.get(k).push([a, b, r.w / 2]); } }
  const inside = (r, p) => { const dx = p[0] - r.a[0], dz = p[1] - r.a[1], l = (dx * r.rx + dz * r.rz) * r.side, s = dx * r.fx + dz * r.fz; if (l < r.w / 2 + .05 || l > r.w / 2 + r.walk - .05) return false; const [a, b] = runSpan(r, l); return s > a + .05 && s < b - .05; };
  let over = 0, road = 0, n = 0, first = '';
  for (const r of runs) points(r, .25, r.walk < 1 ? [.05, .2, r.walk - .05] : [.05, .3, .6, 1, 1.4, 1.85], p => { n++; const k = key(...p);
    if ((grid.get(k) || []).some(q => q !== r && inside(q, p))) { over++; first ||= fmt(p); }
    if ((roads.get(k) || []).some(([a, b, h]) => lineDistance(p, [a, b]) < h - .06)) { road++; first ||= fmt(p); } });
  out(!over && !road, 'raised curbs: none overlap and none stand on a road', over || road ? `${over} + ${road} points, first ${first}` : `${runs.length} pieces, ${n} points`);
  let joints = 0, step = 0;
  for (const r of runs) for (const e of [0, 1]) { if (!(e ? r.j1 : r.j0)) continue; joints++; for (const o of r.walk < 1 ? [.2] : [.3, 1, 1.7]) { const l = r.w / 2 + o, s = runSpan(r, l)[e] + (e ? -.02 : .02); if (Math.abs(rel.heightAt(...at(r, s, l)) - RELIEF.kerb) > 1e-6) step++; } }
  out(joints > 300 && !step && joints % 2 === 0, 'raised curbs: joined pieces keep their full height round a bend', `${joints} joined ends, ${step} steps`);
}
// 3b. v110.83: the small roads have the same parts as the main ones, and parking bays are flush and clear
{ const bays = parkingBays(data, R, design), rel = buildRelief(data, design, R, bays), again = parkingBays(data, R, design);
  const on = (r, roads) => roads.some(q => q.p.some((p, i) => i && Math.abs(q.p[i - 1][0] - r.a[0]) + Math.abs(q.p[i - 1][1] - r.a[1]) + Math.abs(p[0] - r.b[0]) + Math.abs(p[1] - r.b[1]) < .01));
  const km = (roads, walk) => rel.runs.filter(r => r.walk === walk && r.w > 0 && on(r, roads)).reduce((n, r) => n + r.s1 - r.s0, 0) / 1000;
  const small = data.roads.filter(r => r.c === 'residential' || r.c === 'unclassified'), service = data.roads.filter(r => r.c === 'service');
  const a = km(small, RELIEF.walk), b = km(service, RELIEF.service), rings = rel.runs.filter(r => r.w === 0).length, round = R.culdesacs.filter(c => rel.runs.some(r => r.w === 0 && Math.abs(Math.hypot(r.a[0] - c.x, r.a[1] - c.z) - c.r) < .05)).length;
  out(a > 12 && b > 12 && round === R.culdesacs.length && !R.culdesacs.some(c => lineDistance([c.x, c.z], I.dense) < I.width / 2 + c.r), 'small streets, service roads and turning circles have raised curbs', `${a.toFixed(1)} km of sidewalk · ${b.toFixed(1)} km of service-road curb · ${round}/${R.culdesacs.length} circles (${rings} pieces)`);
  let raised = 0, road = 0, solid = 0;
  for (const q of bays) { const f = [Math.sin(q.heading), Math.cos(q.heading)]; for (let u = -2.9; u <= 2.9; u += .29) for (let v = -1; v <= 1; v += .25) { const p = [q.x + f[0] * u + q.out[0] * v, q.z + f[1] * u + q.out[1] * v];
    if (rel.heightAt(...p) > .001) raised++; if (R.solidAt(...p)) solid++; if (data.roads.some(r => r !== q.road && r.p.some((e, i) => i && Math.abs(r.p[i - 1][0] - p[0]) < 300 && lineDistance(p, [r.p[i - 1], e]) < r.w / 2))) road++; } }
  out(bays.length > 150 && !raised && !solid && !road, 'parking bays are flush, clear and off every other road', `${bays.length} bays · ${raised} raised, ${solid} solid, ${road} on another road`);
  const slots = parkingSlots(data, R, () => .5, bays).filter(s => s.kerb);
  out(JSON.stringify(bays.map(q => [q.x, q.z])) === JSON.stringify(again.map(q => [q.x, q.z])) && slots.length === bays.length && slots.every((s, i) => s.x === bays[i].x && s.z === bays[i].z), 'cars beside the road park only in the marked bays', `${slots.length} places, the same every time`);
}
// 3c. v110.83: no resource monitor on any page; a frame-rate counter that starts hidden, with its switch under AUDIO / VIDEO
{ const read = f => fs.readFileSync(new URL('../../dist/' + f, import.meta.url), 'utf8'), bad = [];
  for (const f of ['grove.html', 'playcanvas.html', 'index.html']) { const s = read(f), panel = s.slice(s.indexOf('id="graphicsPanel"'));
    if (/beta-stats|diagnostics|id="stats"/.test(s)) bad.push(f + ': monitor'); if (!/id="fpsCounter"[^>]* hidden/.test(s)) bad.push(f + ': counter'); if (!/id="showFps" type="checkbox"/.test(panel)) bad.push(f + ': switch'); if (!s.includes('./fps-counter.mjs')) bad.push(f + ': script'); }
  for (const f of ['game.js', 'playcanvas-drive.mjs', 'playcanvas-grove-drive.mjs', 'style.css', 'viewport.css', 'playcanvas-v109.css']) if (/beta-stats|betaStats|byId\('stats'\)/.test(read(f))) bad.push(f);
  out(!bad.length, 'no resource monitor; FPS counter under AUDIO / VIDEO on every page', bad.join(', ') || 'The Grove, Bayshore and Legacy'); }
// 4. pieces of one street know each other both ways, so lines and curbs run through the joins
{ const c = continuations(data.roads); let pairs = 0, oneWay = 0; c.forEach((s, i) => { for (const j of s) { pairs++; if (!c[j].has(i)) oneWay++; } }); out(pairs > 100 && !oneWay, 'pieces of the same street are joined', `${pairs / 2} joins`); }
// 5. the endless I-95's exits
{ const H = HIGHWAY, place = (x, into, open) => highwayCode(x, into, open) === 'wall', bad = [];
  const boxes = open => [DIVIDER, END_WALL, ...(open ? [] : [CLOSED_EXIT])];
  for (const open of [true, false]) for (let into = -H.exitAt; into < H.period - H.exitAt; into += .5) for (let x = -H.shoulder - H.exitLane - 1; x < H.shoulder + 1; x += .1) {
    const shown = x > H.shoulder || x < -exitEdge(into) || boxes(open).some(b => x >= b[0] && x <= b[1] && into >= b[2] && into <= b[3]);
    if (shown !== place(x, into, open)) bad.push([x.toFixed(1), into]); }
  // the drawing cuts the wall into straight pieces: their ends must be on the edge the car meets
  for (let z = 0; z < H.period; z += 50) { const cuts = exitCuts(z, z + 50); for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], xa = exitEdge(a + .01 - H.exitAt), xb = exitEdge(b - .01 - H.exitAt);
    for (let k = .05; k < 1; k += .1) if (Math.abs(xa + (xb - xa) * k - exitEdge(a + (b - a) * k - H.exitAt)) > .02) bad.push(['edge', a + (b - a) * k]); } }
  out(!bad.length, 'endless I-95: solid exactly where the walls and barricades are drawn', bad.length ? `${bad.length} points, first ${bad[0]}` : 'both kinds of exit, the whole repeat');
  const drive = (x, z0, heading, v, secs, open) => { const st = { ...initialVehicle({ x, z: z0, heading }), speed: v, contactGrace: 0 }, c = car((px, pz) => { const k = highwayCode(px, pz, open); return k === 'wall' ? SURFACE[S.BARRIER] : SURFACE[k === 'road' ? S.ROAD : S.PAVE]; }), c0 = st.contacts || 0;
    for (let t = 0; t < secs; t += 1 / 60) advanceVehicle(st, { steer: 0, gas: .4, reverse: 0, handbrake: false }, c, [], 1 / 60); return { z: st.z, hits: (st.contacts || 0) - c0 }; };
  // x: into metres are used as z here
  const after = drive(-8.9, H.exitLength + 4, 0, 30, 5, true), lane = drive(-11, -2, 0, 20, 5.5, true), through = drive(-5.4, -100, 0, 40, 8, true), end = drive(-9.2, 150, 0, 20, 5, true), shut = drive(-12.9, 5, 0, 12, 5, false);
  out(!after.hits && after.z > H.exitLength + 140, 'endless I-95: the shoulder after an exit is open', `${(after.z - H.exitLength).toFixed(0)} m driven, ${after.hits} contacts`);
  out(!lane.hits && lane.z > 130 && !through.hits, 'endless I-95: the exit lane and the through lanes are clear', `exit lane to ${lane.z.toFixed(0)} m, ${lane.hits + through.hits} contacts`);
  out(end.hits > 0 && end.z < H.exitLength - 2 && shut.hits > 0 && shut.z < CLOSED_EXIT[2], 'endless I-95: the end wall and a closed exit stop the car', `stopped at ${end.z.toFixed(1)} and ${shut.z.toFixed(1)} m`);
}
// v110.84: joined streets, car parks and wide enough roads
{ const key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1), uses = new Map();
  for (const r of data.roads) r.p.forEach((p, i) => uses.set(key(p), (uses.get(key(p)) || 0) + (i === 0 || i === r.p.length - 1 ? 1 : 2)));
  let dead = 0; const near = (p, r) => lineDistance(p, r.p) < r.w / 2 + .6;
  for (const r of data.roads) for (const p of [r.p[0], r.p.at(-1)]) if (uses.get(key(p)) === 1 && R.at(...p) !== S.OUT && !data.roads.some(o => o !== r && near(p, o)) && !I.mouths.some(m => Math.hypot(m.at[0] - p[0], m.at[1] - p[1]) < 25)) dead++;
  out(dead < 80 && data.roadsOSM && data.parking.some(p => p.gen === 'aisles') && data.parking.some(p => p.gen === 'end'), 'streets are joined up; car parks at the ends and round the aisles', `${dead} street ends left (113 before), ${data.parking.filter(p => p.gen).length} car parks added`);
  const st = lotStalls(data, R); let bad = 0, close = 0;
  for (const q of st) { const P = (t, o) => [q.a[0] + q.f[0] * t + q.out[0] * o, q.a[1] + q.f[1] * t + q.out[1] * o]; for (const [t, o] of [[.2, .3], [STALL.w - .2, .3], [.2, STALL.d - .2], [STALL.w - .2, STALL.d - .2], [STALL.w / 2, STALL.d / 2]]) if (R.codeAt(...P(t, o)) !== S.PAVE) bad++; }
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) if (Math.abs(st[i].x - st[j].x) < 2.5 && Math.hypot(st[i].x - st[j].x, st[i].z - st[j].z) < 2.45) close++;
  out(st.length > 1000 && !bad && !close, 'car park stalls: on paving, clear of each other', `${st.length} stalls, ${bad} corners off the paving, ${close} overlapping`);
  const narrow = data.roads.filter(r => !r.o && r.c === 'service' && r.w < 5 && lineDistance(r.p[0], r.p) === 0 && r.p.reduce((L, p, i) => L + (i ? Math.hypot(p[0] - r.p[i - 1][0], p[1] - r.p[i - 1][1]) : 0), 0) > 60 && r.p.every(p => { for (const sd of [-1, 1]) { const c = R.at(p[0] + sd * 3.6, p[1]); if (c === S.BUILDING || c === S.WATER) return false; } return true; }));
  out(narrow.length < 20, 'two-way service roads over 60 m: most widened for two cars (before: 50)', `${narrow.length} still under 5 m with room beside them`);
}
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
