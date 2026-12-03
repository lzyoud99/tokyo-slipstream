/* F1 lap validation (node tools/grove/f1-lap-test.mjs): dist/f1-lap.mjs on all three circuits.
 *  - a full lap driven along the racing line counts, with three sector splits adding up to the lap time
 *  - jumping between the line and halfway (the old 0.6 s exploit), a reset mid-lap, a cut across the infield, reversing
 *    over the line, and a long run outside the kerbs never give a saved lap
 *  - old records are dropped; implausible v2 records too; the ghost trace replays the lap */
import { makeTrack, TRACKS } from '../../dist/f1-tracks.mjs';
import { lapTimer, loadLaps, ghostAt, LAP_KEY, OLD_LAP_KEY } from '../../dist/f1-lap.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
const dt = 1 / 60;
for (const id of Object.keys(TRACKS)) {
  const tr = makeTrack(id), at = s => { const i = Math.floor(((s % tr.L) + tr.L) % tr.L / 2) % tr.n; return tr.c[i]; };
  const drive = (T, s0, s1, v = 55, off = 0) => { const evs = []; for (let s = s0; s < s1; s += v * dt) { const p = at(s), h = tr.head[Math.floor(((s % tr.L) + tr.L) % tr.L / 2) % tr.n]; const e = T.step(dt, p[0] + Math.cos(h) * off, p[1] - Math.sin(h) * off, h); if (e) evs.push(e); } return evs; };
  // a clean lap: from the grid, across the line, all the way round and across again
  { const T = lapTimer(tr); const ev = drive(T, tr.L - 40, 2 * tr.L + 20); const lap = ev.find(e => e.type === 'lap');
    out(!!lap && !lap.invalid && Math.abs(lap.time - tr.L / 55) < 1.5 && lap.splits.length === 3 && Math.abs(lap.splits.reduce((a, b) => a + b) - lap.time) < .01,
      `${id}: a full lap counts, with 3 splits`, lap ? `${lap.time.toFixed(1)} s (${lap.splits.map(v => v.toFixed(1)).join(' / ')})` : 'no lap');
    const g = ghostAt(lap?.trace, lap.time / 2), m = at(tr.L / 2 + 0);
    out(!!g && Math.hypot(g[0] - m[0], g[1] - m[1]) < 40, `${id}: the ghost is halfway round at half time`, g ? `${Math.hypot(g[0] - m[0], g[1] - m[1]).toFixed(1)} m off` : '');
    // the delta against that lap: 10 % slower shows a positive delta
    const T2 = lapTimer(tr, { time: lap.time, trace: lap.trace }); drive(T2, tr.L - 40, tr.L + tr.L * .5, 50); const d = T2.delta();
    out(d > 0 && Math.abs(d - (tr.L * .5 / 50 - tr.L * .5 / 55)) < 1.5, `${id}: the delta to the best lap`, `+${d?.toFixed(2)} s at halfway`); }
  // the old exploit: start line, halfway, start line
  { const T = lapTimer(tr); const ev = []; for (const s of [tr.L - 10, 5, 15, tr.L / 2, tr.L / 2 + 5, tr.L - 10, 5, 10]) { const p = at(s); const e = T.step(dt, p[0], p[1]); if (e) ev.push(e); }
    out(!ev.some(e => e.type === 'lap' && !e.invalid), `${id}: start -> halfway -> start is not a lap`, ev.map(e => e.type + (e.invalid ? '(invalid)' : '')).join(',')); }
  // a reset halfway round
  { const T = lapTimer(tr); drive(T, tr.L - 40, tr.L + tr.L * .4); T.reset(); const ev = drive(T, tr.L * .4, tr.L + 20);
    out(!ev.some(e => e.type === 'lap' && !e.invalid), `${id}: a reset mid-lap is never saved`, ev.map(e => e.type + (e.invalid ? `(${e.reason})` : '')).join(',')); }
  // a cut: skip 300 m of track in one jump
  { const T = lapTimer(tr); drive(T, tr.L - 40, tr.L + 1000); const ev = drive(T, 1300, tr.L + 20);
    out(!ev.some(e => e.type === 'lap' && !e.invalid), `${id}: a 300 m shortcut is never saved`, ev.map(e => e.type + (e.invalid ? `(${e.reason})` : '')).join(',')); }
  // reversing back over the line and forward again does not start a lap twice / count
  { const T = lapTimer(tr); drive(T, tr.L - 40, tr.L + 60); const back = []; for (let s = tr.L + 60; s > tr.L - 60; s -= 10 * dt) { const p = at(s); const e = T.step(dt, p[0], p[1]); if (e) back.push(e); } const ev = drive(T, tr.L - 60, tr.L + 40);
    out(!ev.concat(back).some(e => e.type === 'lap' && !e.invalid), `${id}: reversing over the line is not a lap`); }
  // a whole lap with the car 3 m past the kerb (track limits)
  { const T = lapTimer(tr); drive(T, tr.L - 40, tr.L + 20); const ev = drive(T, 20, tr.L + 20, 55, tr.hw + 1.4 + 3);
    out(ev.some(e => e.type === 'invalid') && !ev.some(e => e.type === 'lap' && !e.invalid), `${id}: a lap outside the kerbs is invalid`, ev.filter(e => e.reason).map(e => e.reason)[0] || ''); }
}
{ const mem = new Map([[OLD_LAP_KEY, JSON.stringify({ miami: .6, spa: .61 })], [LAP_KEY, JSON.stringify({ miami: .6, monaco: 75.2 })]]);
  const store = { getItem: k => mem.get(k) ?? null, removeItem: k => mem.delete(k) }; const tracks = Object.fromEntries(Object.keys(TRACKS).map(k => [k, makeTrack(k)]));
  const laps = loadLaps(store, tracks);
  out(!mem.has(OLD_LAP_KEY) && !laps.miami && laps.monaco === 75.2 && !laps.spa, 'old and implausible records are cleared', JSON.stringify(laps)); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
