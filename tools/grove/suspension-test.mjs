/* Independent-wheel suspension and weight transfer (node tools/grove/suspension-test.mjs): dist/vehicle-suspension.mjs. */
import { makeSuspension, stepSuspension, CHASSIS } from '../../dist/vehicle-suspension.mjs';
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(52) + ' ' + info); };
const car = (cls, mass = 1450) => makeSuspension({ mass, cls, corners: [[.8, 1.3], [-.8, 1.3], [.8, -1.3], [-.8, -1.3]] });   // FL FR RL RR (+x = left)
const run = (S, secs, inp, each) => { for (let t = 0; t < secs; t += 1 / 60) { stepSuspension(S, { x: 0, z: 0, heading: 0, ...(typeof inp === 'function' ? inp(t) : inp) }, 1 / 60); each?.(S, t); } return S; };
const deg = r => (r * 57.3).toFixed(2), N = v => (v / 1000).toFixed(2) + ' kN';
// 1. at rest it settles level, each corner carrying a quarter of the weight
{ const S = run(car('road'), 3, {}); out(Math.abs(S.h) < .002 && Math.abs(S.p) < .001 && Math.abs(S.r) < .001 && S.load.every(l => Math.abs(l - 1450 * 9.81 / 4) < 60), 'settles level at rest', `heave ${(S.h * 1000).toFixed(1)} mm · loads ${S.load.map(N).join(' / ')}`); }
// 2. braking dives the nose and loads the front; acceleration squats the tail
{ const S = run(car('road'), 2, { long: -9 }); out(S.p > .01 && S.load[0] > S.load[2] * 1.3, 'braking at 0.9 g: nose dives, front loaded', `pitch ${deg(S.p)}° · front ${N(S.load[0])} rear ${N(S.load[2])}`);
  const A = run(car('road'), 2, { long: 5 }); out(A.p < -.005 && A.load[2] > A.load[0], 'accelerating: tail squats, rear loaded', `pitch ${deg(A.p)}° · front ${N(A.load[0])} rear ${N(A.load[2])}`); }
// 3. cornering rolls the body outward and loads the outside wheels; the SUV rolls more than the track car
{ const R = cls => run(car(cls), 2, { lat: 8 });     // turning left: the outside is the right (-x)
  const road = R('road'), suv = R('suv'), track = R('track');
  out(road.r > .01 && road.load[1] > road.load[0] * 1.4, 'left turn at 0.8 g: rolls right, outside wheels loaded', `roll ${deg(road.r)}° · right ${N(road.load[1])} left ${N(road.load[0])}`);
  out(suv.r > road.r && road.r > track.r, 'roll: SUV > road car > Rennsport-class', `${deg(suv.r)}° > ${deg(road.r)}° > ${deg(track.r)}°`); }
// 4. one side up a 0.13 m kerb: those wheels rise, the body tips and settles, nothing goes through
{ const S = car('road'); run(S, 1, {}); let maxR = 0; run(S, 2, { heightAt: (x) => x > 0 ? .13 : 0 }, s => { maxR = Math.max(maxR, Math.abs(s.r)); });
  out(Math.abs(S.wheelY[0] - .13) < .005 && Math.abs(S.wheelY[1]) < .005 && S.r > .02 && S.h > .04, 'left wheels on a kerb: wheels follow it, body tips (left up)', `wheels ${S.wheelY.map(v => v.toFixed(3)).join(' ')} m · roll ${deg(S.r)}° · heave ${(S.h * 1000).toFixed(0)} mm`); }
// 5. a step in the road taken at speed: the wheel follows, the damper settles it within a second (no ringing)
{ const S = car('road'); run(S, 1, {}); const hs = []; run(S, 2, t => ({ heightAt: (x, z) => t > .2 ? .06 : 0 }), (s, t) => hs.push([t, s.h]));
  const late = hs.filter(([t]) => t > 1.4).map(([, h]) => h), spread = Math.max(...late) - Math.min(...late);
  out(spread < .002 && Math.abs(late.at(-1) - .06) < .004, 'a 6 cm step: settles within ~1 s, no ringing', `heave ${(late.at(-1) * 1000).toFixed(0)} mm · last 0.6 s spread ${(spread * 1000).toFixed(1)} mm`); }
// 6. a wheel over a drop leaves the ground and carries no load
{ const S = car('road'); run(S, 1, {}); run(S, .5, { heightAt: (x, z) => x > 0 && z > 0 ? -.4 : 0 });
  out(S.load[0] === 0 && S.contact === 3, 'front-left over a 0.4 m drop: wheel unloaded', `loads ${S.load.map(N).join(' / ')} · wheels down ${S.contact}`); }
// 7. landing from the jets at 2.8 m/s: the springs compress, a stiff car bottoms out, then it settles level
{ for (const cls of ['track', 'truck']) { const S = car(cls); run(S, .5, {}); let minH = 0, bott = 0; const track = s => { minH = Math.min(minH, s.h); bott = Math.max(bott, s.bottomed); };
    run(S, 1, t => ({ base: 2 - t * 2.8 > 0 ? 2 - t * 2.8 : 0, flying: 2 - t * 2.8 > 0 }), track); run(S, 1.5, {}, track);
    out(minH < -.03 && Math.abs(S.h) < .005, `${cls}: lands at 2.8 m/s, compresses and settles`, `deepest ${(minH * 1000).toFixed(0)} mm · bump-stop ${(bott * 1000).toFixed(0)} mm · ends ${(S.h * 1000).toFixed(1)} mm`); } }
// 8. airborne: no wheel loads while carried by the jets
{ const S = car('sport'); run(S, .5, {}); run(S, .5, { base: 3, flying: true }); out(S.airborne && S.load.every(l => l === 0), 'carried by the jets: wheels hang unloaded', `contacts ${S.contact}`); }
process.exitCode = fail ? 1 : 0;
