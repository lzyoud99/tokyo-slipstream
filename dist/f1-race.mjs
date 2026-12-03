/* v110.100: an F1 race on the circuits: a countdown, AI opponents, positions, a circuit map, braking boards and a
 * personal-best ghost (the timed lap itself is f1-lap.mjs). Solo practice stays the default; the race is a choice.
 * The AI drives the centre line (each on its own line across the track) at a speed it can carry: in every corner the
 * fastest it can go is sqrt(grip x radius), and it starts braking early enough to get down to it. Pure JS apart from
 * drawCircuitMap (a 2D canvas); the Node test (tools/grove/f1-race-test.mjs) races the AI. */
export const RACE_LAPS = 3, AI_COUNT = 5;
/* the speed the track allows at every 2 m point: corner speed from the curvature, then braking zones back from each */
export function speedProfile(track, { grip = 30, brake = 26, top = 92 } = {}) {
  const { c, n, head } = track, v = new Float64Array(n);
  for (let i = 0; i < n; i++) { let d = head[(i + 4) % n] - head[(i - 4 + n) % n]; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / 16; v[i] = d > 1e-5 ? Math.min(top, Math.sqrt(grip / d)) : top; }
  for (let pass = 0; pass < 2; pass++) for (let k = 2 * n - 1; k >= 0; k--) { const i = k % n, j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * brake * 2)); }
  return v; void c;
}
/* braking boards: where the profile falls by more than 15 m/s within 200 m, boards at 150, 100 and 50 m before it */
export function brakingZones(track, prof) {
  const out = [], n = track.n;
  for (let i = 0; i < n; i++) { const a = prof[i], b = prof[(i + 50) % n], before = prof[(i - 1 + n) % n];
    if (a - b > 15 && before - prof[(i + 49) % n] <= 15) { const apex = (i + 50) % n; out.push({ apex, boards: [150, 100, 50].map(m => (apex - m / 2 + n) % n) }); i += 60; } }
  return out;
}
export function makeField(track, n = AI_COUNT, seed = 7) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, (_, k) => ({ id: k, s: track.L - 24 - k * 8, v: 0, laps: -1, lane: (k % 2 ? -1 : 1) * track.hw * .35, skill: .86 + rnd() * .1 - k * .006, done: null, x: 0, z: 0, heading: 0 }));
}
/* one AI car: accelerate up to what the track allows a little ahead, hold back behind a car in its lane */
export function aiStep(a, track, prof, dt, others = [], go = true) {
  const n = track.n, L = track.L, i = Math.floor(((a.s % L) + L) % L / 2) % n;
  let want = go ? Infinity : 0; for (let k = 0; k < 30 && go; k += 3) want = Math.min(want, prof[(i + k) % n] * a.skill + (k * 2) * .02);
  for (const o of others) { if (o === a) continue; let gap = o.s - a.s; gap -= Math.round(gap / L) * L; if (gap > 0 && gap < 14 && Math.abs((o.lane ?? 0) - a.lane) < 2.2) want = Math.min(want, (o.v ?? 0) * .97 + (gap - 7) * .5); }
  a.v += Math.max(-28 * dt, Math.min(11 * dt, Math.max(0, want) - a.v)); a.v = Math.max(0, a.v);
  const before = a.s; a.s += a.v * dt; if (Math.floor(a.s / L) > Math.floor(before / L)) a.laps++;
  const j = Math.floor(((a.s % L) + L) % L / 2) % n, t = (((a.s % L) + L) % L) / 2 - Math.floor((((a.s % L) + L) % L) / 2), j2 = (j + 1) % n, h = track.head[j];
  const px = track.c[j][0] + (track.c[j2][0] - track.c[j][0]) * t, pz = track.c[j][1] + (track.c[j2][1] - track.c[j][1]) * t;
  a.x = px - Math.cos(h) * a.lane; a.z = pz + Math.sin(h) * a.lane; a.heading = h;
  return a;
}
/* positions: by laps done, then by distance into the lap */
export function standings(entries) { return [...entries].sort((p, q) => (q.done != null) - (p.done != null) || (p.done ?? 0) - (q.done ?? 0) || q.laps - p.laps || q.s - p.s); }
/* the circuit map: the track, the player (lime), the AI (white) and the ghost (blue) */
export function drawCircuitMap(cv, track, dots) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  if (!cv.__path || cv.__track !== track.id) {
    const xs = track.c.map(p => p[0]), zs = track.c.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const k = Math.min((W - 16) / (x1 - x0), (H - 16) / (z1 - z0)), ox = (W - (x1 - x0) * k) / 2, oz = (H - (z1 - z0) * k) / 2;
    cv.__map = (x, z) => [W - (ox + (x - x0) * k), oz + (z1 - z) * k]; cv.__track = track.id;   // x is drawn mirrored: +x is the driver's right
    const p = new Path2D(); track.c.forEach((q, i) => { const [a, b] = cv.__map(q[0], q[1]); i ? p.lineTo(a, b) : p.moveTo(a, b); }); p.closePath(); cv.__path = p;
  }
  g.clearRect(0, 0, W, H); g.lineJoin = 'round'; g.strokeStyle = 'rgba(10,12,30,.65)'; g.lineWidth = 7; g.stroke(cv.__path); g.strokeStyle = '#e8ebf2'; g.lineWidth = 3; g.stroke(cv.__path);
  const [sx, sz] = cv.__map(track.c[0][0], track.c[0][1]); g.fillStyle = '#c3202b'; g.fillRect(sx - 2, sz - 5, 4, 10);
  for (const d of dots) { if (!d) continue; const [a, b] = cv.__map(d.x, d.z); g.beginPath(); g.arc(a, b, d.r || 4, 0, Math.PI * 2); g.fillStyle = d.col; g.fill(); if (d.ring) { g.strokeStyle = '#101328'; g.lineWidth = 1.5; g.stroke(); } }
}
