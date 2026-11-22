import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGroveActivities, precisionPayout, readPrecisionRoute } from '../../dist/grove-activities.mjs';
import { buildDesign } from '../../dist/grove-design.mjs';
import { buildRaster, SURFACE } from '../../dist/grove-raster.mjs';
import { buildRoadGraph } from '../../dist/grove-traffic.mjs';
import { routeOn, routeLength } from '../../dist/grove-onfoot.mjs';
import { chopPayout, loadCareer } from '../../dist/grove-career.mjs';

const read = name => JSON.parse(fs.readFileSync(new URL('../../dist/' + name, import.meta.url)));
const route = readPrecisionRoute(read('grove-precision-route.json'));
assert.throws(() => readPrecisionRoute({ ...route, gates: [] }));
const world = read('grove-world.json');
const raster = buildRaster(world, buildDesign(world));
for (const { point } of [route.start, ...route.gates]) assert.equal(SURFACE[raster.codeAt(...point)].name, 'asphalt');
const graph = buildRoadGraph(world, raster);
let previous = route.start.point;
for (const gate of route.gates) {
  const path = routeOn(graph, previous, gate.point);
  assert(path, gate.label + ' is reachable with traffic direction');
  const direct = Math.hypot(previous[0] - gate.point[0], previous[1] - gate.point[1]);
  assert(routeLength(path) < direct * 1.8, gate.label + ' routing stays near Bayshore');
  previous = gate.point;
}

const data = new Map();
const storage = { getItem: key => data.get(key), setItem: (key,value) => data.set(key,value) };
const activities = createGroveActivities(storage), career = loadCareer(storage);
assert(activities.startPrecision(route, 0));
assert.equal(activities.startChop(), false);
const at = (g, speed = 3, contacts = 0) => ({ x:g.point[0], z:g.point[1], speed, contacts });
assert.equal(activities.checkPrecision(at(route.gates.at(-1))), null);
assert.equal(activities.current.index, 0, 'finish cannot be collected out of order');
activities.advance(route.parSeconds);
let result;
for (const gate of route.gates) {
  if (gate.speedKmh) {
    const next = activities.current.index;
    assert.equal(activities.checkPrecision(at(gate, 55)), null);
    assert.equal(activities.current.index, next, 'speed checkpoint enforces braking');
  }
  result = activities.checkPrecision(at(gate));
}
assert.equal(result.payout, 1050);
assert(career.earn(result.payout));
assert.equal(activities.checkPrecision(at(route.gates.at(-1))), null);
assert.equal(loadCareer(storage).cash, 1050);
assert.equal(createGroveActivities(storage).history.length, 1);
assert.equal(precisionPayout(95, 95, 0, 12).flow, 100);
assert.equal(precisionPayout(95, 95, 1, 12).flow, 0);
activities.startPrecision(route, 0);
activities.advance(3 * route.parSeconds);
assert.equal(activities.checkPrecision(at(route.gates[0])).status, 'failed');
assert(activities.startChop(), 'can retry by picking the other activity');
activities.advance(105);
activities.chopStage('Deliver the car');
const payout = career.sell('sedan', .25);
const sale = activities.finishChop(payout, chopPayout('sedan', 0));
assert.equal(sale.elapsed, 105);
assert(sale.damage > 0);
assert.equal(career.cash, 1050 + payout);
assert.equal(activities.finishChop(payout, 850), null);
console.log('Pilot pavement, ordered/speed gates, loaner reward rules, timeout, chop payouts and saved results passed');
