/* Claude (Coconut Grove gameplay slice): builds the activity handoff data (node tools/grove/build-activities.mjs).
 *
 *  dist/grove-activities.json   start / finish / stop boxes, checkpoints and gates, sections, the course polyline, tiers,
 *                               medal times, vehicle restrictions, expected completion times; Chop Shop hot spots (with
 *                               their fixed parking slots), escape routes (polylines, streets, lengths, expected times)
 *
 * Expected times come from an autopilot driving the real physics (playcanvas-physics.mjs) over the real surfaces
 * (grove-raster.mjs): a speed profile from the path's curvature (lateral grip limit), the tier's trap limit, braking
 * at the car's deceleration, and pure-pursuit steering. No traffic, no police: they are clean-lap reference times. */
import fs from 'fs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { initialVehicle } from '../../dist/playcanvas-physics.mjs';

import { buildActivities, makePrecisionRun, TIERS, TIER_IDS, nearestOnPath } from '../../dist/grove-activities.mjs';
import { CARS, drive } from './autopilot.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };

const root = new URL('../../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('dist/grove-world.json', root)));
const design = buildDesign(data), R = buildRaster(data, design);
// the Chop Shop as the page places it (placeWorkshop with the world's props; verified in the browser, v110.56)
export const CHOP_SHOP_LIVE = { x: -245, z: -123, heading: 3 * Math.PI / 2, approach: [-255, -123], counter: { x: -249.15, z: -118.45 } };
const drivable = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az); for (let d = 0; d <= L; d += .4) { const x = ax + (bx - ax) * d / L, z = az + (bz - az) * d / L; if (SURFACE[R.codeAt(x, z)].solid) return false; } return true; };
const A = buildActivities(data, { chopShop: CHOP_SHOP_LIVE, drivable, codeAt: R.codeAt, road: [S.ROAD, S.KERB], bad: [S.WATER, S.BUILDING, S.BARRIER, S.TREE, S.OUT] });

const surfaceAt = (x, z) => SURFACE[R.codeAt(x, z)];

/* ---------------------------------------------------------------------------- precision: expected times per tier and car */
const P = A.precision, path = P.path;
const startS = P.gates.find(g => g.id === 'start').s, finishS = P.gates.find(g => g.id === 'finish').s, trap = P.gates.find(g => g.id === 'trap');
const expected = {};
const onRoad = (x, z) => { const c = R.codeAt(x, z); return c === S.ROAD || c === S.KERB; };
for (const tierId of TIER_IDS) {
  expected[tierId] = {};
  for (const carId of (process.env.TRACE ? ['civic'] : Object.keys(CARS))) {
    const tier = TIERS[tierId], run = makePrecisionRun(P, tierId);
    // start in the box, at rest; the autopilot holds still through the countdown, then drives the path to the stop box
    const st0 = { x: P.start.x, z: P.start.z, heading: P.start.heading };
    const sample = st => ({ x: st.x, z: st.z, speed: st.speed, heading: st.heading, contacts: st.contacts, onRoad: onRoad(st.x, st.z), airborne: false, wanted: 0, bike: false, ownCar: true, place: 'roam', mode: 'driving' });
    const hold = { ...initialVehicle(st0) }; for (let k = 0; k < 4 * 60 && run.stage !== 'running'; k++) run.update(sample(hold), 1 / 60);
    const i0 = nearestOnPath(path, st0.x, st0.z).i, pts = path.pts.slice(i0), S0 = path.S.slice(i0).map(s => s - path.S[i0]);
    const stopS = nearestOnPath({ pts }, P.stop.x, P.stop.z).i;
    let result = null;
    drive(pts, S0, carId, surfaceAt, { start: st0, stopAt: S0[stopS], limits: [{ s0: trap.s - path.S[i0] - 3, s1: trap.s - path.S[i0] + 2, v: tier.trap - .6 }],
      onStep: (st, t) => { const tr = process.env.TRACE && carId === 'civic';
        if (tr && Math.round(t * 60) % 60 === 0) console.log(t.toFixed(0), st.x.toFixed(1), st.z.toFixed(1), (st.speed * 3.6).toFixed(0), run.stage, run.s?.toFixed(0));
        for (const e of run.update(sample(st), 1 / 60)) { if (e.kind === 'result') result = e.result; if (tr) console.log(' ev', e.kind, e.why || e.gate?.id || ''); } } });
    if (!result) for (let k = 0; k < 60 * 9 && !result; k++) for (const e of run.update(sample({ ...initialVehicle(st0), x: P.stop.x, z: P.stop.z, heading: P.stop.heading, speed: 0, contacts: 0 }), 1 / 60)) if (e.kind === 'result') result = e.result;
    expected[tierId][carId] = result ? { time: result.time, score: result.score, penalties: result.penalties, bonus: result.bonus, trap: Math.round((result.trapSpeed || 0) * 36) / 10, sections: result.sections, stage: run.stage } : { stage: run.stage, why: run.voidWhy };
  }
}
// medals from the starter car's clean autopilot score (the reference a careful player can reach), per tier
P.medals = {}; P.expected = {};
for (const tierId of TIER_IDS) {
  const ref = expected[tierId].civic?.score, k = TIERS[tierId].medalK;
  if (ref) P.medals[tierId] = { gold: Math.round(ref * k[0]), silver: Math.round(ref * k[1]), bronze: Math.round(ref * k[2]) };
  P.expected[tierId] = Object.fromEntries(Object.entries(expected[tierId]).map(([c, r]) => [c, r.score ? { reference: r.score, typical: [Math.round(r.score * 1.15), Math.round(r.score * 1.45)], trapKmh: r.trap, sections: r.sections } : r]));
}

