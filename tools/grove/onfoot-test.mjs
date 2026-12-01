/* Phase 2 logic (node tools/grove/onfoot-test.mjs): walking and running, walls and cars, jumps, hills, routes along the
 * streets, and the police (pursuit, busted, losing them). dist/grove-onfoot.mjs, dist/grove-police.mjs. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, SURFACE, S } from '../../dist/grove-raster.mjs';
import { buildRoadGraph } from '../../dist/grove-traffic.mjs';
import { buildTerrain } from '../../dist/grove-terrain.mjs';
import { stepPerson, routeOn, routeLength, PERSON } from '../../dist/grove-onfoot.mjs';
import { makePolice, POLICE } from '../../dist/grove-police.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), T = buildTerrain(R), graph = buildRoadGraph(data, R);
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(56) + ' ' + info); };
const solid = (x, z) => !!SURFACE[R.at(x, z)]?.solid;
const env = { solid, groundAt: (x, z) => T.at(x, z), cars: [] };
const E = design.garage.exit;
const person = () => ({ x: E.x, z: E.z, heading: E.heading });
const walk = (p, inp, secs, e = env) => { for (let i = 0; i < secs * 60; i++) stepPerson(p, inp, 1 / 60, e); return p; };
// 1. walk and run speeds, turning to face the way you go
{ const a = walk(person(), { fwd: 1, yaw: E.heading }, 2), b = walk(person(), { fwd: 1, run: true, yaw: E.heading }, 2);
  out(Math.abs(a.speed - PERSON.walk) < .05 && Math.abs(b.speed - PERSON.run) < .1, 'walk and sprint match the configured pace', `walk ${a.speed.toFixed(2)} · run ${b.speed.toFixed(2)} m/s`); }
// 2. into a building: stopped at the wall, never inside; sliding along it when walking at an angle
{ const b = data.buildings.find(q => !q.skip && !q.part && q.h > 10), c = b.p.reduce((m, p) => [m[0] + p[0] / b.p.length, m[1] + p[1] / b.p.length], [0, 0]);
  let sx = c[0] - 60; while (sx < c[0] && solid(sx, c[1])) sx += 1;
  const p = { x: sx, z: c[1], heading: Math.PI / 2 }; let inside = false; for (let i = 0; i < 60 * 30; i++) { stepPerson(p, { fwd: 1, run: true, yaw: Math.PI / 2 }, 1 / 60, env); if (solid(p.x, p.z)) inside = true; }
  out(!inside && p.speed < .5, 'running into a building: stops at the wall', `ended ${(c[0] - p.x).toFixed(1)} m from the centre, inside ${inside}`); }
// 3. a parked car is solid to walk into
{ const p = { x: 0, z: 0, heading: 0 }, car = { x: 0, z: 6, heading: 0, width: .95, length: 4.6 }, e = { solid: () => false, groundAt: () => 0, cars: [car] };
  walk(p, { fwd: 1, yaw: 0 }, 6, e); out(p.z < 6 - 2.3 - PERSON.radius + .05 && p.z > 2.5, 'walks up to a car and stops at its side', `stopped ${(6 - 2.3 - p.z).toFixed(2)} m from the bumper`); }
// 4. a jump goes up and lands
{ const p = { x: 0, z: 0, heading: 0 }, e = { solid: () => false, groundAt: () => 0 }; let top = 0; for (let i = 0; i < 90; i++) { stepPerson(p, { jump: i < 3 }, 1 / 60, e); top = Math.max(top, p.y); }
  out(top > .7 && top < 1.1 && p.y === 0, 'jumps about 0.9 m and lands', `peak ${top.toFixed(2)} m`); }
// 5. on the hills: feet on the ground all the way up Via Abitare Way
{ const lo = [107, -576], hi = [375, -363], h = Math.atan2(hi[0] - lo[0], hi[1] - lo[1]), p = { x: lo[0], z: lo[1], heading: h }; let worst = 0;
  const e = { solid: () => false, groundAt: (x, z) => T.at(x, z) };
  for (let i = 0; i < 60 * 40; i++) { stepPerson(p, { fwd: 1, run: true, yaw: h }, 1 / 60, e); if (p.vy === 0) worst = Math.max(worst, Math.abs(p.y - T.at(p.x, p.z))); }
  out(worst < .01 && T.at(p.x, p.z) - T.at(...lo) > 5, 'runs up the ridge with its feet on the ground', `climbed ${(T.at(p.x, p.z) - T.at(...lo)).toFixed(1)} m · off the ground at most ${(worst * 100).toFixed(1)} cm`); }
// 6. a waypoint route follows the streets: connected, longer than the straight line, ends at the target
{ const a = [E.x, E.z], b = [design.track.gate.x, design.track.gate.z], r = routeOn(graph, a, b), L = routeLength(r), crow = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let offRoad = 0; for (let i = 2; i < r.length - 1; i++) { const c = R.at(r[i][0], r[i][1]); if (c !== S.ROAD && c !== S.PAVE && c !== S.KERB && c !== S.DIRT) offRoad++; }
  out(r && L >= crow && L < crow * 4 && offRoad / r.length < .05, 'waypoint route from the garage to the dirt loop', `${r.length} points · ${L.toFixed(0)} m by road vs ${crow.toFixed(0)} m straight · ${offRoad} off-street`); }
// 7. the police: a stolen car brings a unit after the dispatch delay; it reaches a stopped target and busts it
const spawnAt = (near, minD, maxD) => { for (let k = 0; k < 200; k++) { const e = graph.edges[(k * 37) % graph.edges.length], m = e.pts[Math.floor(e.pts.length / 2)], d = Math.hypot(m[0] - near.x, m[1] - near.z);
  if (d >= minD && d <= maxD) return { x: m[0], z: m[1], heading: Math.atan2(near.x - m[0], near.z - m[1]) }; } return null; };
{ const P = makePolice(), tgt = { x: E.x, z: E.z, speed: 0, onFoot: true }; P.crime('steal');
  let t = 0, closest = 1e9, first = null; for (; t < 120 && !P.busted; t += 1 / 30) { P.update(1 / 30, tgt, { solid, spawnAt }, () => ({ width: .95, length: 4.8 })); if (P.units.length && first === null) first = t; for (const u of P.units) closest = Math.min(closest, Math.hypot(u.x - tgt.x, u.z - tgt.z)); }
  out(P.busted && P.wanted === 0 && first >= POLICE.dispatch[1] - .1, 'one star: dispatch delay, a unit comes, reaches you on foot, busted', `first unit after ${first?.toFixed(1)} s · busted after ${t.toFixed(1)} s · closest ${closest.toFixed(1)} m`); }
// 8. you cannot outrun them: three stars, a 50 m/s straight-line run in the open; they keep up and the heat builds
{ const P = makePolice(), tgt = { x: 0, z: 0, speed: 50, heading: 0 }; P.crime('steal'); P.crime('wreck'); P.crime('ramPolice');
  const open = { solid: () => false, spawnAt: (n, a, b) => ({ x: n.x + (a + b) / 2 * .6, z: n.z + (a + b) / 2 * .8, heading: Math.PI }) };
  let t = 0, lost = 0, gap = []; const ev = [];
  for (; t < 120; t += 1 / 30) { tgt.z += 50 / 30; P.update(1 / 30, tgt, open, () => ({ width: .95, length: 4.8 })); for (const e of P.events.splice(0)) { ev.push(e); if (e.kind === 'lost-star' || e.kind === 'escaped') lost++; }
    if (t > 30) gap.push(Math.min(...P.units.filter(u => !u.leaving).map(u => Math.hypot(u.x - tgt.x, u.z - tgt.z)))); }
  const worst = Math.max(...gap);
  out(!lost && P.wanted >= 4 && worst < POLICE.sight[5], 'three stars at 180 km/h in the open: never lose them, the stars climb', `${P.wanted} stars after ${t.toFixed(0)} s · nearest unit at most ${worst.toFixed(0)} m behind · ${lost} stars lost`); }
// 9. losing them: out of their sight (behind buildings), the stars drop one by one and the units leave
{ const P = makePolice(), tgt = { x: E.x, z: E.z, speed: 0, onFoot: true }; P.crime('steal'); P.crime('wreck');
  let t = 0; const events = [];
  for (; t < 400 && P.wanted > 0; t += 1 / 30) { if (P.spotted && tgt.x === E.x) { tgt.x += 3000; tgt.z += 3000; }
    P.update(1 / 30, tgt, { solid: (x, z) => solid(x, z) || Math.hypot(x - tgt.x, z - tgt.z) < 300 && Math.hypot(x - tgt.x, z - tgt.z) > 290, spawnAt: (n, a, b) => tgt.x === E.x ? spawnAt(n, a, b) : null }, () => ({ width: .95, length: 4.8 })); events.push(...P.events.splice(0)); }
  out(P.wanted === 0 && events.some(e => e.kind === 'escaped') && t > POLICE.loseTime[1] + POLICE.loseTime[2], 'two stars, out of sight: stars drop, escaped', `clear after ${t.toFixed(0)} s · ${events.filter(e => e.kind !== 'unit').map(e => e.kind).join(', ')}`); }
// 10. v110.48 walking physics: down a 12% slope and off a 0.15 m kerb the feet stay on the ground (full control, no
// jump pose); uphill is slower than on the flat; you do not walk through a person
{ const flat = { solid: () => false, cars: [] };
  const down = { ...flat, groundAt: (x, z) => -z * .12 + (z > 6 ? -.15 : 0) }; const p = { x: 0, z: 0, heading: 0 }; let airFrames = 0;
  for (let t = 0; t < 5; t += 1 / 60) { stepPerson(p, { fwd: 1, run: false, yaw: 0 }, 1 / 60, down); if (!p.grounded) airFrames++; }
  const up = { ...flat, groundAt: (x, z) => z * .12 }, q = { x: 0, z: 0, heading: 0 }, f = { x: 0, z: 0, heading: 0 };
  for (let t = 0; t < 3; t += 1 / 60) { stepPerson(q, { fwd: 1, run: true, yaw: 0 }, 1 / 60, up); stepPerson(f, { fwd: 1, run: true, yaw: 0 }, 1 / 60, { ...flat, groundAt: () => 0 }); }
  const r = { x: 0, z: 0, heading: 0 }; let closest = 9; for (let t = 0; t < 3; t += 1 / 60) { stepPerson(r, { fwd: 1, run: true, yaw: 0 }, 1 / 60, { ...flat, groundAt: () => 0, people: [{ x: 0, z: 3 }] }); closest = Math.min(closest, Math.hypot(r.x, r.z - 3)); }
  out(airFrames === 0 && q.z < f.z * .92 && closest > .55, 'walking: grounded downhill and off kerbs, slower uphill, bump into people', `${airFrames} airborne frames walking down · uphill ${q.z.toFixed(1)} m vs flat ${f.z.toFixed(1)} m in 3 s · nearest to the person ${closest.toFixed(2)} m`); }
{ // the walk-in rooms and the garage (grove-interiors.mjs): the solid areas are where they were, every room can be
  // walked from its door to the back, and nothing in the garage stands where cars drive
  globalThis.window ??= globalThis; globalThis.document ??= { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
  const { Geometry } = await import('../../dist/playcanvas-world.mjs'), I = await import('../../dist/grove-interiors.mjs');
  const IW = 9, ID = 7, IH = 3.4, T = { floor: '#cccccc', wall: '#dddddd', wall2: '#cccccc', ceil: '#eeeeee' }, sides = [-1, 1];
  const was = {
    'CocoWalk': [[...sides.flatMap(q => [-2, -1, 0, 1, 2].map(k => [q * 8.5, k * 2.4, .4, 1])), [-3, 0, 1, .3], [3, 0, 1, .3], [0, 2.5, 1, .3], [0, -5.7, 1.6, .45]], []],
    "Monty's Raw Bar": [[[0, -5.8, 6, .45], ...sides.flatMap(q => [-1, 2.5].map(z => [q * 8.1, z, .7, 1.1]))], [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(i => [i * 1.05, -4.9, .22])],
    'Bayline Bank': [[[0, -5, 4.6, .45], ...[-3, 0, 3].map(x => [x, -6.3, .425, .3]), [-8, 3, .35, 1.4]], []],
    'Miami City Hall': [[[0, -5, 2.25, .55], [-8.4, 0, .275, 1.5], [8.4, 0, .275, 1.5]], [[-5, -3, .5], [5, -3, .5], [-5, 3, .5], [5, 3, .5], [-1.6, -6.4, .2], [1.6, -6.4, .2]]]
  };
  const bad = [], notes = [];
  for (const [name, [oldRects, oldCircles]] of Object.entries(was)) {
    const g = new Geometry(), glow = new Geometry(), glass = new Geometry(), rects = [], circles = [];
    I.furnish(name, { g, glow, glass, T, IW, ID, IH, at: (x, z) => [x, z], solid: (x, z, w, d) => rects.push([x, z, w / 2, d / 2]), round: (x, z, r) => circles.push([x, z, r]) });
    const kept = (list, now) => list.every(a => now.some(q => a.every((v, i) => Math.abs(v - q[i]) < 1e-6)));
    if (!kept(oldRects, rects) || !kept(oldCircles, circles)) bad.push(name + ': a solid area moved');
    const tall = (x, z) => Math.abs(x) > IW - .5 || Math.abs(z) > ID - .5 || rects.some(([a, c, w, d]) => Math.abs(x - a) < w + .35 && Math.abs(z - c) < d + .35) || circles.some(([a, c, r]) => Math.hypot(x - a, z - c) < r + .3);
    const seen = new Set(['0,54']), todo = [[0, 54]]; let back = 99;                  // from where you come in, in 10 cm steps
    if (tall(0, 5.4)) bad.push(name + ': the way in is blocked');
    while (todo.length) { const [i, k] = todo.pop(); if (Math.abs(i) < 40) back = Math.min(back, k / 10); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const key = (i + a) + ',' + (k + c); if (!seen.has(key) && !tall((i + a) / 10, (k + c) / 10)) { seen.add(key); todo.push([i + a, k + c]); } } }
    if (back > -3.5) bad.push(name + ': cannot reach the counter (' + back + ')');
    for (const q of [g, glow, glass]) { if (q.positions.some((v, i) => !Number.isFinite(v) || Math.abs(v) > [IW, IH, ID][i % 3] + .05)) bad.push(name + ': geometry outside the room'); if (q.positions.length / 3 > 65000) bad.push(name + ': too many vertices for one mesh'); }
    notes.push(Math.round((g.indices.length + glow.indices.length + glass.indices.length) / 3000) + 'k');
  }
  out(bad.length === 0, 'rooms: solid areas kept, counters in reach', bad.length ? bad.slice(0, 3).join('; ') : notes.join(' / ') + ' triangles');
  const g = new Geometry(), glow = new Geometry(), paint = new Geometry(), R = 16, H = 3.6; let wrong = 0;
  I.furnishGarage({ g, glow, paint, GX: 0, GZ: 0, R, H });
  for (const q of [g, glow]) for (let i = 0; i < q.positions.length; i += 3) { const [x, y, z] = q.positions.slice(i, i + 3);
    const clear = z < -R + I.GARAGE_BENCH.depth && Math.abs(x) < I.GARAGE_BENCH.half || Math.abs(x) > R - .75 || [-8, 8].some(a => [-8, 0, 8].some(c => Math.hypot(x - a, z - c) < .56));
    if (![x, y, z].every(Number.isFinite) || Math.abs(x) > R + .02 || Math.abs(z) > R + .02 || y > H + .01 || y > .03 && y < 2.4 && !clear) wrong++; }
  out(wrong === 0, 'garage: nothing stands where cars drive', wrong ? wrong + ' points' : Math.round(g.indices.length / 3000) + 'k triangles');
}
{ // v110.68: every building and landmark: sound geometry, nothing new in the way at street level, roof items on the roof
  const { Geometry } = await import('../../dist/playcanvas-world.mjs'), B = await import('../../dist/grove-buildings.mjs'), D = await import('../../dist/grove-building-details.mjs'), { LANDMARKS, LANDMARK_SKIP } = await import('../../dist/grove-landmarks.mjs');
  const tri = ids => ids.slice(2).map((q, i) => [ids[0], ids[i + 1], q]), hash = v => { let h = 7; for (const c of String(v)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const open = b => b.p[0][0] === b.p.at(-1)[0] && b.p[0][1] === b.p.at(-1)[1] ? b.p.slice(0, -1) : b.p, rings = new Map(data.buildings.map(b => [b.id, open(b)])), R2 = buildRaster(data, buildDesign(data));
  const kit = () => { const t = { wall: new Geometry(), trim: new Geometry(), rail: new Geometry(), tri }; t.wall.uvs = []; return t; }, sound = t => [t.wall, t.trim, t.rail].every(g => g.positions.every(Number.isFinite) && g.indices.every(i => i < g.positions.length / 3));
  const gap = (r, x, z) => Math.min(...r.map((p, i) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dz = q[1] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - p[0] - dx * k, z - p[1] - dz * k); }));
  let count = 0, marks = 0, broken = [], street = 0, off = 0, items = 0, inBlock = 0, gapped = 0;
  for (const b of data.buildings) {
    const ring = rings.get(b.id); if (ring.length < 3 || b.skip || LANDMARK_SKIP.has(b.id)) continue; const seed = hash(b.id || b.n), t = kit();
    try {
      if (LANDMARKS[b.id]) { LANDMARKS[b.id](t, ring, { raster: R2, S, faces: () => true, seed, ringOf: id => rings.get(id), centre: b.centre }, b); marks++; if (!sound(t)) broken.push(b.id); continue; }
      const xs = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), area = Math.abs(xs / 2);
      const kind = b.h > 12.5 ? (seed % 2 ? 'condo' : 'office') : (b.r || area < 330) && !b.u ? 'villa' : b.u || seed % 2 ? 'shop' : 'deco';
      B.addBuilding(t, ring, { h: b.h, kind, seed, faces: () => true }); count++;
      if (kind === 'villa') { const top = t.wall.positions.reduce((m, v, i) => i % 3 === 1 ? Math.max(m, v) : m, 0); if (Math.abs(top - Math.max(3, Math.min(b.h, 7))) > .02) gapped++; } if (!sound(t)) broken.push(b.id);
      for (let i = 0; i < t.trim.positions.length; i += 3) { const [x, y, z] = t.trim.positions.slice(i, i + 3); if (y > .3 && y < 2 && !D.inside(ring, x, z) && gap(ring, x, z) > .36) street++; }
      if (kind !== 'villa') { const g = new Geometry(); items += D.rooftop({ trim: g }, ring, 9, { kind, seed, floors: Math.round(b.h / 3.4) }); for (let i = 0; i < g.positions.length; i += 3) if (!D.inside(ring, g.positions[i], g.positions[i + 2])) off++; }
    } catch (e) { broken.push(b.id + ' ' + e.message); }
  }
  const roof = [[0, 0], [60, 0], [60, 40], [0, 40]], block = [[20, 10], [40, 10], [40, 30], [20, 30]];
  for (const garden of [false, true]) for (let seed = 1; seed < 30; seed++) { const g = new Geometry(); D.rooftop({ trim: g }, roof, 0, { kind: 'office', seed, avoid: [block], garden }); for (let i = 0; i < g.positions.length; i += 3) if (D.inside(block, g.positions[i], g.positions[i + 2])) inBlock++; }
  out(!broken.length && count > 800 && count + marks === data.buildings.filter(b => !b.skip && !LANDMARK_SKIP.has(b.id)).length && marks === Object.keys(LANDMARKS).length, 'buildings: all build with sound geometry', broken.length ? broken.slice(0, 4).join(', ') : `${count} buildings, ${marks} landmarks`);
  out(gapped === 0, 'houses: walls reach the roof', gapped ? gapped + ' with a gap' : 'no gaps');
  out(street === 0, 'buildings: street level stays clear', street ? street + ' points in the way' : 'nothing more than .36 m out from a wall');
  out(off === 0 && inBlock === 0 && items > 1000, 'buildings: roof items stay on their roof', `${items} items, ${off} points outside, ${inBlock} inside a block on the roof`);
}
{ // v110.69: street and dock details: flat where people and cars go, dock parts at the edges, far trees like the near ones
  const { Geometry, palm, shadeTree, shadeTreeFar, stampTree } = await import('../../dist/playcanvas-world.mjs'), T = await import('../../dist/grove-street-details.mjs'), { buildRelief, RELIEF } = await import('../../dist/grove-relief.mjs');
  const design = buildDesign(data), R3 = buildRaster(data, design), relief = buildRelief(data, design, R3), seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dz * k); };
  let wrong = [], counted = 0, drawn = 0; const each = (g, fn) => { for (let i = 0; i < g.positions.length; i += 3) { const q = g.positions.slice(i, i + 3); if (!q.every(Number.isFinite) || !fn(...q)) wrong.push(q.map(v => +v.toFixed(2)).join(' ')); } drawn += g.indices.length / 3; };
  for (const run of relief.runs) { const g = new Geometry(); counted += T.walkDetails(g, run, { top: .164, walk: RELIEF.walk, gutter: .06 }); each(g, (x, y) => y < .175); }
  for (const [k, r] of data.roads.entries()) { if (!/^(trunk|primary|secondary|tertiary)/.test(r.c) || r.w < 6) continue; const g = new Geometry(); counted += T.roadDetails(() => g, r.p, r.w, .03, k); each(g, (x, y, z) => y < .04 && Math.min(...r.p.slice(1).map((b, i) => seg([x, z], r.p[i], b))) < r.w / 2 + .1); }
  const strips = [...data.docks.filter(d => !d.closed).map(d => d.p), ...R3.gangways], rings3 = data.docks.filter(d => d.closed).map(d => d.p.slice(0, -1)), covered = T.dockCover(rings3, strips, 2.6);
  let onDeck = 0; const clear = (g, self, y0) => { for (let i = 0; i < g.positions.length; i += 3) { const [x, y, z] = g.positions.slice(i, i + 3); if (y > y0 + .02 && covered(x, z, self)) onDeck++; } };
  for (const pts of strips) { const g = new Geometry(); counted += T.dockStrip(() => g, pts, 2.6, .06, covered); clear(g, pts, .06); each(g, (x, y, z) => y < .172 && (y < .0701 || Math.min(...pts.slice(1).map((b, i) => seg([x, z], pts[i], b))) > 1.2)); }
  for (const ring of rings3) { const g = new Geometry(); counted += T.dockPlate(() => g, ring, .06, covered); clear(g, ring, .06); each(g, (x, y) => y < .172); }
  out(!wrong.length && counted === drawn, 'streets and docks: details are flat and counted', wrong.length ? `${wrong.length} points, such as ${wrong[0]}` : `${Math.round(drawn / 1000)}k triangles, none higher than 12 cm above its surface`);
  out(onDeck === 0, 'docks: no pile stands on another deck', onDeck ? onDeck + ' points' : 'all outside the decks');
  const box = g => [0, 1, 2].flatMap(k => { const v = g.positions.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)]; }); let apart = 0;
  for (const seed of [11, 18, 25]) { const near = new Geometry(), far = new Geometry(); shadeTree(near, 0, 0, seed); shadeTreeFar(far, seed); const a = box(near), b = box(far); a.forEach((v, i) => { apart = Math.max(apart, Math.abs(v - b[i])); }); if (far.indices.length * 6 > near.indices.length) apart = 99; }
  { // v110.70: a copied tree is the same as one built in place (positions to a millionth of a metre)
    let off = 0, differ = 0; for (const seed of [-5, 0, 3, 11, 40]) for (const kind of ['palm', 'tree']) { const n = kind === 'palm' ? 12 : 8, k = ((seed % n) + n) % n, a = new Geometry(), b = new Geometry(); a.box(0, 0, 0, 1, 1, 1, '#ffffff'); b.box(0, 0, 0, 1, 1, 1, '#ffffff');
      stampTree(a, kind, 31.5, -8.25, seed); if (kind === 'palm') palm(b, 31.5, -8.25, 8, 37 + k * 211); else shadeTree(b, 31.5, -8.25, 11 + k * 7);
      if (a.positions.length !== b.positions.length || a.indices.join() !== b.indices.join()) differ++; else a.positions.forEach((v, i) => { off = Math.max(off, Math.abs(v - b.positions[i])); }); if (a.normals.some((v, i) => Math.abs(v - b.normals[i]) > 1e-6) || a.colors.join() !== b.colors.join()) differ++; }
    out(off < 1e-6 && !differ, 'Bayshore trees: copies match trees built in place', differ ? differ + ' differ' : 'positions, normals, colours and faces'); }
  out(apart < .6, 'shade trees: the far tree matches the near one', `outlines at most ${apart.toFixed(2)} m apart, under a sixth of the triangles`);
}
{ // v110.73: light contact never raises the wanted level, being hit is not an offence, and an incident counts once
  const { CONTACT, REASON, policeStatus, trafficContact } = await import('../../dist/grove-police.mjs'), { advanceVehicle, initialVehicle } = await import('../../dist/playcanvas-physics.mjs');
  const civic = { wheelbase: 2.73, width: .95, length: 4.59, perf: null, mass: 1500, world: { surfaceAt: () => ({ grip: 1, drag: 0 }) } };
  // the real physics: every contact from one run at `speed` into a car that is stopped or coming the other way
  const hits = (speed, { side = false, offset = 0, police = false, theirs = 0 } = {}) => {
    const st = { ...initialVehicle({ x: 0, z: 0, heading: 0 }), contactGrace: 0, speed }, gap = theirs ? 4.5 : side ? 3.6 : 5;   // the page moves traffic, so a car that drives into you starts in contact
    const car = { external: true, index: 0, x: offset, z: gap, heading: theirs ? Math.PI : side ? Math.PI / 2 : 0, speed: theirs, vx: 0, vz: -theirs, w: 0, width: .95, length: 4.6, mass: 1500, police }, list = [];
    for (let t = 0; t < 1.6; t += 1 / 60) { advanceVehicle(st, { steer: 0, gas: 0, reverse: 0, handbrake: false }, civic, [car], 1 / 60); list.push(...(st.trafficHits || [])); st.trafficHits = []; }
    return list;
  };
  // the page's own steps for one car: its health, then any offence
  const crash = (P, car, list) => { for (const h of list) { const c = trafficContact(h, car); car.health = (car.health ?? 1) - c.damage; if (c.crime) P.crime(c.crime, car); if (car.health <= 0 && !car.wrecked) { car.wrecked = true; if (car.majorHit) P.crime('wreck', car); } } };
  { const P = makePolice(), car = {}; let n = 0; for (let k = 0; k < 60; k++) for (const q of [{ offset: 0 }, { side: true }, { offset: 1.7 }]) { const list = hits(k % 2 ? 3 : 4, q); n += list.length; crash(P, car, list); }
    out(n > 60 && P.wanted === 0 && car.health === 1 && !car.wrecked, 'light bumps and scrapes: no stars, however many', `${n} contacts at 11 and 14 km/h, health ${car.health}`); }
  { const P = makePolice(), car = { police: true }; for (let k = 0; k < 20; k++) crash(P, car, hits(4, { police: true }));
    out(P.wanted === 0, 'light bumps into a police car: no stars', '20 at 14 km/h'); }
  { const P = makePolice(), car = {}; for (let k = 0; k < 40 && !car.wrecked; k++) crash(P, car, [{ j: CONTACT.major - 1, push: 8, pull: 0 }]);
    out(car.wrecked && P.wanted === 0, 'many medium crashes can wreck a car without a star', `wrecked, ${P.wanted} stars`); }
  { const P = makePolice(), car = {}; let runs = 0; while (!car.wrecked && runs < 12) { crash(P, car, hits(20)); runs++; }
    out(car.majorHit && P.wanted === 1 && P.why === REASON.wreck, 'wrecking a car in serious crashes: one star, with its reason', `after ${runs} at 72 km/h: ${P.why}`); }
  { const P = makePolice(), car = { police: true }, still = hits(0, { police: true, theirs: 15 }); crash(P, car, still);
    out(still.length > 0 && still.some(h => h.j >= CONTACT.ram) && P.wanted === 0 && !car.majorHit, 'a police car drives into you while you are stopped: no star', `${Math.round(Math.max(...still.map(h => h.j)))} N s`); }
  { const P = makePolice(), car = { police: true }; crash(P, car, hits(15, { police: true })); const once = P.wanted; for (let k = 0; k < 30; k++) { P.clock += .3; P.crime('ramPolice', car); } const same = P.wanted;
    P.clock += 13; P.crime('ramPolice', car); out(once === 1 && same === 1 && P.wanted === 2 && P.why === REASON.ramPolice, 'ramming police counts once for each incident', `one crash ${once}, the same one for 9 s ${same}, a later one ${P.wanted}`); }
  { const P = makePolice(), a = {}, b = {}; P.crime('steal', a); P.clock += 20; P.crime('steal', a); const one = P.wanted; P.crime('steal', b); const two = P.wanted; P.crime('bank'); P.crime('pedestrian', a);
    out(one === 1 && two === 2 && P.wanted === 5 && Object.keys(REASON).length === 8, 'one theft counts once, another car counts again', `${one}, ${two}, then ${P.wanted}`); P.clear(); out(P.why === '' && policeStatus(P) === '', 'clearing the stars clears the reason and status', 'both empty');
    P.crime('steal', a); const fresh = P.wanted; P.forget?.(a); P.crime('steal', a); const reused = P.wanted;   // found by playing: the list outlived the stars, and traffic cars are reused
    out(fresh === 1 && reused === 2, 'after the stars clear, or a traffic car is reused, a theft counts again', `${fresh}, then ${reused}`); }
  { const P = makePolice(); P.crime('steal', {}); const way = policeStatus(P); P.seen = true; const see = policeStatus(P); P.seen = false; P.spotted = true; P.lostT = POLICE.loseTime[1] - 3; const cool = policeStatus(P);
    out(/on the way/.test(way) && /can see you/.test(see) && / 3 s/.test(cool), 'the wanted display says what the police are doing', [way, see, cool].join(' | ')); }
}
{ // v110.73: taking a running car from its driver (grove-takeover.mjs)
  const { TAKEOVER, driverDoes, makeTakeover, pressTakeover, seatClear, stepTakeover } = await import('../../dist/grove-takeover.mjs');
  const run = (T, secs, where) => { const got = []; for (let t = 0; t < secs; t += 1 / 60) { const e = stepTakeover(T, 1 / 60, typeof where === 'function' ? where(T) : where); if (e) got.push(e); } return got; }, here = { near: true, atDoor: true }, gone = { near: false, atDoor: false };
  { const T = makeTakeover(); pressTakeover(T, here); let at = 0, e = null; while (!e && at < 5) { e = stepTakeover(T, 1 / 60, here); at += 1 / 60; }
    out(e === 'enter' && Math.abs(at - TAKEOVER.clear) < .05 && at < TAKEOVER.up && T.entered, 'press early: you drive off when the seat clears, before the driver is up', `${at.toFixed(2)} s, driver up at ${TAKEOVER.up} s`);
    const after = run(T, 30, gone); out(driverDoes(T) === 'flee' && after[0] === 'done' && !after.includes('left') && !pressTakeover(T, here), 'once you have the car the driver runs, and nothing fails', after[0]); }
  { const T = makeTakeover(), quiet = run(T, 6, here); out(!quiet.length && seatClear(T) && driverDoes(T) === 'watch' && pressTakeover(T, here) && run(T, .1, here)[0] === 'enter', 'press late: the car waits for you', 'in on the next frame'); }
  { const T = makeTakeover(); out(!pressTakeover(T, { atDoor: false }) && !run(T, 2, { near: true, atDoor: false }).length, 'pressing away from the door does nothing', 'ignored'); }
  { const T = makeTakeover(); pressTakeover(T, here); const got = run(T, 1, gone); out(got.join() === 'left' && !T.want && !T.entered, 'press, then walk away: you are not pulled back in', got.join());
    run(T, 2, gone); out(driverDoes(T) === 'return', 'the driver goes back to the car', driverDoes(T));
    pressTakeover(T, here); const again = run(T, .2, here); out(again.join() === 'again,enter', 'come back before the driver is in: try again and drive off', again.join()); }
  { const T = makeTakeover(), got = run(T, 4, () => ({ ...gone, driverBack: T.t > 3 })); out(got[0] === 'left' && got[1] === 'driverIn' && got.indexOf('enter') < 0, 'leave for good: the driver gets the car back', got.slice(0, 2).join());
    const U = makeTakeover(), stuck = run(U, TAKEOVER.giveUp + 3, gone); out(stuck.includes('driverIn'), 'a driver who cannot reach the car does not hold it for ever', stuck.slice(0, 2).join()); }
}
{ // v110.75: signals, jets, the tower and signs: what a car or person could touch is inside what is solid
  const { Geometry } = await import('../../dist/playcanvas-world.mjs'), F = await import('../../dist/grove-fixtures.mjs'), { makePropColliders } = await import('../../dist/grove-colliders.mjs');
  const design = buildDesign(data), R4 = buildRaster(data, design), points = (...gs) => gs.flatMap(g => Array.from({ length: g.positions.length / 3 }, (_, i) => g.positions.slice(i * 3, i * 3 + 3)));
  let low = 0, count = 0, tris = 0, shown = 0; const sound = g => g.positions.concat(g.normals).every(Number.isFinite);
  for (const H of [0, 1.1, -2.4]) { const g = new Geometry(); tris += F.signalStand(g, [0, 0], [-Math.cos(H) * 4, Math.sin(H) * 4], H); shown += g.indices.length / 3; if (!sound(g)) low++;
    for (const [x, y, z] of points(g)) { count++; if (y > .25 && y < 2.4 && Math.hypot(x, z) > F.SIGNAL.pole + .001) low++; if (y < 4.5 && y > 3 && Math.hypot(x, z) > .5) low++; } }
  out(!low && tris === shown, 'signals: only the solid pole below 2.4 m, the head above 4.5 m', `${count} points, ${tris / 3} triangles each`);
  let out1 = 0, touch = 0, far = 0, size = 0;
  for (const j of design.jets) { const gloss = new Geometry(), lit = new Geometry(), f = [Math.sin(j.h), Math.cos(j.h)], sd = [Math.cos(j.h), -Math.sin(j.h)];
    size = F.airliner({ gloss, lit }, (a, b, y) => [j.x + (f[0] * a + sd[0] * b) * j.k, y * j.k, j.z + (f[1] * a + sd[1] * b) * j.k]); if (!sound(gloss) || !sound(lit) || size !== (gloss.indices.length + lit.indices.length) / 3) far++;
    for (const [x, y, z] of points(gloss, lit)) { const dx = x - j.x, dz = z - j.z, a = (dx * f[0] + dz * f[1]) / j.k, b = (dx * sd[0] + dz * sd[1]) / j.k; if (a > F.JET.nose + .01 || a < F.JET.tail - .01 || Math.abs(b) > F.JET.half + .01 || y / j.k > F.JET.top) out1++;
      // up to 1.5 m a car could meet it: every such point is on a solid cell, or within one cell (1 m) of one
      if (y < 1.5) { touch++; let near = false; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (R4.solidAt(x + u, z + v)) near = true; if (!near) far++; } } }
  out(design.jets.length > 0 && !out1 && !far && touch > 50, 'jets: inside their old size, low parts where the map is solid', `${design.jets.length} jets, ${size} triangles each, ${touch} low points, ${out1} too big, ${far} wrong`);
  { const lit = new Geometry(), gloss = new Geometry(), n = F.controlTower({ lit, gloss }, 10, 20), props = makePropColliders(); props.add(10, 20, F.TOWER.radius, F.TOWER.height, 'control tower');
    const wide = points(lit, gloss).filter(([x, y, z]) => y < 2.5 && Math.hypot(x - 10, z - 20) > F.TOWER.radius + .01).length;
    out(!wide && sound(lit) && sound(gloss) && n === (lit.indices.length + gloss.indices.length) / 3 && !!props.hit(11.5, 20, 0) && !props.hit(13, 20, 0), 'control tower: its shaft is solid and no wider than that', `${n} triangles`); }
  { let thick = 0; for (const [y, w, h] of [[2.2, 10, 2.2], [3, 5, 1.6], [8.9, 8, 2.5], [1.6, 2, 1]]) { const g = new Geometry(); F.signFrame(g, (u, v) => [u, v], y, w, h); if (!sound(g)) thick++; for (const [x, py, z] of points(g)) if (py < 2.4 && (Math.abs(z) > .0601 || Math.abs(x) > w / 2 + .0601)) thick++; }
    out(!thick, 'signs: frames no thicker than the solid panel below 2.4 m', thick ? thick + ' points' : 'four sizes'); }
  { const g = new Geometry(), lit = new Geometry(); F.garageTrim(g, lit, (u, y, v) => [u, y, v], { W: 6, H: 3.6, D: .7, out: [0, 0, 1] });
    const bad = points(g, lit).filter(([x, y, z]) => y < 3.6 && Math.abs(x) < 3 || y < 2.4 && z > .72).length; out(!bad && sound(g) && sound(lit), 'garage entrance: its trim leaves the opening clear', bad ? bad + ' points' : `${(g.indices.length + lit.indices.length) / 3} triangles`); }
}
{ // v110.76: roadside and waterfront pieces: sound, counted, inside what is solid, and light enough for the endless I-95
  const { Geometry } = await import('../../dist/playcanvas-world.mjs'), W = await import('../../dist/grove-roadside.mjs'), F = await import('../../dist/grove-fixtures.mjs');
  const pts = g => Array.from({ length: g.positions.length / 3 }, (_, i) => g.positions.slice(i * 3, i * 3 + 3)), made = draw => { const g = new Geometry(), n = draw(g); return { g, n, p: pts(g), ok: g.positions.concat(g.normals).every(Number.isFinite) && n === g.indices.length / 3 && n > 0 }; };
  const wide = (m, r) => m.p.some(([x, , z]) => Math.hypot(x, z) > r + 1e-6), glow = new Geometry();
  const pylon = made(g => W.pylon(g, 0, 0, 0, 1.6)), tyre = made(g => W.tyre(g, 0, 0, 0, .38, .29)), cone = made(g => W.cone(g, 0, 0));
  out(pylon.ok && !wide(pylon, W.PYLON) && Math.max(...pylon.p.map(q => q[1])) < 1.661, 'course pylon: no wider or taller than its solid part', `${pylon.n} triangles`);
  out(tyre.ok && !wide(tyre, .4) && cone.ok && !wide(cone, .3), 'tyres and cones keep to their size', `${tyre.n} and ${cone.n} triangles`);
  const palm = made(g => W.roadPalm(g, 0, 0, 8, 3)), lamp = made(g => { const before = glow.indices.length, n = W.roadLamp(g, glow, 0, 0, { y0: .85 }); return n - (glow.indices.length - before) / 3; }), block = made(g => W.farBlock(g, 0, 0, 30, 20, 25, '#e9e4d8', 41)), beam = made(g => W.truss(g, [-12, 7.5, 0], [12, 7.5, 0], .45));
  const low = palm.p.filter(([x, y, z]) => y < 2 && Math.hypot(x, z) > .3).length + lamp.p.filter(([x, y, z]) => y < 4 && Math.hypot(x, z) > .1201).length + beam.p.filter(([, y]) => y < 7.1).length;
  out([palm, lamp, block, beam].every(m => m.ok) && !low, 'I-95 palms, lamps, buildings and trusses: sound, clear below', `palm ${palm.n}, lamp ${lamp.n}, building ${block.n}, truss ${beam.n} triangles`);
  // the tile's own numbers: 1500 m, two palms every 34 m, a lamp every 60 m, two buildings every 70 to 120 m; drawn four times
  const tile = Math.ceil(1500 / 34) * 2 * palm.n + 25 * (lamp.n + 12) + 2 * Math.ceil(1500 / 70) * block.n; out(tile * 4 < 80000, 'I-95: the repeated tile stays light', `at most ${Math.round(tile / 100) / 10}k for one tile, ${Math.round(tile * 4 / 1000)}k for four`);
  const boat = made(g => W.dinghy(g, 0, 0, 0)), solid = boat.p.filter(([x, y, z]) => y < 1.5 && (Math.abs(x) > .8501 || Math.abs(z) > 2.6001)).length; out(boat.ok && !solid, 'dinghy: hull and trailer inside their solid box', solid ? solid + ' points outside' : `${boat.n} triangles`);
  const roof = made(g => W.thatch(g, 0, 0, 5.8, 3.8, 7.6)), top = made(g => W.lantern(g, 0, 8, 0)), under = roof.p.filter(([, y]) => y < 3).length; out(roof.ok && top.ok && !under && Math.min(...top.p.map(q => q[1])) >= 8, 'thatch hangs no lower than 3 m; the lantern stands on its roof', `${roof.n} and ${top.n} triangles`);
  const lift = made(g => W.liftDetails(g, 0, 0)), between = lift.p.filter(([x, y, z]) => y > .5 && y < 2.4 && Math.abs(z) < 1.2).length; out(lift.ok && !between, 'service lift: the space for a car stays clear', `${lift.n} triangles`);
  { const at = y => { const g = new Geometry(); return F.signFrame(g, (u, v) => [u, v], y + 2.4, 4, 1.2, { ground: y }); }; out(at(0) === at(14), 'sign frames are the same on a hill', `${at(14)} triangles`); }
}
{ // v110.79: cabin parts and thruster nozzles: sound, counted, and clear of the driver's view, screens and the ground
  const { Geometry } = await import('../../dist/playcanvas-world.mjs'), C = await import('../../dist/cabin-details.mjs');
  const P = { insert: '#1f4a66', insert2: '#2a5f80', seatBase: '#17191c', bolster: '#1f2225', shell: '#0e1012', stitch: '#348fe9', trim: '#bac3c7', accent: '#348fe9', dashTop: '#1c1f22' };
  const pts = (...gs) => gs.flatMap(g => Array.from({ length: g.positions.length / 3 }, (_, i) => g.positions.slice(i * 3, i * 3 + 3)));
  const sound = (n, ...gs) => n > 0 && n === gs.reduce((s, g) => s + g.indices.length / 3, 0) && gs.every(g => g.positions.concat(g.normals).every(Number.isFinite));
  for (const x of [.36, -.36]) { const a = new Geometry(), b = new Geometry(), n = C.seat(a, b, x, P);
    const bad = pts(a, b).filter(q => Math.abs(q[0] - x) > C.SEAT.half + 1e-6 || q[1] > C.SEAT.top || q[2] > C.SEAT.front).length;
    const eye = pts(a, b).filter(q => q[1] > .95 && q[2] > -.5).length;
    out(sound(n, a, b) && !bad && !eye, `cabin seat at ${x}: in its space, behind the eye`, `${n} triangles, ${bad} outside, ${eye} near the eye`); }
  { const a = new Geometry(), b = new Geometry(), n = C.dashDetails(a, b, P), q = pts(a, b);
    const high = q.filter(p => p[1] > .905).length, screen = q.filter(p => p[0] > -.23 && p[0] < .11 && p[1] > .7 && p[1] < .9 && p[2] < .4).length;
    out(sound(n, a, b) && !high && !screen, 'dash details: below the dash top and clear of the screen', `${n} triangles, ${high} high, ${screen} over the screen`); }
  { const g = new Geometry(), n = C.ventRect(g, .64, .7, .4, .12, .08, '#b9bec3'), big = pts(g).filter(p => Math.abs(p[0] - .64) > .0661 || p[1] < .6939 || p[1] > .7861).length; out(sound(n, g) && !big, 'air vent: only its frame goes past its opening', `${n} triangles`); }
  { const g = new Geometry(), n = C.nozzle(g, .12, .085), low = pts(g).filter(p => p[1] < -1e-6 || Math.hypot(p[0], p[2]) > .121).length; out(sound(n, g) && !low, 'thruster nozzle: nothing below its mouth', `${n} triangles, ${low} outside`); }
}
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
