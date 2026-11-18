/* Roadster flight (node tools/grove/flight-test.mjs): grove-flight.mjs over the real map and height map.
 * Takeoff from MIA runway 08L, climb, banked turns both ways, slow flight and recovery, a runway landing and driving
 * on after it, a hard landing (impact), flying into a building (blocked) and over it (clears), the airspace edge. */
import fs from 'fs';
import { buildDesign, headingOf } from '../../dist/grove-design.mjs';
import { buildRaster, S, SURFACE } from '../../dist/grove-raster.mjs';
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { FLIGHT, canTakeOff, startFlight, flightStep, buildHeightMap, airspace } from '../../dist/grove-flight.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const data = JSON.parse(fs.readFileSync(new URL('../../dist/grove-world.json', import.meta.url)));
const design = buildDesign(data), R = buildRaster(data, design), HM = buildHeightMap(data, design, R);
const pip = (poly, p) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > p[1]) !== (bz > p[1]) && p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax) c = !c; } return c; };
const world = { heightAt: HM.at, surfaceSolid: (x, z) => !!SURFACE[R.at(x, z)]?.solid, outside: airspace(data) };
const car = { wheelbase: 2.65, width: 1, length: 4.3, perf: null, mass: 1850, world: { surfaceAt: (x, z) => SURFACE[R.at(x, z)] } };
let fail = 0; const out = (ok, name, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name.padEnd(44) + ' ' + info); };
const kmh = v => (v * 3.6).toFixed(0), deg = r => (r * 57.2958).toFixed(0);
const rw = data.layout.airport.runways[0], h0 = headingOf(rw.from, rw.to), rwLen = Math.hypot(rw.to[0] - rw.from[0], rw.to[1] - rw.from[1]);
const st = { ...initialVehicle({ x: rw.from[0] + Math.sin(h0) * 60, z: rw.from[1] + Math.cos(h0) * 60, heading: h0 }), contactGrace: 0 };
const dt = 1 / 60;
// 1. ground roll: full throttle on the runway (normal driving), then pitch up at rotation speed
let t = 0, rolled = 0; while (!canTakeOff(st) && t < 30) { advanceVehicle(st, { steer: 0, gas: 1 }, car, [], dt); t += dt; }
rolled = Math.hypot(st.x - rw.from[0], st.z - rw.from[1]) - 60;
out(canTakeOff(st), 'ground roll to rotation speed on 08L', `${kmh(st.speed)} km/h after ${t.toFixed(1)} s and ${rolled.toFixed(0)} m (runway ${rwLen.toFixed(0)} m)`);
startFlight(st);
let maxY = 0, r; for (t = 0; t < 6; t += dt) { r = flightStep(st, { throttleUp: 1, pitch: t < 1.2 ? 1 : 0 }, world, dt); maxY = Math.max(maxY, st.fly?.y || 0); if (r.landed) break; }
out(!r.landed && st.fly.y > 15, 'lift-off and climb', `${st.fly.y.toFixed(0)} m after 6 s · ${kmh(st.fly.V)} km/h · pitch ${deg(st.fly.pitch)}°`);
// climb to 120 m then level
for (t = 0; t < 30 && st.fly.y < 120; t += dt) flightStep(st, { throttleUp: 1, pitch: st.fly.pitch < .25 ? .5 : 0 }, world, dt);
for (t = 0; t < 3; t += dt) flightStep(st, { pitch: st.fly.pitch > .02 ? -.8 : st.fly.pitch < -.02 ? .8 : 0 }, world, dt);
out(st.fly && st.fly.y > 110, 'climb to cruise altitude', `${st.fly.y.toFixed(0)} m · ${kmh(st.fly.V)} km/h · throttle ${(st.fly.throttle * 100).toFixed(0)}%`);
// 2. banked turns: right then left, 90 degrees each
for (const [dir, name] of [[1, 'right'], [-1, 'left']]) {
  const hStart = st.heading, yStart = st.fly.y; let maxBank = 0;
  for (t = 0; t < 40; t += dt) { const turned = Math.abs(Math.atan2(Math.sin(st.heading - hStart), Math.cos(st.heading - hStart)));
    flightStep(st, { roll: turned < 1.4 ? (Math.abs(st.fly.bank) < .7 ? dir : 0) : 0, pitch: st.fly.y < yStart ? .3 : 0, throttleUp: st.fly.V < 60 ? 1 : 0 }, world, dt);
    maxBank = Math.max(maxBank, Math.abs(st.fly.bank)); if (turned >= 1.57) break; }
  const dh = Math.atan2(Math.sin(st.heading - hStart), Math.cos(st.heading - hStart));
  out(Math.sign(dh) === -dir && Math.abs(dh) > 1.5 && st.fly.y > 60, `banked turn ${name}`, `${deg(Math.abs(dh))}° in ${t.toFixed(1)} s · bank up to ${deg(maxBank)}° · ${st.fly.y.toFixed(0)} m`);
  for (let k = 0; k < 120; k++) flightStep(st, {}, world, dt);   // let the wings level
}
out(Math.abs(st.fly.bank) < .05, 'wings level by themselves', `bank ${deg(st.fly.bank)}°`);
// 3. slow flight: throttle off, nose up -> speed bleeds off -> stall: sinks, nose drops; recover by lowering the nose
for (t = 0; t < 40 && !st.fly.stall; t += dt) flightStep(st, { throttleDown: 1, pitch: st.fly.pitch < .4 ? 1 : 0 }, world, dt);
const stallAt = { V: st.fly.V, y: st.fly.y };
let pitchMin = 1; for (t = 0; t < 2; t += dt) { flightStep(st, { pitch: 1 }, world, dt); pitchMin = Math.min(pitchMin, st.fly.pitch); }
out(st.fly.stall || st.fly.pitch < .3, 'slow flight: stalls, sinks, nose drops', `stall at ${kmh(stallAt.V)} km/h · nose ${deg(st.fly.pitch)}° despite full back stick · vertical ${st.fly.vy.toFixed(1)} m/s`);
const yRec = st.fly.y; for (t = 0; t < 12 && (st.fly.stall || st.fly.vy < 0); t += dt) flightStep(st, { throttleUp: 1, pitch: st.fly.V < FLIGHT.stall * 1.25 ? (st.fly.pitch > -.3 ? -1 : 0) : (st.fly.pitch < .05 ? 1 : 0) }, world, dt);
out(!st.fly.stall && st.fly.vy >= 0, 'recovery: nose down, throttle, climb again', `recovered after ${t.toFixed(1)} s · lost ${(yRec - st.fly.y).toFixed(0)} m · ${kmh(st.fly.V)} km/h`);
// 4. runway landing: put the car on approach to 08L, 3 degree glide, flare, gentle touchdown, then drive on
// the longest runway (09/27, 573 m), approached from whichever end has open (allowed) airspace 420 m out
const rw2 = data.layout.airport.runways.reduce((m, q) => Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]) > Math.hypot(m.to[0] - m.from[0], m.to[1] - m.from[1]) ? q : m);
let [thr, far] = [rw2.from, rw2.to], hA = headingOf(thr, far);
const startAt = (a, h) => [a[0] - Math.sin(h) * 420, a[1] - Math.cos(h) * 420];
if (world.outside(...startAt(thr, hA))) { [thr, far] = [rw2.to, rw2.from]; hA = headingOf(thr, far); }
const sp = startAt(thr, hA);
Object.assign(st, { x: sp[0], z: sp[1], heading: hA }); Object.assign(st.fly, { y: 420 * Math.tan(.055) + 1, V: 52, pitch: -.055, bank: 0, throttle: .35 });
let res = { landed: false }, minVy = 0;
for (t = 0; t < 60 && !res.landed; t += dt) { const f = st.fly; const want = f.y > 8 ? -.055 : Math.asin(-1.2 / Math.max(f.V, 20));   // glide, then flare to a 1.2 m/s sink
  res = flightStep(st, { pitch: clamp((want - f.pitch) * 6), throttleDown: f.V > 55 ? 1 : 0, throttleUp: f.V < 46 ? 1 : 0 }, world, dt); if (!res.landed) minVy = Math.min(minVy, st.fly.vy);
  if (process.env.TRACE && Math.abs(t % 1) < dt) console.log('   t', t.toFixed(0), 'y', st.fly?.y.toFixed(1), 'V', st.fly?.V.toFixed(1), 'pitch', st.fly?.pitch.toFixed(3), 'vy', st.fly?.vy.toFixed(2), 'at', st.x.toFixed(0), st.z.toFixed(0), 'thr', st.fly?.throttle.toFixed(2)); }
