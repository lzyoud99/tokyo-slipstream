/* Aircraft (node tools/grove/aircraft-test.mjs): dist/grove-aircraft.mjs.
 *  - every aircraft builds a model, nothing NaN
 *  - from a standstill each one lifts off within Miami International's longest runway (573 m, starting 25 m in)
 *  - in the air: it climbs, a bank turns it, it levels, and a hard dive into the ground is a crash
 *  - a gentle approach lands; below the stall speed the nose drops */
import { AIRCRAFT, buildAircraft, planeStep } from '../../dist/grove-aircraft.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(60) + ' ' + info); };
class G { constructor() { this.n = 0; this.bad = 0; this.indices = []; } polygon(p) { this.n++; for (const q of p) if (!q.every(Number.isFinite)) this.bad++; } box(...a) { this.n += 6; if (!a.slice(0, 6).every(Number.isFinite)) this.bad++; } beam(a, b) { this.n += 8; if (![...a, ...b].every(Number.isFinite)) this.bad++; } }
{ const rows = Object.entries(AIRCRAFT).map(([id, s]) => { const m = buildAircraft(G, s); return [id, m.geometry.n, m.geometry.bad]; });
  out(rows.length >= 13 && rows.every(r => r[1] > 80 && !r[2]), 'every aircraft builds a model', rows.map(r => r[0] + ' ' + r[1]).join(', '));
  const gears = Object.entries(AIRCRAFT).map(([id, s]) => [id, buildAircraft(G, s)]).filter(([, m]) => !m.fixedGear);
  out(gears.every(([, m]) => m.gear.n > 20 && m.gearH > 0), 'retracting aircraft have their gear as its own part', gears.map(([id, m]) => id + ' ' + m.gear.n).join(', ')); }
const flat = () => 0;
for (const [id, s] of Object.entries(AIRCRAFT)) {
  const p = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, v: 0, throttle: 0, onGround: true }; let lift = null;
  for (let k = 0; k < 60 * 40 && lift === null; k++) { planeStep(p, s, { gas: 1, up: p.v > s.rotate }, 1 / 60, flat); if (!p.onGround) lift = p.z; }
  let crash = null; for (let k = 0; k < 60 * 8 && !crash; k++) crash = planeStep(p, s, { gas: 1, up: p.pitch < .2 }, 1 / 60, flat);
  const alt = p.y, h0 = p.heading; for (let k = 0; k < 60 * 4; k++) planeStep(p, s, { gas: 1, steer: p.roll > -.5 ? 1 : 0, down: p.pitch > .05 }, 1 / 60, flat);
  out(lift !== null && lift < 548 && alt > 30 && !crash && Math.abs(p.heading - h0) > .3, `${s.name}: takes off, climbs and turns`, `lift-off at ${lift?.toFixed(0)} m, ${alt.toFixed(0)} m up after 8 s, turned ${((p.heading - h0) * 57.3).toFixed(0)}°`);
}
{ const s = AIRCRAFT.f16, p = { x: 0, y: 200, z: 0, heading: 0, pitch: -.9, roll: 0, v: 150, throttle: 1, onGround: false }; let r = null;
  for (let k = 0; k < 60 * 20 && !r; k++) r = planeStep(p, s, { gas: 1, down: true }, 1 / 60, flat);
  const c = { x: 0, y: 40, z: 0, heading: 0, pitch: -.05, roll: 0, v: 80, throttle: .08, onGround: false }; let land = null;
  for (let k = 0; k < 60 * 30 && !c.onGround && !land; k++) land = planeStep(c, s, {}, 1 / 60, flat);
  const st = { x: 0, y: 500, z: 0, heading: 0, pitch: .3, roll: 0, v: 30, throttle: 0, onGround: false }; for (let k = 0; k < 60 * 3; k++) planeStep(st, s, {}, 1 / 60, flat);
  out(!!r?.crash && c.onGround && !land && st.pitch < .1, 'a dive into the ground crashes; a gentle approach lands; a stall drops the nose', `${r?.crash}; landed ${c.onGround}; nose ${(st.pitch * 57.3).toFixed(0)}° after the stall`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
