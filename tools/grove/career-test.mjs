
import assert from 'node:assert/strict';
import { BANK_TAKE, GARAGE_COST, STARTER_CAR, STARTER_CASH, carPrice, chopPayout, loadCareer, nextGoal } from '../../dist/grove-career.mjs';
import { STAGE_PRICE, UPGRADES, cleanMods, upgradeCost, upgradeEffect, upgradesLeft } from '../../dist/garage-tune.mjs';

const data = new Map();
const storage = { getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value) };
let now = 10_000;
const save = () => loadCareer(storage, () => now);
let c = save();
// v110.72: a new player starts with the garage, the Civic and enough for one upgrade stage, once only
const KEY = 'slipstream-grove-career-v1';
assert.deepEqual([c.cash, c.garage, c.owns(STARTER_CAR), c.given], [STARTER_CASH, true, true, 'new']);
assert.ok(STARTER_CASH >= STAGE_PRICE && STARTER_CASH < 2 * STAGE_PRICE);
assert.equal(c.buyGarage(), false);
assert.equal(c.buyCar(STARTER_CAR, 1200), false);
assert.equal(c.charge(STAGE_PRICE), true);
assert.equal(c.charge(STAGE_PRICE), false);
c = save();
assert.deepEqual([c.cash, c.given], [STARTER_CASH - STAGE_PRICE, null]);
// existing saves keep their money and cars, and are given only what they lack
const load = saved => { data.clear(); data.set(KEY, typeof saved === 'string' ? saved : JSON.stringify(saved)); return save(); };
for (const [saved, given, cars] of [
  [{ cash: 5230, garage: true, cars: ['civic', 'supra'], bankReady: 77 }, null, ['civic', 'supra']],
  [{ cash: 1500, garage: false, cars: [], bankReady: 5 }, 'added', ['civic']],
  [{ cash: 0, garage: true, cars: [], bankReady: 0 }, 'added', ['civic']],
  [{ cash: 40, garage: true, cars: ['miata'], bankReady: 0 }, 'added', ['miata', 'civic']]
]) {
  c = load(saved);
  assert.deepEqual([c.cash, c.garage, c.given], [saved.cash, true, given]);
  if (given) assert.deepEqual(JSON.parse(data.get(KEY)), { cash: saved.cash, garage: true, cars, bankReady: saved.bankReady });
  else assert.equal(data.get(KEY), JSON.stringify(saved));
  assert.equal(save().given, null); assert.equal(save().cash, saved.cash);
}
// a save that cannot be read is kept aside; blocked storage still gives a playable start
c = load('{broken');
assert.deepEqual([c.cash, c.given, data.get(KEY + '-unreadable')], [STARTER_CASH, 'new', '{broken']);
c = loadCareer({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } });
assert.deepEqual([c.cash, c.garage, c.owns(STARTER_CAR)], [STARTER_CASH, true, true]);
assert.equal(loadCareer(null).owns(STARTER_CAR), true);
// upgrades: a stage is paid for once, and old saves own what they have fitted
let m = cleanMods({ tune: { engine: 2 } });
assert.deepEqual([m.owned.engine, upgradeCost(m, 'engine', 2), upgradeCost(m, 'engine', 3), upgradeCost(m, 'brakes', 2)], [2, 0, STAGE_PRICE, 2 * STAGE_PRICE]);
m = cleanMods({ ...m, tune: { ...m.tune, engine: 0 } });
assert.deepEqual([m.tune.engine, m.owned.engine, upgradeCost(m, 'engine', 2), upgradeCost(m, 'engine', 3)], [0, 2, 0, STAGE_PRICE]);
assert.equal(cleanMods({ owned: { engine: 99, brakes: 'x' } }).owned.engine, UPGRADES.engine.length - 1);
assert.equal(cleanMods({ owned: { brakes: 'x' } }).owned.brakes, 0);
assert.ok(upgradesLeft(m).every(q => q.price === STAGE_PRICE) && upgradesLeft(m).find(q => q.k === 'engine').stage === 3);
assert.equal(upgradesLeft(m, k => k === 'susp').some(q => q.k === 'susp'), false);
assert.deepEqual(upgradesLeft(cleanMods({ owned: { engine: 3, brakes: 2, tyres: 2, susp: 2 } })), []);
for (const [k, list] of Object.entries(UPGRADES)) for (let i = 1; i < list.length; i++) assert.notEqual(upgradeEffect(k, i), 'Standard part');
assert.deepEqual(nextGoal(300, [{ name: 'B', price: 900 }, { name: 'A', price: 250 }]), { name: 'A', price: 250, need: 0 });
assert.equal(nextGoal(100, [{ name: 'A', price: 250 }]).need, 150);
assert.equal(nextGoal(100, []), null);
// buying, robbing and stashing, on a save without the Civic's price in it
const other = 'miata', price = carPrice(other, { power: 135000 });
data.clear(); now = 10_000; c = save();
assert.equal(c.buyCar(other, price), false);
assert.ok(chopPayout('sport', .5) < chopPayout('sport', 0));
assert.ok(GARAGE_COST > 0);
while (c.cash < price) c.sell('sedan', 0);
const before = c.cash;
assert.equal(c.buyCar(other, price), true);
assert.equal(c.buyCar(other, price), false);
assert.equal(c.cash, before - price);
assert.equal(c.rob(), true);
assert.equal(c.rob(), false);
assert.equal(c.cash, before - price);
assert.equal(c.loot, BANK_TAKE);
c.bust();
assert.equal(c.loot, 0);
assert.equal(c.stash(), 0);
c = save();
assert.equal(c.garage, true);
assert.equal(c.owns(STARTER_CAR) && c.owns(other), true);
assert.equal(c.rob(), false);
now += 300_001;
assert.equal(c.rob(), true);
assert.equal(c.stash(), BANK_TAKE);
assert.equal(c.stash(), 0);
assert.equal(save().cash, before - price + BANK_TAKE);
console.log('Career: new start, existing and unreadable saves, upgrade costs, next goals, sale value, purchases, bust, stash, cooldown and reload passed');