const onRunway = R.at(st.x, st.z) === S.RUNWAY;
out(res.landed && res.gentle && onRunway, `gentle touchdown on runway ${rw2.ends.join('/')}`, `descent ${res.descent?.toFixed(2)} m/s · ${kmh(st.speed)} km/h · on ${SURFACE[R.at(st.x, st.z)].name}`);
let driven = 0; const x0 = st.x, z0 = st.z;
for (t = 0; t < 8; t += dt) advanceVehicle(st, { steer: 0, gas: 0, reverse: st.speed > .5 ? 1 : 0 }, car, [], dt);   // brake to a stop (no reversing)
driven = Math.hypot(st.x - x0, st.z - z0);
out(Math.abs(st.speed) < 1 && driven > 20 && !st.fly, 'driving again after touchdown (brakes to a stop)', `${driven.toFixed(0)} m roll-out · ${kmh(st.speed)} km/h`);
// 5. hard landing: 9 m/s descent
startFlight(st); Object.assign(st.fly, { y: 4, V: 50, pitch: -.2 });
for (t = 0; t < 5 && !(res = flightStep(st, {}, world, dt)).landed; t += dt);
out(res.landed && !res.gentle && res.impact > 6, 'hard landing registers an impact', `descent ${res.descent?.toFixed(1)} m/s · impact ${res.impact.toFixed(1)}`);
function clamp(v) { return Math.max(-1, Math.min(1, v)); }
// 6. buildings: fly level into the Ritz-Carlton at 20 m (blocked), then over it at 110 m (clears)
const ritz = data.buildings.find(b => b.id === 'w435808547'), c = ritz.p.reduce((m, p) => [m[0] + p[0] / ritz.p.length, m[1] + p[1] / ritz.p.length], [0, 0]);
for (const [alt, expectBlocked] of [[20, true], [110, false]]) {
  const hs = Math.atan2(c[0] - (c[0] - 200), c[1] - c[1]);
  Object.assign(st, { x: c[0] - 200, z: c[1], heading: Math.PI / 2 }); startFlight(st); Object.assign(st.fly, { y: alt, V: 60, pitch: 0, throttle: .5 });
  let passedThrough = false, hit = 0, insideAt = 0;
  for (t = 0; t < 8; t += dt) { const rr = flightStep(st, { pitch: st.fly.pitch < 0 ? .5 : st.fly.pitch > .02 ? -.5 : 0 }, world, dt); hit = Math.max(hit, rr.impact); if (st.fly && HM.at(st.x, st.z) > st.fly.y + .3) passedThrough = true; if (st.x > c[0] + 120) break; if (rr.landed) break; }
  if (expectBlocked) out(hit > 0 && !passedThrough && st.x < c[0], 'fly at 20 m into the towers (Grand Bay, Ritz)', `blocked at x ${st.x.toFixed(0)} by a ${HM.at(st.x + 3, st.z).toFixed(0)} m building ahead · impact ${hit.toFixed(1)} · never inside one`);
  else out(!passedThrough && st.x > c[0] + 100 && hit === 0, 'fly over the same towers at 110 m', `cleared (top ${Math.max(...ritz.p.map(p => HM.at(p[0], p[1]))).toFixed(0)} m) · now x ${st.x.toFixed(0)}`);
}
// 7. airspace edge: fly out over the bay to the west/north -> pushed back inside
{
  const e = data.outline.reduce((m, p) => p[1] > m[1] ? p : m), dir = Math.PI / 4;
  Object.assign(st, { x: e[0] + 0, z: e[1] - 150, heading: 0 }); startFlight(st); Object.assign(st.fly, { y: 150, V: 60, pitch: 0, throttle: .5 });
  let out1 = false; for (t = 0; t < 30; t += dt) { flightStep(st, { pitch: st.fly.pitch < 0 ? .4 : -.2 * Math.sign(st.fly.pitch) }, world, dt); if (world.outside(st.x, st.z)) out1 = true; }
  out(!out1 && st.fly, 'closed airspace at the district edge', `never left the district in 30 s flying north · now ${st.x.toFixed(0)},${st.z.toFixed(0)}`);
}
process.exitCode = fail ? 1 : 0;
