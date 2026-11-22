/* Claude (activity slice): the activities' data and rules (node tools/grove/activities-test.mjs).
 *  - dist/grove-activities.json matches what grove-activities.mjs builds from the map (rebuild with build-activities.mjs)
 *  - the course and every escape route run on open road (no wall, building or barrier under them)
 *  - gates are in order, pylons stand off the carriageway, hot-spot slots sit on pavement / grass, not on the road
 *  - a clean autopilot lap finishes with a result and a medal; the rules: false start, trap, missed gate, contact
 *    (doubled in the Clean Line), voids (police, flight, bike, leaving the course), Master's own-car rule, best times
 *  - the Chop Shop objective tracker: every step of the loop, and each failure reason. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { buildActivities, courseFromJson, makePrecisionRun, inStartBox, checkEntry, loadBest, chopObjective, makeChopTracker, TIERS, nearestOnPath, pointAt } from '../../dist/grove-activities.mjs';
import { drive } from './autopilot.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(64) + ' ' + info); };
const root = new URL('../../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('dist/grove-world.json', root)));
const J = JSON.parse(fs.readFileSync(new URL('dist/grove-activities.json', root)));
const R = buildRaster(data, buildDesign(data)), surfaceAt = (x, z) => SURFACE[R.codeAt(x, z)];
const solidOn = pts => { let bad = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= L; d += .5) if (surfaceAt(a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L).solid) bad++; } return bad; };

// 1. data
const course = courseFromJson(J); course.medals = J.precision.medals;
{ const drivable = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az); for (let d = 0; d <= L; d += .4) if (surfaceAt(ax + (bx - ax) * d / L, az + (bz - az) * d / L).solid) return false; return true; };
  const A = buildActivities(data, { chopShop: J.chop.shop ? { ...J.chop.shop } : null, drivable, codeAt: R.codeAt, road: [S.ROAD, S.KERB], bad: [S.WATER, S.BUILDING, S.BARRIER, S.TREE, S.OUT] });
  const same = A.precision.gates.length === J.precision.gates.length && A.precision.gates.every((g, i) => Math.hypot(g.x - J.precision.gates[i].x, g.z - J.precision.gates[i].z) < .2)
    && A.chop.escapes.every((e, i) => e.length === J.chop.escapes[i].length);
  out(same, 'grove-activities.json is up to date with the builder', `${J.precision.gates.length} gates · ${J.chop.escapes.length} routes`); }
out(solidOn(course.path.pts) === 0, 'the course runs on open road (no solid under it)', `${Math.round(course.path.length)} m · ${J.precision.streets.join(' > ')}`);
{ const bad = J.chop.escapes.filter(e => !e.pts || solidOn(e.pts.slice(0, -1)) > 0);
  out(bad.length === 0, 'every escape route runs on open road', bad.map(e => e.id).join(', ') || `${J.chop.escapes.length} routes`); }
{ const ordered = course.gates.every((g, i) => !i || g.s > course.gates[i - 1].s), ids = course.gates.map(g => g.id).join(' > ');
  out(ordered && course.gates[0].id === 'start' && course.gates.at(-1).id === 'finish', 'gates in course order, start to finish', ids); }
{ let onRoad = 0, solid = 0;
  for (const g of course.gates) { const rx = -Math.cos(g.heading), rz = Math.sin(g.heading);
    for (const s of [-1, 1]) { const x = g.x + rx * (g.half + .2) * s, z = g.z + rz * (g.half + .2) * s, c = R.codeAt(x, z); if (c === S.ROAD) onRoad++; if (SURFACE[c].solid) solid++; } }
  out(solid === 0, 'no gate pylon inside a building or wall', `${course.gates.length * 2} pylons`);
  out(onRoad === 0, 'gate pylons stand just off the asphalt', `${onRoad} on road cells`); }
{ let bad = 0, n = 0; for (const h of J.chop.hotspots) for (const s of h.slots) { n++; const c = R.codeAt(s.x, s.z); if (c === S.ROAD || SURFACE[c].solid || c === S.WATER) bad++; }
  out(n >= 15 && bad === 0, 'hot-spot slots on pavement / grass (not the road, not solid)', `${n} slots, ${bad} bad`); }
{ const shop = J.chop.shop, ends = J.chop.escapes.every(e => Math.hypot(e.pts.at(-1)[0] - shop.x, e.pts.at(-1)[1] - shop.z) < 4);
  const per = Object.fromEntries(J.chop.hotspots.map(h => [h.id, J.chop.escapes.filter(e => e.from === h.id).length]));
  out(ends && Object.values(per).every(v => v >= 2), 'escape routes end at the shop; every hot spot has 2+ ways', JSON.stringify(per)); }
out(['rookie', 'pro', 'master'].every(t => J.precision.medals[t] && J.precision.medals[t].gold < J.precision.medals[t].silver && J.precision.expected[t].civic.reference),
  'medal times and expected times for every tier', JSON.stringify(J.precision.medals));

// 2. a clean autopilot lap, through the real rule code
const sampleOf = (st, extra = {}) => ({ x: st.x, z: st.z, speed: st.speed, heading: st.heading, contacts: st.contacts || 0, onRoad: [S.ROAD, S.KERB].includes(R.codeAt(st.x, st.z)), airborne: false, wanted: 0, bike: false, ownCar: true, place: 'roam', mode: 'driving', ...extra });
function lap(tier) {
  const run = makePrecisionRun(course, tier), st0 = { x: course.start.x, z: course.start.z, heading: course.start.heading };
  const hold = initialVehicle(st0); for (let k = 0; k < 4 * 60 && run.stage !== 'running'; k++) run.update(sampleOf(hold), 1 / 60);
  const i0 = nearestOnPath(course.path, st0.x, st0.z).i, pts = course.path.pts.slice(i0), S0 = course.path.S.slice(i0).map(s => s - course.path.S[i0]);
  const stopI = nearestOnPath({ pts }, course.stop.x, course.stop.z).i, trap = course.gates.find(g => g.id === 'trap');
  let result = null;
  drive(pts, S0, 'civic', surfaceAt, { start: st0, stopAt: S0[stopI], limits: [{ s0: trap.s - course.path.S[i0] - 3, s1: trap.s - course.path.S[i0] + 2, v: TIERS[tier].trap - .6 }],
    onStep: st => { for (const e of run.update(sampleOf(st), 1 / 60)) if (e.kind === 'result') result = e.result; } });
  for (let k = 0; k < 600 && !result; k++) for (const e of run.update(sampleOf({ x: course.stop.x, z: course.stop.z, speed: 0, heading: course.stop.heading }), 1 / 60)) if (e.kind === 'result') result = e.result;
  return { run, result };
}
for (const tier of ['rookie', 'master']) { const { run, result } = lap(tier);
  out(!!result && result.medal === 'gold' && result.clean, `autopilot lap (${tier}): finishes clean with gold`, result ? `${result.clean ? '' : JSON.stringify(result.faults) + ' off ' + result.offroad + ' '}score ${result.score} s (gold ≤ ${course.medals[tier].gold}) · sections ${result.sections.join(' / ')} · trap ${Math.round(result.trapSpeed * 3.6)} km/h` : run.stage + ' ' + (run.voidWhy || '')); }

// 3. the rules, on synthetic samples along the path
const at = s => { const p = pointAt(course.path, s); return { x: p.x, z: p.z, heading: p.heading }; };
const startRun = (tier = 'rookie', extra = {}) => { const run = makePrecisionRun(course, tier); const p = { x: course.start.x, z: course.start.z, heading: course.start.heading, speed: 0 }; for (let k = 0; k < 240 && run.stage !== 'running'; k++) run.update(sampleOf(p, extra), 1 / 60); return run; };
// drive a synthetic sample along the path from s0 to s1 at v m/s
const roll = (run, s0, s1, v, extra = {}, dt = 1 / 30) => { const ev = []; for (let s = s0; s <= s1 && run.stage === 'running'; s += v * dt) ev.push(...run.update(sampleOf({ ...at(s), speed: v }, typeof extra === 'function' ? extra(s) : extra), dt)); return ev; };
const G = id => course.gates.find(g => g.id === id), sStart = course.path.S[nearestOnPath(course.path, course.start.x, course.start.z).i];
{ const run = makePrecisionRun(course, 'rookie'), p = { x: course.start.x, z: course.start.z, heading: course.start.heading, speed: 0 }; let ev = [];
  for (let k = 0; k < 60; k++) ev.push(...run.update(sampleOf(p), 1 / 60)); ev.push(...run.update(sampleOf({ ...p, speed: 3 }), 1 / 60));
  out(ev.some(e => e.kind === 'armed') && ev.some(e => e.kind === 'falsestart') && run.stage === 'idle', 'moving during the countdown is a false start', ev.map(e => e.kind).join(' ')); }
out(!inStartBox(course, { ...course.start, heading: course.start.heading + Math.PI }) && inStartBox(course, course.start), 'the start box needs the car facing up the course');
out(checkEntry({ place: 'roam', mode: 'driving', bike: true }, TIERS.rookie) && checkEntry({ place: 'roam', mode: 'driving', wanted: 2 }, TIERS.rookie) && checkEntry({ place: 'roam', mode: 'driving', ownCar: false }, TIERS.master) && !checkEntry({ place: 'roam', mode: 'driving', ownCar: false }, TIERS.pro),
  'entry: no bikes, not while wanted, Master in your own car only');
{ const run = startRun('pro'); roll(run, sStart, G('trap').s + 3, 22);
  out(run.pen.trap > 0 && Math.abs(run.pen.trap - Math.round((22 * 3.6 - 55) * TIERS.pro.trapCost * 10) / 10) < .05, 'speed trap: over the limit costs per km/h', `${Math.round(22 * 3.6)} km/h through a 55 trap → +${run.pen.trap} s`); }
{ const run = startRun('pro'); roll(run, sStart, G('trap').s + 3, 13);
  out(run.pen.trap === 0 && run.trapSpeed > 12, 'speed trap: under the limit is clean', `${Math.round(run.trapSpeed * 3.6)} km/h`); }
{ const run = startRun('rookie'), c1 = G('c1'); let ev = roll(run, sStart, c1.s - 8, 15);
  // jump past c1 off to one side (round the pylons): a miss
  ev = ev.concat(roll(run, c1.s - 8, c1.s + 40, 15, s => { const p = at(s), off = Math.abs(s - c1.s) < 10 ? c1.half + 5 : 0; return { x: p.x - Math.cos(p.heading) * off, z: p.z + Math.sin(p.heading) * off }; }));
  out(ev.some(e => e.kind === 'wide' || e.kind === 'miss') && run.pen.miss + run.pen.wide > 0, 'round the outside of a gate: wide / missed penalty', `+${run.pen.miss + run.pen.wide} s`); }
{ const run = startRun('master'), c1 = G('c1'); roll(run, sStart, c1.s - 12, 15); roll(run, c1.s - 12, c1.s + 60, 15, s => { const p = at(s), off = Math.abs(s - c1.s) < 12 ? c1.half + 16 : 0; return { x: p.x - Math.cos(p.heading) * off, z: p.z + Math.sin(p.heading) * off }; });
  out(run.stage === 'void' && /Missed/.test(run.voidWhy), 'Master: a missed gate voids the run', run.voidWhy || run.stage); }
{ const run = startRun('rookie'); roll(run, sStart, sStart + 40, 15); let c = 0; roll(run, sStart + 40, sStart + 70, 15, () => ({ contacts: ++c > 5 ? 1 : 0 }));
  const early = run.pen.contact, r2 = startRun('rookie'); roll(r2, sStart, G('c4').s + 20, 15); let c2 = 0; roll(r2, G('c4').s + 20, G('c4').s + 50, 15, () => ({ contacts: ++c2 > 5 ? 1 : 0 }));
  out(early === TIERS.rookie.contact && r2.pen.contact === TIERS.rookie.contact * 2, 'a contact costs its tier price, double in the Clean Line', `${early} s / ${r2.pen.contact} s`); }
for (const [what, extra, re] of [['a wanted star', { wanted: 1 }, /Police/], ['flying', { airborne: true }, /Flying/], ['getting out', { mode: 'onfoot' }, /left the car/]]) {
  const run = startRun('rookie'); roll(run, sStart, sStart + 30, 15); roll(run, sStart + 30, sStart + 32, 15, extra);
  out(run.stage === 'void' && re.test(run.voidWhy), `void: ${what}`, run.voidWhy || run.stage); }
{ const run = startRun('rookie'); roll(run, sStart, sStart + 30, 15); roll(run, sStart + 30, sStart + 31, 15, s => ({ x: at(s).x + 40, z: at(s).z }));
  out(run.stage === 'void' && /course/.test(run.voidWhy), 'void: leaving the course', run.voidWhy || run.stage); }
{ const mem = {}, st = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, b = loadBest(st);
  const a1 = b.offer('pro', { score: 60, time: 58, penalties: 2 }), a2 = b.offer('pro', { score: 65 }), a3 = loadBest(st).offer('pro', { score: 55, time: 55, penalties: 0 });
  out(a1 && !a2 && a3 && loadBest(st).get('pro').score === 55 && !('slipstream-grove-career-v1' in mem), 'best per tier kept (own key; career untouched)'); }

// 4. the Chop Shop tracker
const base = { place: 'roam', mode: 'onfoot', inStolen: false, theft: null, wanted: 0, stolenParked: null, inBay: false, speed: 0, nearCounter: false, shopDist: 300, hotspotName: 'Lot 72', hotspotDist: 120, damage: 0, payout: 850, fullPayout: 850 };
const steps = [
  [base, 'find'], [{ ...base, theft: { stage: 'fight', hits: 1 } }, 'fight'], [{ ...base, theft: { stage: 'ready' } }, 'hotwire'], [{ ...base, theft: { stage: 'ignite', steps: 2 } }, 'ignite'],
  [{ ...base, mode: 'driving', inStolen: true, wanted: 2 }, 'escape'], [{ ...base, mode: 'driving', inStolen: true, route: 'Darwin Back Streets' }, 'deliver'],
  [{ ...base, mode: 'driving', inStolen: true, shopDist: 15 }, 'park'], [{ ...base, mode: 'driving', inStolen: true, inBay: true, speed: 3, shopDist: 2 }, 'stop'],
  [{ ...base, mode: 'driving', inStolen: true, inBay: true, shopDist: 2 }, 'exit'], [{ ...base, stolenParked: { dist: 4, inBay: false } }, 'rebay'], [{ ...base, stolenParked: { dist: 3, inBay: true } }, 'counter']];
const got = steps.map(([s]) => chopObjective(s)?.step);
out(got.every((g, i) => g === steps[i][1]), 'objective tracker: each step of the loop says what to do next', got.join(' > '));
for (const [why, mk] of [['Busted', { busted: true }], ['Delivery abandoned', { place: 'garage' }], ['Car wrecked', { destroyed: true }], ['Car lost', { inStolen: false }]]) {
  const T = makeChopTracker(), car = {}; T.update({ ...base, mode: 'driving', inStolen: true, carRef: car }, .1); T.update({ ...base, mode: 'driving', inStolen: true, carRef: car }, 5);
  const ev = T.update({ ...base, mode: 'driving', inStolen: true, carRef: car, ...mk }, .1), f = ev.find(e => e.kind === 'fail');
  out(f?.why === why && f.detail.length > 20, `delivery failure reported: ${why}`, f ? f.detail.slice(0, 70) + '…' : JSON.stringify(ev)); }
{ const T = makeChopTracker(), car = {}; T.update({ ...base, mode: 'driving', inStolen: true, carRef: car }, .1); T.update({ ...base, stolenParked: { dist: 3, inBay: true }, carRef: car }, 30);
  const ev = T.update({ ...base, sold: 850 }, .1); out(ev.some(e => e.kind === 'delivered' && e.payout === 850 && e.t > 29), 'a sale is reported with its time and payout'); }
{ const o = chopObjective({ ...base, mode: 'driving', inStolen: true, payout: 520, fullPayout: 850 });
  out(/\$520/.test(o.detail) && /\$850/.test(o.detail), 'damage shown as a lower payout while delivering', o.detail); }

console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
