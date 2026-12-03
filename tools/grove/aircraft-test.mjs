/* Aircraft (node tools/grove/aircraft-test.mjs): dist/grove-aircraft.mjs.
 *  - every aircraft builds a model, nothing NaN
 *  - the world's rules: a dive is a crash, a roof is a crash (not a landing), taxiing stops at a building
 *  - the flying suit keeps its arcade flight. How the aircraft fly is tested in flight-test.mjs. */
import { AIRCRAFT, buildAircraft, planeStep, flightClass } from '../../dist/grove-aircraft.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(60) + ' ' + info); };
class G { constructor() { this.n = 0; this.bad = 0; this.indices = []; } polygon(p) { this.n++; for (const q of p) if (!q.every(Number.isFinite)) this.bad++; } box(...a) { this.n += 6; if (!a.slice(0, 6).every(Number.isFinite)) this.bad++; } beam(a, b) { this.n += 8; if (![...a, ...b].every(Number.isFinite)) this.bad++; } }
{ const rows = Object.entries(AIRCRAFT).map(([id, s]) => { const m = buildAircraft(G, s); return [id, m.geometry.n, m.geometry.bad]; });
  out(rows.length >= 13 && rows.every(r => r[1] > 80 && !r[2]), 'every aircraft builds a model', rows.map(r => r[0] + ' ' + r[1]).join(', '));
  const gears = Object.entries(AIRCRAFT).map(([id, s]) => [id, buildAircraft(G, s)]).filter(([, m]) => !m.fixedGear);
  out(gears.every(([, m]) => m.gear.n > 20 && m.gearH > 0), 'retracting aircraft have their gear as its own part', gears.map(([id, m]) => id + ' ' + m.gear.n).join(', ')); }
const flat = () => 0, roof = { ground: () => 0, top: (x, z) => z > 50 && z < 90 ? 12 : 0, rough: () => 1 };
{ const s = AIRCRAFT.f16, p = { x: 0, y: 200, z: 0, heading: 0, pitch: -.7, roll: 0, v: 150, throttle: 1, onGround: false, assist: false }; let r = null;
  for (let k = 0; k < 600 && !r; k++) r = planeStep(p, s, { gas: 1, pitch: -.3 }, 1 / 60, flat);
  out(!!r?.crash, 'a dive into the ground crashes', r?.crash); }
{ const s = AIRCRAFT.cessna, p = { x: 0, y: 13, z: 20, heading: 0, pitch: -.04, roll: 0, v: 30, throttle: .2, onGround: false, assist: false }; let r = null;
  for (let k = 0; k < 600 && !r; k++) r = planeStep(p, s, {}, 1 / 60, roof);
  const t = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, v: 0, throttle: 0, onGround: true }; let h = null; for (let k = 0; k < 900 && !h; k++) h = planeStep(t, s, { gas: t.v < 6 ? 1 : 0, reverse: t.v > 8 ? 1 : 0 }, 1 / 60, roof);
  out(r?.crash === 'a building' && !!h?.hit && t.z < 50, 'a roof touch is a crash; taxiing stops at a building', `${r?.crash}; taxi ${h?.hit} at z ${t.z.toFixed(1)} (wall at 50)`); }
{ const s = AIRCRAFT.ironman, p = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, v: 0, throttle: 0, onGround: true }; for (let k = 0; k < 600; k++) planeStep(p, s, { gas: 1, up: p.v > s.rotate && p.pitch < .3 }, 1 / 60, flat);
  out(!p.onGround && p.y > 20 && flightClass(s) === 'suit', 'the flying suit takes off', `${p.y.toFixed(0)} m up`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
