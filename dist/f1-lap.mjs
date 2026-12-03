/* v110.100: the F1 lap timer. The old timer counted a lap as "was halfway, then crossed the line", so jumping between the
 * start and halfway (a reset, a cut through the infield) gave sub-second best laps. A lap now counts only when:
 *   - it starts by driving forward across the line,
 *   - the car's progress round the centre line adds up to the whole lap (every sector, in order, driven forward),
 *   - no single step jumps more than JUMP metres along the track (a reset, a teleport, a cut across a hairpin),
 *   - the car stays within the run-off: more than OFF_HARD metres beyond the kerb, or OFF_SOFT seconds with all of it past
 *     the kerb, invalidates the lap (it is still timed, shown as INVALID, and never saved).
 * Pure JS (the Node test drives it); playcanvas-grove-drive.mjs shows the splits, the delta and the ghost.
 *   const T = lapTimer(track, best); T.step(dt, x, z) -> null | { type: 'start' | 'sector' | 'lap' | 'invalid', ... } */
import { KERB } from './f1-tracks.mjs';
export const SECTORS = 3, JUMP = 30, OFF_HARD = 9, OFF_SOFT = 1.5, GHOST_DT = .1;
export const LAP_KEY = 'slipstream-f1-laps-v2', OLD_LAP_KEY = 'slipstream-f1-laps';
/* the fastest believable lap: an F1 car's average is about 60 m/s at Monza; anything quicker than 90 m/s is not a lap */
export const plausible = (track, t) => Number.isFinite(t) && t > track.L / 90;
/* saved records: the old timer's records are dropped (they could be ~0.6 s); v2 records are kept only if believable */
export function loadLaps(storage, tracks) {
  let laps = {}; try { laps = JSON.parse(storage?.getItem(LAP_KEY)) || {}; } catch {}
  for (const [id, t] of Object.entries(laps)) if (!tracks[id] || !plausible(tracks[id], t)) delete laps[id];
  try { storage?.removeItem(OLD_LAP_KEY); } catch {}
  return laps;
}
export function lapTimer(track, best = null) {
  const L = track.L, edge = track.hw + KERB;
  const st = { running: false, valid: false, t: 0, prog: 0, sector: 0, splits: [], lastS: null, off: 0, reason: null, trace: [], traceT: 0, best };
  const wrap = d => d > L / 2 ? d - L : d < -L / 2 ? d + L : d;
  function begin() { Object.assign(st, { running: true, valid: true, t: 0, prog: 0, sector: 0, splits: [], off: 0, reason: null, trace: [], traceT: 0 }); }
  function invalidate(reason) { if (st.running && st.valid) { st.valid = false; st.reason = reason; return { type: 'invalid', reason }; } return null; }
  /* the time the best lap reached this much progress (for the delta) */
  function bestAt(prog) {
    const tr = st.best?.trace; if (!tr?.length) return null;
    let lo = 0, hi = tr.length - 1; if (prog <= tr[0][1]) return tr[0][0]; if (prog >= tr[hi][1]) return tr[hi][0];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr[m][1] <= prog) lo = m; else hi = m; }
    const a = tr[lo], b = tr[hi], k = (prog - a[1]) / Math.max(1e-6, b[1] - a[1]); return a[0] + (b[0] - a[0]) * k;
  }
  const delta = () => { if (!st.running) return null; const b = bestAt(st.prog); return b === null ? null : st.t - b; };
  return { st, invalidate, bestAt, delta,
    /* a reset or anything that moves the car: the lap in progress cannot count */
    reset() { const e = invalidate('reset'); st.lastS = null; return e; },
    step(dt, x, z, heading = 0) {
      const q = track.nearest(x, z);
      if (!q) { st.lastS = null; return invalidate('off the circuit'); }
      let ev = null;
      if (st.running) { st.t += dt;
        if (q.d > edge + OFF_HARD) ev = invalidate('off the circuit');
        else if (q.d > edge + 1) { st.off += dt; if (st.off > OFF_SOFT) ev = invalidate('track limits'); }
        else st.off = Math.max(0, st.off - dt * .5); }
      if (st.lastS !== null) {
        const ds = wrap(q.s - st.lastS);
        if (Math.abs(ds) > JUMP) ev = invalidate('skipped part of the lap') || ev;
        else {
          const crossed = ds > 0 && st.lastS > L - JUMP * 2 && q.s < JUMP * 2 && st.lastS > q.s;
          if (st.running) st.prog += ds;
          if (crossed) {
            let done = null;
            if (st.running) {
              const whole = st.prog >= L - JUMP * 2 && st.sector >= SECTORS - 1;
              if (st.valid && whole && plausible(track, st.t)) done = { type: 'lap', time: st.t, splits: [...st.splits, st.t - st.splits.reduce((a, b) => a + b, 0)], trace: st.trace };
              else done = { type: 'lap', time: st.t, invalid: true, reason: st.valid ? 'incomplete lap' : st.reason };
            }
            begin(); st.lastS = q.s;
            return done || { type: 'start' };
          }
          if (st.running) {
            const k = Math.floor(st.prog / (L / SECTORS));
            if (k > st.sector && k < SECTORS) { const t0 = st.splits.reduce((a, b) => a + b, 0); st.splits.push(st.t - t0); st.sector = k; ev = ev || { type: 'sector', sector: k, split: st.t - t0, delta: delta() }; }
            st.traceT -= dt; if (st.traceT <= 0 && st.valid) { st.traceT = GHOST_DT; st.trace.push([+st.t.toFixed(2), +st.prog.toFixed(1), +x.toFixed(1), +z.toFixed(1), +heading.toFixed(3)]); }
          }
        }
      }
      st.lastS = q.s;
      return ev;
    } };
}
/* where the ghost is at time t on its lap: [x, z, heading] */
export function ghostAt(trace, t) {
  if (!trace?.length) return null; let lo = 0, hi = trace.length - 1;
  if (t <= trace[0][0]) return trace[0].slice(2); if (t >= trace[hi][0]) return trace[hi].slice(2);
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (trace[m][0] <= t) lo = m; else hi = m; }
  const a = trace[lo], b = trace[hi], k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
  let dh = b[4] - a[4]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  return [a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k, a[4] + dh * k];
}
