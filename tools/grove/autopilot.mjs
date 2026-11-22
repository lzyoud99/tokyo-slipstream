/* Claude (activity slice): a clean-lap autopilot on the real physics, for expected times (build-activities.mjs) and the
 * activity tests: a speed profile from the path's curvature (lateral grip), limits (the speed trap), braking at a fixed
 * deceleration, pure-pursuit steering. No traffic, no police. */
import { advanceVehicle, initialVehicle } from '../../dist/playcanvas-physics.mjs';
import { GARAGE, performance as perfOf } from '../../dist/playcanvas-vehicles.mjs';
import { nearestOnPath } from '../../dist/grove-activities.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
export const CARS = {
  civic: { label: 'Civic Type R (starter)', wheelbase: 2.73, width: .94, length: 4.59 },
  mustang: { label: 'Mustang', wheelbase: 2.72, width: .96, length: 4.8 },
  chiron: { label: 'Chiron', wheelbase: 2.71, width: 1.02, length: 4.54 }
};
export const vehicleOf = (id, surfaceAt) => ({ ...CARS[id], mass: GARAGE[id].mass, perf: perfOf(GARAGE[id]), world: { surfaceAt } });
export function profile(pts, S, { aLat = 6.2, vmax = 34, brake = 6, limits = [] } = {}) {
  const n = pts.length, v = new Array(n).fill(vmax);
  for (let i = 3; i < n - 3; i++) {
    const a = pts[i - 3], b = pts[i], c = pts[i + 3];
    const h1 = Math.atan2(b[0] - a[0], b[1] - a[1]), h2 = Math.atan2(c[0] - b[0], c[1] - b[1]), dh = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)));
    const ds = (S[i + 3] - S[i - 3]) / 2 || 1, k = dh / ds; if (k > 1e-4) v[i] = Math.min(v[i], Math.sqrt(aLat / k));
  }
  for (const L of limits) for (let i = 0; i < n; i++) if (S[i] >= L.s0 && S[i] <= L.s1) v[i] = Math.min(v[i], L.v);
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * (S[i + 1] - S[i])));   // brake in time
  return v;
}
export function drive(pts, S, carId, surfaceAt, { limits = [], stopAt = null, maxT = 400, start = null, onStep = null } = {}) {
  const veh = vehicleOf(carId, surfaceAt), prof = profile(pts, S, { limits, aLat: carId === 'civic' ? 5.8 : 6.6 });
  const h0 = Math.atan2(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]);
  const st = { ...initialVehicle(start || { x: pts[0][0], z: pts[0][1], heading: h0 }), contactGrace: 0 };
  let idx = 0, t = 0; const dt = 1 / 60, end = stopAt ?? S.at(-1);
  while (t < maxT) {
    idx = nearestOnPath({ pts }, st.x, st.z, idx - 5, idx + 30).i;
    const look = 5 + Math.abs(st.speed) * .45; let j = idx; while (j < pts.length - 1 && S[j] - S[idx] < look) j++;
    const aim = Math.atan2(pts[j][0] - st.x, pts[j][1] - st.z), err = Math.atan2(Math.sin(aim - st.heading), Math.cos(aim - st.heading));
    let target = prof[Math.min(pts.length - 1, idx + 2)];
    if (stopAt != null) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 4.5 * (stopAt - S[idx]))));
    const dv = target - st.speed;
    const inp = { steer: Math.max(-1, Math.min(1, -err * 2.2)), gas: dv > 0 ? Math.min(1, dv * .8) : 0, reverse: dv < -.4 ? Math.min(1, -dv * .35) : 0 };
    advanceVehicle(st, inp, veh, [], dt); t += dt; onStep?.(st, t);
    if (stopAt != null ? S[idx] >= end - .6 && Math.abs(st.speed) < .3 : S[idx] >= end - 1) break;
  }
  return { t, st };
}

