/* Boats (node tools/grove/boats-test.mjs): dist/grove-boats.mjs.
 *  - every boat in the roster builds a model (with a hull, deck and its own fittings) and nothing is NaN
 *  - on open water a boat reaches close to its top speed, planes, turns, and slows when you let go
 *  - land is solid: driving at a shore stops the boat at the water's edge, not on the land
 *  - fishing: cast, a bite, land the fish; reeling in early loses it; a bite left too long gets away */
import { BOATS, buildBoat, boatStep, fishPress, fishTick, WIND, sailState, sheetFor, windAngle } from '../../dist/grove-boats.mjs';
import { buildDolphin, dolphinPose, buildWakeboarder, towTarget, wakeStep } from '../../dist/grove-water-fun.mjs';   // v110.96
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
class G { constructor() { this.n = 0; this.bad = 0; } polygon(p) { this.n++; for (const q of p) if (!q.every(Number.isFinite)) this.bad++; } box(...a) { this.n += 6; if (!a.slice(0, 6).every(Number.isFinite)) this.bad++; } beam(a, b) { this.n += 8; if (![...a, ...b].every(Number.isFinite)) this.bad++; } }
{ const rows = Object.entries(BOATS).map(([id, s]) => { const m = buildBoat(G, s); return [id, m.geometry.n, m.geometry.bad]; });
  out(rows.length >= 14 && rows.every(r => r[1] > 60 && !r[2]), 'every boat builds a model', rows.map(r => r[0] + ' ' + r[1]).join(', ')); }
const sea = () => true;
for (const id of ['regulator41', 'speedboat']) {
  const s = BOATS[id], b = { x: 0, z: 0, heading: 0, u: 0, v: 0, yaw: 0, plane: 0, t: 0 };
  for (let k = 0; k < 60 * 40; k++) boatStep(b, s, { gas: 1 }, 1 / 60, sea);
  const top = b.u, planed = b.plane;
  for (let k = 0; k < 60 * 4; k++) boatStep(b, s, { gas: 1, steer: 1 }, 1 / 60, sea);
  const turned = Math.abs(b.heading);
  for (let k = 0; k < 60 * 20; k++) boatStep(b, s, {}, 1 / 60, sea);
  out(top > s.top * .85 && top < s.top * 1.05 && turned > .5 && b.u < top * .35 && (s.type === 'sail' || planed > .9), `${s.name}: speed, planing, turning, coasting`,
    `${(top * 1.944).toFixed(0)} kn of ${(s.top * 1.944).toFixed(0)}, plane ${planed.toFixed(2)}, turned ${(turned * 57.3).toFixed(0)}°, coasted to ${(b.u * 1.944).toFixed(0)} kn`);
}
{ const s = BOATS.regulator28, b = { x: 0, z: 0, heading: 0, u: 0, v: 0, yaw: 0, plane: 0, t: 0 }, shore = 120, wet = (x, z) => z < shore; let hit = 0;
  for (let k = 0; k < 60 * 30; k++) hit = Math.max(hit, boatStep(b, s, { gas: 1 }, 1 / 60, wet));
  out(hit > 0 && b.z + s.L / 2 < shore + .01 && b.z > shore - s.L, 'land is solid: the bow stops at the water\'s edge', `bow at ${(b.z + s.L / 2).toFixed(2)} m, shore ${shore} m, hit at ${(hit * 1.944).toFixed(0)} kn`); }
{ const f = { state: 'idle' }, seq = [.0, .0, .5]; let i = 0; const rnd = () => seq[i++ % seq.length];
  const a = fishPress(f, rnd); let bite = null; for (let k = 0; k < 600 && !bite; k++) bite = fishTick(f, 1 / 60);
  const caught = fishPress(f, rnd), early = (fishPress(f, rnd), fishPress(f, rnd));
  fishPress(f, rnd); let gone = null; for (let k = 0; k < 60 * 12 && gone !== 'It got away'; k++) gone = fishTick(f, 1 / 60) || gone;
  out(/Line out/.test(a) && /Fish on/.test(bite || '') && /lb/.test(caught) && /too early/.test(early) && gone === 'It got away', 'fishing: cast, bite, catch; too early; got away', caught); }
