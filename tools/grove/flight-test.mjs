/* The flight model (node tools/grove/flight-test.mjs): dist/flight-model.mjs, flown by simple scripted pilots on a flat
 * field. For each aircraft it prints what it does and checks it against bands around the published behaviour. */
import { AIRCRAFT, planeStep } from '../../dist/grove-aircraft.mjs';
import { DATA } from '../../dist/flight-model.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(56) + ' ' + info); };
const W = { ground: () => 0, top: () => 0, rough: () => 1 }, kt = v => (v * 1.944).toFixed(0), deg = a => (a * 180 / Math.PI).toFixed(0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const stallSpeed = (d, flap) => Math.sqrt(2 * d.m * 9.81 / (1.225 * d.S * (flap ? d.flapMax : d.CLmax)));
const ground = () => ({ x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, v: 0, throttle: 0, onGround: true, flap: .5, gearDown: true });
const air = (v, o = {}) => ({ x: 0, y: 600, z: 0, heading: 0, pitch: .03, roll: 0, v, throttle: .6, onGround: false, flap: 0, gearDown: false, ...o });
const run = (p, s, secs, inp, dt = 1 / 60) => { let r = null; for (let t = 0; t < secs && !r?.crash; t += dt) r = planeStep(p, s, typeof inp === 'function' ? inp(p, t) : inp, dt, W); return r; };
const ROLL = { cessna: [200, 420], f16: [300, 900], fa18: [300, 900], f15: [300, 900], f22: [250, 900], f35: [300, 950], a10: [350, 1100], b727: [700, 1600] };
for (const id of [...Object.keys(ROLL), 'batwing', 'tjet', 'starscream']) {
  const s = AIRCRAFT[id], d = DATA[id], vs = stallSpeed(d, .5) * 1.02, vr = vs * 1.1;
  // rest on the wheels
  const r0 = ground(); run(r0, s, 4, {});
  out(r0.onGround && Math.abs(r0.pitch) < .06 && Math.abs(r0.roll) < .01 && r0.v < .2 && Math.abs(r0.y) < .3, `${s.name}: rests level on its wheels`, `y ${r0.y.toFixed(2)} pitch ${deg(r0.pitch)}°`);
  // takeoff: full power, rotate at 1.1 stall, hold about 10 degrees
  const p = ground(); let off = null, crash = null;
  for (let t = 0; t < 90 && off === null && !crash; t += 1 / 60) { const pitch = p.v > vr ? clamp((.17 - p.pitch) * 4, -.3, 1) : 0; const r = planeStep(p, s, { gas: 1, pitch, steer: clamp(p.heading * 3, -1, 1), assist: false }, 1 / 60, W); crash = r?.crash; if (!p.onGround && p.y > .5) off = p.z; }
  out(off !== null && !crash && off >= (ROLL[id]?.[0] ?? 100) && off <= (ROLL[id]?.[1] ?? 1200), `${s.name}: takeoff run`, `${off?.toFixed(0) ?? crash} m, off at ${kt(p.v)} kn (stall ${kt(vs)})`);
  // climb out and settle
  const y0 = p.y; crash = run(p, s, 25, (q) => { if (q.y > 30) { q.gearDown = false; q.flap = 0; } return { gas: 1, pitch: clamp((.14 - q.pitch) * 3, -.5, .8), roll: clamp(q.roll * 2, -1, 1) }; })?.crash;
  out(!crash && p.y > y0 + 35 && p.v > vs * 1.15, `${s.name}: climbs away`, `${p.y.toFixed(0)} m after 25 s at ${kt(p.v)} kn ${crash || ''}`);
  // released at a steep climb with the assist: back to level; with it off: not held at that angle by the controls
  const a = air(stallSpeed(d, 0) * 2.2, { pitch: .6 }); run(a, s, 12, {});
  out(Math.abs(a.pitch) < .2 && Math.abs(a.sink) < Math.max(4, a.v * .05), `${s.name}: assist levels after a steep climb`, `${deg(a.pitch)}°, ${a.sink.toFixed(1)} m/s after 12 s`);
  // hands off from level flight, slow and descending a little: the assist must not pull it into a stall
  { const q = air(stallSpeed(d, .5) * 1.35, { y: 300, pitch: 0, flap: .5, gearDown: true, throttle: .7 }); let stalled = false, maxA = 0; run(q, s, 12, x => { stalled ||= x.stalled; maxA = Math.max(maxA, x.alpha || 0); return {}; });
    out(!stalled && q.y > 100, `${s.name}: the assist never stalls it`, `max α ${deg(maxA)}°, alt ${q.y.toFixed(0)}`); }
  // full stick back all the way through the takeoff, assist on (a held key or a thumb): no tail strike, no stall, it climbs
  { const q = ground(); let r = null, scraped = false, stalled = false; for (let t = 0; t < 70 && !r?.crash; t += 1 / 60) { r = planeStep(q, s, { gas: 1, pitch: q.v > vr ? 1 : 0, steer: clamp(q.heading * 3, -1, 1) }, 1 / 60, W); scraped ||= q.scrape; stalled ||= q.stalled; if (q.y > 120) break; }
    out(!r?.crash && !scraped && !stalled && q.y > 100, `${s.name}: a held full pull at takeoff stays safe`, `${q.y.toFixed(0)} m, pitch ${deg(q.pitch)}° ${r?.crash || ''}${scraped ? ' tail strike' : ''}${stalled ? ' stalled' : ''}`); }
  // roll and turn
  const b = air(stallSpeed(d, 0) * 2); let maxRate = 0, last = 0; run(b, s, .7, (q, t) => { if (t > .1) maxRate = Math.max(maxRate, Math.abs(Math.atan2(Math.sin(q.roll - last), Math.cos(q.roll - last))) * 60); last = q.roll; return { roll: 1 }; });
  const c = air(stallSpeed(d, 0) * 2); run(c, s, 12, q => ({ roll: clamp((q.roll + .7) * 2.5, -1, 1), pitch: clamp((600 - q.y) * .01 + .25 + (q.sink || 0) * .05, -.3, .8), gas: 1 }));
  const want = 9.81 * Math.tan(.7) / c.v * 12;
  out(b.roll < -.15 && -c.heading > want * .5 && c.heading > -want * 1.6 - .5 && c.y > 400, `${s.name}: rolls right and turns right`, `peak ${deg(maxRate)}°/s · turned ${deg(-c.heading)}° in 12 s, alt ${c.y.toFixed(0)}`);
  // stall: idle, hold the stick back; the nose drops and it can be recovered
  const e = air(stallSpeed(d, 0) * 1.3, { y: 2500, throttle: 0, assist: false }); let stalled = false, low = 9; run(e, s, 20, q => { if (q.stalled || q.warn) stalled = true; if (stalled) low = Math.min(low, q.pitch); return { reverse: 1, pitch: d.fbw ? .5 : .9 }; });
  const vMin = e.v; run(e, s, 14, q => ({ gas: 1, pitch: q.stalled || q.warn ? -.4 : clamp((.03 - q.pitch) * 2, -.3, .3), roll: clamp(q.roll * 2, -1, 1) }));
  out(stalled && e.v > stallSpeed(d, 0) * 1.15 && !e.stalled, `${s.name}: stalls and recovers`, `at ${kt(vMin)} kn, then ${kt(e.v)} kn, alt ${e.y.toFixed(0)}`);
  // level top speed
  const t = air(stallSpeed(d, 0) * 2.5, { y: 200 }); run(t, s, 90, q => ({ gas: 1, pitch: clamp((200 - q.y) * .004 + (q.sink || 0) * .03, -.3, .3), assist: false }));
  console.log(`     ${s.name}: level at full power ${kt(t.v)} kn`);
  // an approach and landing: 3 degrees at 1.3 stall with full flap, flare, brakes
  const va = stallSpeed(d, 1) * 1.3, L = air(va, { y: 60, z: -1150, pitch: .02, flap: 1, gearDown: true, throttle: .35, assist: false }); let landed = null, res = null, stop = null;
  for (let tt = 0; tt < 150 && stop === null; tt += 1 / 60) {
    const flare = L.y < (id === 'b727' ? 14 : 7), want = L.onGround ? 0 : flare ? -.6 : -va * Math.tan(3 * Math.PI / 180) - clamp((L.y - Math.max(0, -L.z * Math.tan(3 * Math.PI / 180))) * .1, -2, 2);
    const vsNow = -(L.sink || 0), thr = L.onGround || flare ? 0 : clamp(.4 + (va - L.v) * .08, 0, .9);
    res = planeStep(L, s, { gas: L.throttle < thr - .02 ? 1 : 0, reverse: L.throttle > thr + .02 || L.onGround ? 1 : 0, brake: L.onGround, pitch: L.onGround ? 0 : Math.min(L.pitch > (d.tail - 4) * Math.PI / 180 ? -.1 : .8, clamp((want - vsNow) * .12 - (L.fm?.w[1] || 0) * 1.5, -.5, .8)), roll: clamp(L.roll * 2, -1, 1), assist: false }, 1 / 60, W);
    if (res?.landed) landed = { ...res.landed, z: L.z }; if (res?.crash) break; if (landed && L.v < 3) stop = L.z;
  }
  out(!!landed && !res?.crash && landed.sink < d.sinkMax && stop !== null, `${s.name}: lands and stops`, landed ? `touched ${landed.sink.toFixed(1)} m/s at ${kt(landed.speed)} kn, rolled ${stop !== null ? (stop - landed.z).toFixed(0) : '?'} m ${res?.crash || ''}` : `no touchdown: ${res?.crash || 'still flying at ' + L.y.toFixed(0) + ' m'}`);
  if (id === 'cessna') { const k = air(38, { y: 100, pitch: .1 }); run(k, s, 20, q => ({ gas: 1, pitch: clamp((q.v - 38) * .04 - (q.fm?.w[1] || 0), -.4, .4), roll: clamp(q.roll * 2, -1, 1), assist: false })); const y1 = k.y; run(k, s, 30, q => ({ gas: 1, pitch: clamp((q.v - 38) * .04 - (q.fm?.w[1] || 0), -.4, .4), roll: clamp(q.roll * 2, -1, 1), assist: false })); const fpm = (k.y - y1) / 30 * 196.85; out(fpm > 550 && fpm < 950, 'Cessna: rate of climb near the book 730 ft/min', `${fpm.toFixed(0)} ft/min`);
    const h = air(50, { assist: false }); run(h, s, 1, {}); const v0 = h.v; h.pitch += .15; run(h, s, 90, {}); out(Math.abs(h.v - v0) < 8 && Math.abs(h.pitch) < .2, 'Cessna: hands off, it returns toward its trimmed speed', `${kt(v0)} kn -> ${kt(h.v)} kn after a 9° nudge`); }
  // frame rate independence
  const f1 = air(stallSpeed(d, 0) * 2), f2 = air(stallSpeed(d, 0) * 2); run(f1, s, 5, { roll: .3, pitch: .2 }, 1 / 30); run(f2, s, 5, { roll: .3, pitch: .2 }, 1 / 120);
  out(Math.abs(f1.y - f2.y) < 12 && Math.abs(f1.v - f2.v) < 4, `${s.name}: same at 30 and 120 frames a second`, `Δalt ${(f1.y - f2.y).toFixed(1)} m`);
}
// v110.102: a bank target (inp.hold) is held and a flight-path angle (inp.gamma) is flown, with the assist on or off (the Cessna's mouse and bank hold)
for (const assist of [true, false]) {
  const s = AIRCRAFT.cessna, q = air(50, { assist }); run(q, s, 12, { hold: .4, gas: .7 });
  out(Math.abs(q.roll + .4) < .08, `Cessna: holds a bank target, assist ${assist ? 'on' : 'off'}`, `bank ${deg(-q.roll)}° (target 23°)`);
}
{ const s = AIRCRAFT.cessna, q = air(50, { y: 300 }); run(q, s, 20, { gamma: .04, gas: 1 }); const g = Math.asin(clamp(-q.sink / q.v, -1, 1));
  out(Math.abs(g - .04) < .02, 'Cessna: flies a flight-path target instead of level', `${deg(g)}° (target 2°), alt ${q.y.toFixed(0)}`); }
{ const s = AIRCRAFT.cessna, q = air(50, { y: 400, throttle: 0 }); let stalled = false; const r = run(q, s, 30, x => { stalled ||= x.stalled; return { gamma: .3, reverse: 1 }; });
  out(!stalled && !r?.crash && q.y > 50, 'Cessna: a steep path target at idle power does not stall it', `alt ${q.y.toFixed(0)}, ${kt(q.v)} kn ${r?.crash || ''}`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
