/* Per-wheel surface grip and bike wheelies (node tools/grove/handling-test.mjs): dist/playcanvas-physics.mjs. */
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { SURFACE, S } from '../../dist/grove-raster.mjs';
import { GARAGE, performance as perfOf } from '../../dist/playcanvas-vehicles.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(58) + ' ' + info); };
const ROAD = SURFACE[S.ROAD], GRASS = SURFACE[S.GRASS];
const car = surfaceAt => ({ wheelbase: 2.55, width: .96, length: 4.55, perf: perfOf(GARAGE.mustang), mass: 1900, world: { surfaceAt } });
const run = (veh, st, inp, secs, each) => { for (let i = 0; i < secs * 60; i++) { advanceVehicle(st, typeof inp === 'function' ? inp(i / 60, st) : inp, veh, [], 1 / 60); each?.(st); } return st; };
const start = (speed, heading = 0) => ({ ...initialVehicle({ x: 0, z: 0, heading }), speed, contactGrace: 0 });
// heading 0 drives along +z; +x is the car's left. Grass where x > 0.2 puts the two left wheels on the grass
const leftGrass = car((x) => x > .2 ? GRASS : ROAD), allRoad = car(() => ROAD);
// 1. coasting with the left wheels on grass: the grass drags that side, the car pulls left (toward the grass)
{ const st = run(leftGrass, start(25), { steer: 0, gas: 0 }, 1.5), ref = run(allRoad, start(25), { steer: 0, gas: 0 }, 1.5);
  out(st.heading > .02 && Math.abs(ref.heading) < 1e-6, 'two wheels on grass: pulls toward the grass', `heading ${(st.heading * 57.3).toFixed(1)}° (all asphalt ${(ref.heading * 57.3).toFixed(1)}°)`); }
// 2. braking hard with the left wheels on grass: the grippy side brakes harder, the car pulls right (away from it)
{ const st = run(leftGrass, start(25), { steer: 0, gas: 0, reverse: 1 }, 1.2);
  out(st.heading < -.01, 'split-grip braking: pulls toward the grippy side', `heading ${(st.heading * 57.3).toFixed(1)}°`); }
// 3. a steady turn at 18 m/s: front wheels on grass understeer (less yaw), rear wheels on grass oversteer (more slip)
{ const turn = { steer: -.6, gas: .35 };
  const yawOf = veh => { let y = 0, beta = 0; run(veh, start(18), turn, 2, st => { y = st.yawRate; beta = Math.max(beta, Math.abs(Math.atan2(st.vLat || 0, Math.abs(st.speed)))); }); return { y: Math.abs(y), beta }; };
  const ref = yawOf(allRoad), front = yawOf(car((x, z) => ROAD)), fG = { ...allRoad }, rG = { ...allRoad };
  // front pair on grass / rear pair on grass, sampled in the car's own frame
  let probe = null; const byAxle = which => car((x, z) => { const st = probe, fx = Math.sin(st.heading), fz = Math.cos(st.heading), lz = (x - st.x) * fx + (z - st.z) * fz; return (which === 'front' ? lz > 0 : lz < 0) ? GRASS : ROAD; });
  const axle = which => { const st = start(18), veh = byAxle(which); probe = st; let y = 0, beta = 0; run(veh, st, turn, 2, s => { y = s.yawRate; beta = Math.max(beta, Math.abs(Math.atan2(s.vLat || 0, Math.abs(s.speed)))); }); return { y: Math.abs(y), beta }; };
  const fr = axle('front'), rr = axle('rear'); void front; void fG; void rG;
  out(fr.y < ref.y * .95 && rr.beta > ref.beta + .003, 'front on grass understeers, rear on grass slides', `yaw ${ref.y.toFixed(2)} → front-grass ${fr.y.toFixed(2)} rad/s · slip ${(ref.beta * 57.3).toFixed(1)}° → rear-grass ${(rr.beta * 57.3).toFixed(1)}°`); }
const ninja = { bike: true, wheelbase: 1.46, width: .42, length: 2.1, mass: 318, perf: perfOf(GARAGE.ninja), world: { surfaceAt: () => ROAD } };
// 4. the Ninja: full throttle with boost from rest lifts the front (v110.84: only with boost), the wheelie control holds it;
// a lifted front does not steer
{ let peak = 0; run(ninja, start(0), { steer: 0, gas: 1 }, 3, s => { peak = Math.max(peak, s.wheelie); });
  out(peak < .02, 'Ninja: full throttle without boost keeps the front down', `peak ${(peak * 57.3).toFixed(1)}°`); }
{ let peak = 0; const st = run(ninja, start(0), { steer: 0, gas: 1, boost: true }, 3, s => { peak = Math.max(peak, s.wheelie); });
  out(peak > .3 && peak < .7, 'Ninja: full throttle and boost from rest pulls a wheelie (capped)', `peak ${(peak * 57.3).toFixed(0)}° · ${(st.speed * 3.6).toFixed(0)} km/h after 3 s`); }
{ const a = start(0), b = start(0);
  run(ninja, a, { steer: 0, gas: 1, boost: true }, 1.5); const w0 = a.wheelie; run(ninja, a, { steer: .8, gas: 1, boost: true }, .4); const yawLifted = Math.abs(a.yawRate);
  run(ninja, b, { steer: 0, gas: .55 }, 2.4); const w1 = b.wheelie; run(ninja, b, { steer: .8, gas: .55 }, .4); const yawDown = Math.abs(b.yawRate);
  out(w0 > .3 && w1 < .05 && yawLifted < yawDown * .6, 'front wheel up: steering has (almost) no effect', `wheelie ${(w0 * 57.3).toFixed(0)}° yaw ${yawLifted.toFixed(2)} vs wheels down ${yawDown.toFixed(2)} rad/s`); }
// 5. hard braking at speed lifts the rear (stoppie); gentle braking does not; cars never wheelie
{ let low = 0, gentle = 0; run(ninja, start(32), { steer: 0, gas: 0, reverse: 1 }, 1.2, s => { low = Math.min(low, s.wheelie); });
  run(ninja, start(32), { steer: 0, gas: 0, reverse: .3 }, 1.2, s => { gentle = Math.min(gentle, s.wheelie); });
  let carW = 0; run(allRoad, start(0), { steer: 0, gas: 1 }, 2, s => { carW = Math.max(carW, Math.abs(s.wheelie || 0)); });
  out(low < -.08 && gentle > -.02 && carW === 0, 'Ninja stoppie on hard braking; none on gentle; cars never', `hard ${(low * 57.3).toFixed(0)}° · gentle ${(gentle * 57.3).toFixed(0)}° · car ${carW}`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
