/* Paid activities (node tools/grove/activity-test.mjs): dist/grove-activity-records.mjs with the real Bayshore Precision
 * course and rules: pay, missed gates, one payment per run, the loaner and Master, Chop Shop sales, saved results. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGroveActivities, precisionPayout, PILOT_SECONDS, ATTEMPT_LIMIT } from '../../dist/grove-activity-records.mjs';
import { courseFromJson, makePrecisionRun, checkEntry, pointAt, TIERS } from '../../dist/grove-activities.mjs';
import { STARTER_CASH, chopPayout, loadCareer } from '../../dist/grove-career.mjs';

const course = courseFromJson(JSON.parse(fs.readFileSync(new URL('../../dist/grove-activities.json', import.meta.url))));
course.medals ??= JSON.parse(fs.readFileSync(new URL('../../dist/grove-activities.json', import.meta.url))).precision.medals;
const par = t => course.medals[t].silver, reference = par('rookie');

/* drive the course's own line at a steady speed (slowing for the trap); side: metres off the line at one gate */
function drive({ tier = 'rookie', contacts = 0, skip = null } = {}) {
  const run = makePrecisionRun(course, tier), dt = 1 / 60, base = { onRoad: true, airborne: false, wanted: false, bike: false, ownCar: true, place: 'roam', mode: 'driving' };
  const events = [], step = s => { for (const e of run.update({ ...base, contacts: 0, ...s }, dt)) events.push(e); }, st = course.start;
  for (let i = 0; i < 60 * 4 && run.stage !== 'running'; i++) step({ x: st.x, z: st.z, heading: st.heading, speed: 0 });
  assert.equal(run.stage, 'running', 'the countdown starts the run');
  const startS = course.gates.find(g => g.kind === 'start').s, trapS = course.gates.find(g => g.kind === 'trap').s, missed = skip && course.gates.find(g => g.id === skip);
  for (let s = startS - 6; s < course.path.length && run.stage === 'running';) {
    const speed = Math.abs(s - trapS) < 25 ? 10 : 15, p = pointAt(course.path, s), off = missed && Math.abs(s - missed.s) < 12 ? missed.half + 14 : 0;
    step({ x: p.x + Math.cos(p.heading) * off, z: p.z - Math.sin(p.heading) * off, heading: p.heading, speed, contacts: s > startS + 60 ? contacts : 0 });
    s += speed * dt;
  }
  for (let i = 0; i < 60 * 9 && run.stage === 'stopping'; i++) step({ x: course.stop.x, z: course.stop.z, heading: course.stop.heading, speed: 0, contacts });
  return { run, events };
}

const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
const records = createGroveActivities(storage), career = loadCareer(storage);

// a clean run on the real course pays once and is saved once
const clean = drive();
assert.equal(clean.run.stage, 'done', 'the course can be finished: ' + clean.run.voidWhy);
assert.equal(clean.events.filter(e => e.kind === 'result').length, 1);
assert(records.startPrecision('bayshore-precision', { loaner: true }));
assert.equal(records.startChop(), false, 'one activity at a time');
assert.equal(records.startPrecision('bayshore-precision'), false, 'the loaner attempt is not started twice');
const paid = records.finishPrecision(clean.run.result, par('rookie'), reference);
assert.equal(paid.status, 'complete');
assert.equal(paid.payout, paid.base + paid.time + paid.clean + paid.flow);
assert(career.earn(paid.payout));
assert.equal(records.finishPrecision(clean.run.result, par('rookie'), reference), null, 'a run cannot pay twice');
assert.equal(loadCareer(storage).cash, STARTER_CASH + paid.payout);   // v110.72: a new save starts with STARTER_CASH
assert.equal(createGroveActivities(storage).history.length, 1);
assert.equal(createGroveActivities(storage).result, null, 'an old result is not shown as new after a reload');

// contacts cost money; a missed gate pays nothing
const hit = drive({ contacts: 2 });
records.startPrecision('bayshore-precision');
assert(records.finishPrecision(hit.run.result, par('rookie'), reference).payout < paid.payout);
const miss = drive({ skip: 'bay1' });
assert(miss.events.some(e => e.kind === 'miss'), 'the gate was missed');
records.startPrecision('bayshore-precision');
const unpaid = records.finishPrecision(miss.run.result, par('rookie'), reference);
assert.equal(unpaid.status, 'failed');
assert.equal(unpaid.payout, undefined);

// pay: the pilot's amounts at the pilot's length, and no more per second on a shorter course
assert.equal(precisionPayout(95, 95, 0).payout, 1050);
assert.equal(precisionPayout(95, 95, 0, 12).flow, 100);
assert.equal(precisionPayout(95, 95, 1, 12).flow, 0);
for (const t of Object.keys(TIERS)) {
  const pay = precisionPayout(reference, reference, 0, 0, reference).payout;
  assert(pay / reference <= 1050 / PILOT_SECONDS * 1.02, 'per-second pay is not above the pilot');
  assert(par(t) * 1.5 < ATTEMPT_LIMIT, t + ' can be finished inside the attempt limit');
}

// the borrowed car cannot enter Master (the page reports it as not your own car)
const entry = { place: 'roam', mode: 'driving', bike: false, wanted: false, airborne: false, ownCar: false };
assert.equal(checkEntry(entry, TIERS.rookie), null);
assert.match(checkEntry(entry, TIERS.master), /own garage car/);

// Chop Shop: sale, damage deduction, one payment
records.startPrecision('bayshore-precision');
assert.equal(records.fail('Time limit reached').status, 'failed');
assert(records.startChop(), 'can go on to the other activity');
records.advance(105);
records.chopStage('Deliver the car');
const before = career.cash, payout = career.sell('sedan', .25), sale = records.finishChop(payout, chopPayout('sedan', 0));
assert.equal(sale.elapsed, 105);
assert(sale.damage > 0);
assert.equal(career.cash, before + payout);
assert.equal(records.finishChop(payout, 850), null);
console.log(`Real course finished, paid once ($${paid.payout} clean, ${clean.run.result.score.toFixed(1)} s); contacts, missed gate, pay rate, loaner, chop sale and saved results passed`);
