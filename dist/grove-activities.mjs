const KEY = 'slipstream-grove-activity-results-v1';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

export function readPrecisionRoute(route) {
  if (!route || typeof route.id !== 'string' || typeof route.title !== 'string' ||
      !point(route.start?.point) || !Number.isFinite(route.start.heading) ||
      !Number.isFinite(route.parSeconds) || route.parSeconds < 30 ||
      !Array.isArray(route.gates) || route.gates.length < 4 ||
      !route.gates.every(g => point(g.point) && typeof g.label === 'string' &&
        Number.isFinite(g.radius) && g.radius >= 2 && g.radius <= 20 &&
        (g.speedKmh === undefined || Number.isFinite(g.speedKmh) && g.speedKmh > 0))) {
    throw new Error('Invalid precision route');
  }
  return route;
}

export function precisionPayout(elapsed, par, contacts, passes = 0) {
  const time = clamp(Math.round(200 * (2 - elapsed / par) / 10) * 10, 0, 200);
  const clean = Math.max(0, 250 - 50 * contacts);
  const flow = contacts ? 0 : Math.min(100, passes * 25);
  return { base: 600, time, clean, flow, payout: 600 + time + clean + flow };
}

export function createGroveActivities(storage) {
  let current = null, result = null, history = [];
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    if (Array.isArray(saved)) history = saved.filter(x => x && typeof x.reason === 'string').slice(-30);
  } catch {}
  result = history.at(-1) ?? null;
  function record(status, reason, amounts = {}) {
    if (!current) return null;
    result = {
      type: current.type, id: current.route?.id || 'chop', status, reason,
      elapsed: Math.round(current.elapsed), ...amounts
    };
    current = null;
    history.push(result);
    history = history.slice(-30);
    try { storage.setItem(KEY, JSON.stringify(history)); } catch {}
    return result;
  }
  return {
    get current() { return current; },
    get result() { return result; },
    get history() { return [...history]; },
    startPrecision(route, contacts) {
      if (current) return false;
      current = { type:'precision', route, index:0, elapsed:0, contacts:0, startContacts:contacts, passes:0, warning:'' };
      return true;
    },
    startChop() {
      if (current) return false;
      current = { type:'chop', elapsed:0, stage:'Challenge a driver and complete the timing test' };
      return true;
    },
    advance(dt) { if (current) current.elapsed += dt; },
    chopStage(stage) { if (current?.type === 'chop') current.stage = stage; },
    finishChop(payout, undamaged) {
      if (current?.type !== 'chop') return null;
      return record('complete', 'Car delivered', { payout, base:undamaged, damage:undamaged - payout });
    },
    checkPrecision(state) {
      if (current?.type !== 'precision') return null;
      const { route } = current;
      current.contacts = Math.max(current.contacts, state.contacts - current.startContacts);
      if (current.elapsed >= route.parSeconds * 2.5) return record('failed', 'Time limit reached');
      const gate = route.gates[current.index];
      if (Math.hypot(state.x - gate.point[0], state.z - gate.point[1]) > gate.radius) {
        current.warning = '';
        return null;
      }
      if (gate.speedKmh && Math.abs(state.speed) * 3.6 > gate.speedKmh) {
        current.warning = 'Slow to ' + gate.speedKmh + ' km/h';
        return null;
      }
      current.warning = '';
      if (++current.index < route.gates.length) return null;
      return record('complete', 'All checkpoints cleared', precisionPayout(current.elapsed, route.parSeconds, current.contacts, current.passes));
    },
    fail(reason) { return record('failed', reason); }
  };
}