// v110.100 (QA: "all three sailboats accelerate and plane on throttle alone"): sailing needs the wind. Head to wind the boat
// stalls whatever you press; on a reach with the sheet trimmed it sails; badly trimmed it is slower; it never planes; a tack
// with speed on carries the bow through the wind onto the other tack
for (const id of ['laser', 'c420', 'melges24']) {
  const s = BOATS[id], run = (heading, sheetIn, t = 30, b0 = {}) => { const b = { x: 0, z: 0, heading, u: 0, v: 0, yaw: 0, plane: 0, t: 0, sheet: .5, ...b0 }; for (let k = 0; k < 60 * t; k++) { const want = sheetFor(windAngle(b.heading).a); boatStep(b, s, sheetIn === 'auto' ? { gas: b.sheet > want + .02 ? 1 : 0, reverse: b.sheet < want - .02 ? 1 : 0 } : { gas: sheetIn }, 1 / 60, sea); } return b; };
  const irons = run(WIND.from, 1), reach = run(WIND.from + Math.PI / 2, 'auto'), bad = run(WIND.from + Math.PI / 2, 1);
  const tk = { x: 0, z: 0, heading: WIND.from + 1.0, u: s.top * .8, v: 0, yaw: 0, plane: 0, t: 0, sheet: .2 }; for (let k = 0; k < 60 * 6; k++) boatStep(tk, s, { steer: 1 }, 1 / 60, sea);
  const st = sailState(tk), before = sailState({ heading: WIND.from + 1.0, sheet: .2 });
  out(irons.u < .5 && irons.u > -1.2 && reach.u < s.top * 1.1 && reach.u > s.top * .6 && bad.u < reach.u * .75 && reach.plane < .01 && st.side !== before.side && /irons/.test(sailState({ heading: WIND.from, sheet: .5 }).point),
    `${s.name}: sails by the wind, not the throttle; tacks`, `in irons ${(irons.u * 1.944).toFixed(1)} kn · reach ${(reach.u * 1.944).toFixed(1)} kn trimmed, ${(bad.u * 1.944).toFixed(1)} kn sheeted hard · ${before.tack} -> ${st.tack}`); }
// v110.96: dolphins leap beside the boat part of the time; a towed rider sits behind the car out to the water side; let go,
// the rider glides on, carves, slows and sinks, and stops at a shore
{
  const models = [buildDolphin(G), buildWakeboarder(G)], up = [];
  for (let i = 0; i < 3; i++) { let out1 = 0; for (let k = 0; k < 600; k++) if (dolphinPose(k / 60, i, 10).y > 0) out1++; up.push(out1 / 600); }
  out(models.every(m => m.n > 10 && !m.bad) && up.every(f => f > .15 && f < .5), 'dolphins: a model each; out of the water part of the time', up.map(f => (f * 100).toFixed(0) + '%').join(' '));
  const car = { x: 0, z: 0, heading: 0 }, [tx, tz] = towTarget(car, 1), [ux, uz] = towTarget(car, -1);
  const w = { x: 0, z: 0, heading: 0, u: 15, t: 0 }; let r = null, k = 0; for (; k < 60 * 40 && !r; k++) r = wakeStep(w, { steer: k < 120 ? 1 : 0 }, 1 / 60, () => true);
  const s = { x: 0, z: 0, heading: 0, u: 12, t: 0 }; let r2 = null; for (let j = 0; j < 600 && !r2; j++) r2 = wakeStep(s, {}, 1 / 60, (x, z) => z < 20);
  out(tz < 0 && uz < 0 && Math.sign(tx) === -Math.sign(ux) && r === 'sink' && k / 60 > 6 && Math.abs(w.heading) > .3 && r2 === 'shore' && s.z < 20,
    'wakeboard: towed behind and to the side; glides, carves and sinks; stops at a shore', `towed at ${tx.toFixed(1)}, ${tz.toFixed(1)} · glided ${(k / 60).toFixed(1)} s, carved ${(w.heading * 57.3).toFixed(0)}° · ${r2} at z ${s.z.toFixed(1)}`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
