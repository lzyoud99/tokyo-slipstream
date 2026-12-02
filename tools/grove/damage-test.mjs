/* Local damage, panel states, breakdown, fire, explosion and debris (node tools/grove/damage-test.mjs):
 * dist/vehicle-panels.mjs with the real panel split of every garage car (vehicle-models.js). */
import { createRequire } from 'module';
globalThis.window = globalThis; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
createRequire(import.meta.url)('../../dist/vehicle-models.js');
const V = await import('../../dist/playcanvas-vehicles.mjs');
const P = await import('../../dist/vehicle-panels.mjs');
const VM = globalThis.VehicleModels;
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(56) + ' ' + info); };
// 1. every garage car splits into all ten panels, each where it belongs
{ const bad = [];
  for (const id of Object.keys(V.GARAGE)) { const e = V.GARAGE[id]; if (e.bike || id === 'f1' || e.noPanels) continue;   // v110.84: an F1 car has no doors or lids to split into a road car's ten panels
    const model = VM.get(e.model || id, id === 'rennsport' ? null : '#c8d3d2', id === 'rennsport', 2), F = P.panelFrame(model, id === 'rennsport' ? V.RENNSPORT.wheels : V.measureWheels(model), V.cockpitFit(model));
    const cen = {}; for (const f of VM.faces(model)) { if (!f.points || f.fixed) continue; const c = [0, 1, 2].map(k => f.points.reduce((s, p) => s + p[k], 0) / f.points.length * (k === 0 ? -1 : 1)), nn = f.normal || [0, 0, 0], p = P.panelOf(c, [-nn[0], nn[1], nn[2]], F); if (!p) continue; (cen[p] ??= [0, 0, 0, 0]); for (let k = 0; k < 3; k++) cen[p][k] += c[k]; cen[p][3]++; }
    const z = p => cen[p] ? cen[p][2] / cen[p][3] : NaN, x = p => cen[p] ? cen[p][0] / cen[p][3] : NaN;
    const ok = P.PANELS.every(p => cen[p]) && z('bumperF') > z('hood') - .5 && z('hood') > z('doorL') && z('doorL') > z('lidR') && z('lidR') > z('bumperR') - .5 && x('doorL') > .3 && x('doorR') < -.3 && x('fenderFL') > .3 && x('fenderRR') < -.3;
    if (!ok) bad.push(id); }
  out(bad.length === 0, 'every car: ten panels, front to back, left and right', bad.length ? 'wrong: ' + bad.join(', ') : '19 cars'); }
const cents = { bumperF: [0, .5, 2.1], hood: [0, .9, 1.4], fenderFL: [.85, .7, 1.4], fenderFR: [-.85, .7, 1.4], doorL: [.9, .7, .1], doorR: [-.9, .7, .1], fenderRL: [.85, .7, -1.2], fenderRR: [-.85, .7, -1.2], lidR: [0, .95, -1.6], bumperR: [0, .5, -2.1] };
const corners = [[.85, 1.4], [-.85, 1.4], [.85, -1.2], [-.85, -1.2]];
// 2. a parking scrape only scrapes the paint
{ const D = P.makeDamage('civic', cents); P.applyHit(D, .9, .2, 1800, corners); out(D.panels.doorL.state === 'scraped' && D.engine === 1 && Object.values(D.panels).filter(p => p.state !== 'ok').length === 1, 'parking scrape (1.8 kN s) on the left door', `door ${D.panels.doorL.state} · engine ${D.engine}`); }
// 3. a front hit damages the front: bumper, hood, maybe a fender; the doors and rear are untouched
{ const D = P.makeDamage('civic', cents); P.applyHit(D, .2, 2.1, 22000, corners); const front = ['bumperF', 'hood'].map(p => D.panels[p].state), rear = ['lidR', 'bumperR', 'doorL', 'doorR'].map(p => D.panels[p].state);
  out(D.panels.bumperF.state !== 'ok' && D.panels.bumperF.state !== 'loose' && D.panels.bumperF.state !== 'off' && rear.every(s => s === 'ok') && D.engine < 1, 'front hit (22 kN s, ~50 km/h): bumper marked but on, rear untouched', `front ${front.join('/')} · rear ${rear.join('/')} · engine ${(D.engine * 100).toFixed(0)}%`); }
