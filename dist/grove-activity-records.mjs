/* Paid activities in the Grove (Codex's activity system, joined to Claude's Bayshore Precision course).
 *
 * This keeps the one activity in progress and the saved results, and works out the pay. The course, its gates,
 * penalties and medals are grove-activities.mjs; the page joins the two (playcanvas-grove-drive.mjs). */
const KEY = 'slipstream-grove-activity-results-v1';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/* The pay was set for Codex's 95 s pilot course. A shorter course pays in proportion to its reference time, so
 * quick repeat runs earn no more per second. */
export const PILOT_SECONDS = 95;
/* An attempt (including the wait in the start box) ends after this long, so a borrowed car always goes back. */
export const ATTEMPT_LIMIT = 180;

/* seconds: the run's score (time with penalties and the stop bonus); par: the tier's silver time; reference: the
 * course's reference time (rookie silver) */
export function precisionPayout(seconds, par, contacts, passes = 0, reference = PILOT_SECONDS) {
  const pay = n => Math.round(n * reference / PILOT_SECONDS / 10) * 10;
  const time = pay(clamp(200 * (2 - seconds / par), 0, 200));
  const clean = pay(Math.max(0, 250 - 50 * contacts));
  const flow = pay(contacts ? 0 : Math.min(100, passes * 25));
  const base = pay(600);
  return { base, time, clean, flow, payout: base + time + clean + flow };
}

export function createGroveActivities(storage) {
  let current = null, result = null, history = [];
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (Array.isArray(saved)) history = saved.filter(x => x && typeof x.reason === 'string').slice(-30);
  } catch {}
  function record(status, reason, amounts = {}) {
    if (!current) return null;
    result = { type: current.type, id: current.id, status, reason, elapsed: Math.round(current.elapsed), ...amounts };
    current = null;
    history.push(result);
    history = history.slice(-30);
    try { storage.setItem(KEY, JSON.stringify(history)); } catch {}
    return result;
  }
  return {
    get current() { return current; },
    get result() { return result; },               // the latest result from this visit
    get history() { return [...history]; },
    startPrecision(id, { loaner = false } = {}) {
      if (current) return false;
      current = { type: 'precision', id, loaner, elapsed: 0, passes: 0 };
      return true;
    },
    /* run: the course's result (score, contacts, medal, faults); par and reference as in precisionPayout */
    finishPrecision(run, par, reference) {
      if (current?.type !== 'precision') return null;
      const extra = { tier: run.tier, score: run.score, medal: run.medal || null };
      if (run.faults.some(f => f.what.startsWith('missed'))) return record('failed', 'Missed a gate', extra);
      return record('complete', 'Course finished', { ...extra, ...precisionPayout(run.score, par, run.contacts, current.passes, reference) });
    },
    startChop() {
      if (current) return false;
      current = { type: 'chop', id: 'chop', elapsed: 0, stage: 'Challenge a driver and complete the timing test' };
      return true;
    },
    advance(dt) { if (current) current.elapsed += dt; },
    chopStage(stage) { if (current?.type === 'chop') current.stage = stage; },
    finishChop(payout, undamaged) {
      if (current?.type !== 'chop') return null;
      return record('complete', 'Car delivered', { payout, base: undamaged, damage: undamaged - payout });
    },
    fail(reason) { return record('failed', reason); }
  };
}