/* ---------------------------------------------------------------------------- escape routes: expected times (civic, clean) */
for (const e of A.chop.escapes) {
  if (!e.pts) continue;
  const pts = [e.pts[0]]; for (const p of e.pts.slice(1)) { const a = pts.at(-1), L = Math.hypot(p[0] - a[0], p[1] - a[1]); for (let d = 2; d < L; d += 2) pts.push([a[0] + (p[0] - a[0]) * d / L, a[1] + (p[1] - a[1]) * d / L]); pts.push(p); }
  const S2 = [0]; for (let i = 1; i < pts.length; i++) S2.push(S2[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const { t } = drive(pts, S2, 'civic', surfaceAt, { stopAt: S2.at(-1), maxT: 600 });
  e.expected = { reference: Math.round(t), typical: [Math.round(t * 1.2), Math.round(t * 1.8)] };
}

/* ---------------------------------------------------------------------------- write */
const out = { ...A, generated: 'tools/grove/build-activities.mjs', note: 'Coordinates: world metres (x, z). Heading h faces (sin h, cos h). Times in seconds.' };
out.precision.path = { length: Math.round(path.length), step: 2, pts: path.pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) };
out.precision.gates = P.gates.map(g => ({ id: g.id, kind: g.kind, name: g.name, section: g.section, x: +g.x.toFixed(1), z: +g.z.toFixed(1), heading: +g.heading.toFixed(3), halfWidth: +g.half.toFixed(1), at: Math.round(g.s - startS), street: g.street }));
out.precision.sections = P.sections.map(s => ({ id: s.id, name: s.name, test: s.test, brief: s.brief, from: s.from, to: s.to, length: s.length, streets: s.streets }));
out.precision.boards = P.boards.map(b => ({ metresToTrap: b.d, x: +b.x.toFixed(1), z: +b.z.toFixed(1) }));
out.precision.brakeBox = { from: Math.round(P.brakeBox.s0 - startS), to: Math.round(P.brakeBox.s1 - startS) };
for (const k of ['start', 'finish', 'stop']) for (const f of ['x', 'z', 'heading']) out.precision[k][f] = +out.precision[k][f].toFixed(3);
out.chop.hotspots = A.chop.hotspots.map(h => ({ ...h, slots: h.slots.map(s => ({ x: +s.x.toFixed(1), z: +s.z.toFixed(1), heading: +s.heading.toFixed(3) })) }));
fs.writeFileSync(new URL('dist/grove-activities.json', root), JSON.stringify(out, null, 1));
console.log('precision', P.length, 'm ·', P.streets.join(' > '));
for (const t of TIER_IDS) console.log(' ', t.padEnd(7), JSON.stringify(expected[t]), 'medals', JSON.stringify(P.medals[t]));
for (const h of A.chop.hotspots) console.log('hotspot', h.id, h.slots.length, 'slots');
for (const e of A.chop.escapes) console.log('escape', e.id.padEnd(18), e.length, 'm', 'wrong-way', e.wrongWay, JSON.stringify(e.expected), e.streets.join(' > '));