// 4. a side hit at the right door
{ const D = P.makeDamage('civic', cents); P.applyHit(D, -1, .1, 20000, corners); out(D.panels.doorR.state !== 'ok' && D.panels.doorL.state === 'ok' && D.panels.bumperF.state === 'ok', 'side hit: the right door, not the left', `right ${D.panels.doorR.state} · left ${D.panels.doorL.state}`); }
// 5. escalation: a bumper goes dented -> loose -> off only over repeated heavy (~80 km/h) hits; it stays off
{ const D = P.makeDamage('civic', cents), seen = []; for (let i = 0; i < 6; i++) { P.applyHit(D, 0, 2.1, 30000, corners); seen.push(D.panels.bumperF.state); }
  out(seen.includes('dented') && seen.includes('loose') && seen.at(-1) === 'off' && seen[0] === 'dented' && seen.indexOf('off') >= 2, 'repeated heavy front hits: dented, loose, torn off', seen.join(' > ')); }
// 6. breakdown: the engine dies, the car can only coast; a front-engine car is hurt by front hits, a rear-engine car by rear hits
{ const D = P.makeDamage('mustang', cents); let ev = []; for (let i = 0; i < 6; i++) ev = ev.concat(P.applyHit(D, 0, 2.1, 20000, corners)); const fx = P.damageEffects(D);
  out(D.stalled && fx.power === 0 && ev.some(e => e.kind === 'stall'), 'front-engine car: front hits kill the engine (coasts)', `engine ${D.engine} · power ${fx.power}`);
  const R = P.makeDamage('porsche', cents); for (let i = 0; i < 6; i++) P.applyHit(R, 0, 2.1, 20000, corners); out(R.engine > .5, 'rear-engine 911: the same front hits spare its engine', `engine ${(R.engine * 100).toFixed(0)}%`); }
// 7. fire then a catastrophic wreck (rare: only a dead engine hit hard, or a fire left burning)
{ const D = P.makeDamage('civic', cents); for (let i = 0; i < 6; i++) P.applyHit(D, 0, 2.1, 20000, corners);
  const ev1 = P.applyHit(D, 0, 2.1, 30000, corners); let boom = false; for (let t = 0; t < 16; t += .1) if (P.tickDamage(D, .1).some(e => e.kind === 'explode')) boom = true;
  out(ev1.some(e => e.kind === 'fire') && boom && D.destroyed && P.damageEffects(D).dead, 'dead engine hit again: fire, then it explodes', `fire ${ev1.some(e => e.kind === 'fire')} · destroyed ${D.destroyed}`);
  const H = P.makeDamage('civic', cents); P.applyHit(H, 0, 2.1, 90000, corners); out(!H.destroyed, 'one huge hit on a healthy car does not explode it', `engine ${(H.engine * 100).toFixed(0)}% · destroyed ${H.destroyed}`); }
// 8. suspension damage pulls the steering and costs grip
{ const D = P.makeDamage('civic', cents); for (let i = 0; i < 3; i++) P.applyHit(D, .85, 1.5, 20000, corners); const fx = P.damageEffects(D);
  out(D.susp[0] < .3 && fx.grip < .9 && fx.pull > 0, 'front-left corner hits: bent suspension, pulls left, less grip', `FL ${(D.susp[0] * 100).toFixed(0)}% · grip ${fx.grip.toFixed(2)} · pull ${fx.pull.toFixed(3)}`); }
// 9. debris flies, bounces, slides and settles on the ground, and walls stop it
{ const d = P.makeDebris([0, 1, 0], [12, 3, 0], [1.2, .08, 1]); let maxY = 0; for (let t = 0; t < 8; t += 1 / 60) { P.stepDebris(d, 1 / 60, { solid: x => x > 9 }); maxY = Math.max(maxY, d.p[1]); }
  out(d.settled && d.p[0] < 9 && Math.abs(d.p[1] - .05) < .02 && maxY > 1.2, 'debris: tumbles, lands, slides, stops at a wall, settles', `x ${d.p[0].toFixed(2)} m · y ${d.p[1].toFixed(3)} · settled ${d.settled}`); }
process.exitCode = fail ? 1 : 0;
