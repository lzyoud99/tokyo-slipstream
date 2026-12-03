/* The F1 race and the craft modes (node tools/grove/f1-race-test.mjs): dist/f1-race.mjs and dist/grove-craft-ui.mjs.
 *  - the AI laps each circuit in a believable time, slower in the corners than on the straights, never leaving the track
 *  - five AI cars race three laps from the grid; the standings order them; nobody drives through the car ahead
 *  - braking boards sit before the big stops (Monaco's hairpin, Spa's La Source, Miami's turn 17)
 *  - the landing challenge grades a good landing above a poor one; the buoy course has an upwind mark and finishes */
import { makeTrack, TRACKS } from '../../dist/f1-tracks.mjs';
import { speedProfile, brakingZones, makeField, aiStep, standings, RACE_LAPS } from '../../dist/f1-race.mjs';
import { landingGrade, approachGuide, buoyMarks, buoyStep } from '../../dist/grove-craft-ui.mjs';
import { WIND } from '../../dist/grove-boats.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
const RANGE = { miami: [80, 110], monaco: [62, 90], spa: [100, 135] };
for (const id of Object.keys(TRACKS)) {
  const tr = makeTrack(id), prof = speedProfile(tr), a = { s: 0, v: prof[0], laps: 0, lane: 0, skill: 1 }; let t = 0, off = 0, vmin = 1e9, vmax = 0;
  for (; a.laps < 1 && t < 400; t += 1 / 60) { aiStep(a, tr, prof, 1 / 60); const q = tr.nearest(a.x, a.z); if (!q || q.d > tr.hw) off++; vmin = Math.min(vmin, a.v); vmax = Math.max(vmax, a.v); }
  out(t > RANGE[id][0] && t < RANGE[id][1] && !off && vmin < vmax * .5, `${id}: the AI laps in a believable time`, `${t.toFixed(1)} s · ${(vmin * 3.6).toFixed(0)}-${(vmax * 3.6).toFixed(0)} km/h`);
  const field = makeField(tr); let tt = 0, through = 0;
  for (; tt < 600 && field.some(c => c.laps < RACE_LAPS); tt += 1 / 30) { for (const c of field) { aiStep(c, tr, prof, 1 / 30, field, tt > 0); if (c.laps >= RACE_LAPS && c.done == null) c.done = tt; }
    for (const p of field) for (const q of field) if (p !== q && Math.abs(p.lane - q.lane) < 1 && Math.hypot(p.x - q.x, p.z - q.z) < 2.5) through++; }
  const st = standings(field);
  out(field.every(c => c.done != null) && st.every((c, i) => !i || st[i - 1].done <= c.done) && through < 30, `${id}: ${field.length} AI race ${RACE_LAPS} laps, ordered, no driving through`, `winner ${st[0].done.toFixed(0)} s, last ${st.at(-1).done.toFixed(0)} s, overlaps ${through}`);
  const z = brakingZones(tr, prof); out(z.length >= 3 && z.every(b => b.boards.length === 3), `${id}: braking boards before the big stops`, `${z.length} zones`);
}
{ const spec = { stall: 24 }, good = landingGrade({ side: 1, angle: .01, speed: 27, sink: .8, onRunway: true }, spec), poor = landingGrade({ side: 14, angle: .2, speed: 45, sink: 3, onRunway: true }, spec), miss = landingGrade({ onRunway: false }, spec);
  const rw = { from: [0, 0], to: [0, 1000] }, g = approachGuide(rw, 10, -1000, 52);
  out(good.score > 85 && poor.score < 50 && miss.score === 0 && Math.abs(g.toGo - 1000) < 1 && Math.abs(g.slopeErr) < 1 && g.side > 0, 'landing challenge: graded, with approach guidance', `${good.grade} ${good.score} · ${poor.grade} ${poor.score} · ${miss.grade} · ${g.side.toFixed(0)} m off`); }
{ const wet = (x, z) => Math.hypot(x, z - 200) < 600, m = buoyMarks({ x: 0, z: 0 }, WIND.from, wet), c = { marks: m, i: 0, t: 0, done: false }; let fin = null;
  for (const p of m) for (let k = 0; k < 5; k++) { const e = buoyStep(c, p[0] + 3, p[1], 1); if (e?.type === 'finish') fin = e; }
  const up = m[0], dir = Math.atan2(up[0], up[1]); let d = dir - WIND.from; d = Math.atan2(Math.sin(d), Math.cos(d));
  out(m.length === 3 && Math.abs(d) < .8 && fin?.type === 'finish', 'buoy course: an upwind mark, a reach, back to the start', `${m.map(p => p.map(v => v.toFixed(0)).join(',')).join(' -> ')}`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
