/* v110.84: marked stalls in every car park (pure JS: the page draws the lines, the traffic parks cars in them, the tests
 * check them). A car park's aisles are the service roads inside it (or, in one without, its long middle line); the
 * stalls stand nose-in on both sides of each aisle, 2.6 × 5.2 m, wherever the whole stall is paved car park. */
import { S } from './grove-raster.mjs';
export const STALL = { w: 2.6, d: 5.2, gap: .2 };
const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
export function lotStalls(data, raster) {
  const stalls = [], G = 6, grid = new Map(), cellOf = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
  const clear = (x, z) => { const cx = Math.floor(x / G), cz = Math.floor(z / G); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get((cx + a) + ',' + (cz + b)) || []) if (Math.hypot(q.x - x, q.z - z) < 2.5) return false; return true; };
  // every road edge, so a stall never reaches into a carriageway it does not open onto
  const paved = (x, z) => raster.at(x, z) === S.PAVE;
  for (const lot of data.parking) {
    const ring = lot.p; if (!ring || ring.length < 4) continue;
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]), box = [Math.min(...xs) - 3, Math.max(...xs) + 3, Math.min(...zs) - 3, Math.max(...zs) + 3];
    const aisles = [];
    if (lot.aisle) aisles.push({ a: lot.aisle[0], b: lot.aisle[1], w: 6.5 });
    for (const r of data.roads) { if (r.c !== 'service') continue;
      for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (m[0] < box[0] || m[0] > box[1] || m[1] < box[2] || m[1] > box[3] || !inPoly(ring, m[0], m[1])) continue; aisles.push({ a, b, w: r.w }); } }
    const middle = () => {
      // the long middle line of the car park
      const n = ring.length - 1, c = ring.slice(0, n).reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
      let xx = 0, xz = 0, zz = 0; for (const p of ring.slice(0, n)) { const dx = p[0] - c[0], dz = p[1] - c[1]; xx += dx * dx; xz += dx * dz; zz += dz * dz; }
      const ang = .5 * Math.atan2(2 * xz, xx - zz), f = [Math.cos(ang), Math.sin(ang)];
      let lo = 0, hi = 0; while (lo > -400 && inPoly(ring, c[0] + f[0] * (lo - 1), c[1] + f[1] * (lo - 1))) lo--; while (hi < 400 && inPoly(ring, c[0] + f[0] * (hi + 1), c[1] + f[1] * (hi + 1))) hi++;
      return hi - lo > 8 ? [{ a: [c[0] + f[0] * (lo + 2), c[1] + f[1] * (lo + 2)], b: [c[0] + f[0] * (hi - 2), c[1] + f[1] * (hi - 2)], w: 6, painted: true }] : [];
    };
    const before = stalls.length;
    const lay = A => {
      const L = Math.hypot(A.b[0] - A.a[0], A.b[1] - A.a[1]); if (L < STALL.w + 2) return;
      const f = [(A.b[0] - A.a[0]) / L, (A.b[1] - A.a[1]) / L];
      for (const side of [-1, 1]) {
        const out = [-f[1] * side, f[0] * side], o0 = A.w / 2 + STALL.gap;
        const P = (t, o) => [A.a[0] + f[0] * t + out[0] * o, A.a[1] + f[1] * t + out[1] * o];
        for (let t = 1.2; t + STALL.w <= L - 1.2; t += STALL.w) {
          const pts = []; for (const u of [.15, STALL.w / 2, STALL.w - .15]) for (const o of [o0 + .1, o0 + STALL.d / 2, o0 + STALL.d - .1]) pts.push(P(t + u, o));
          if (!pts.every(p => inPoly(ring, p[0], p[1]) && paved(p[0], p[1]))) continue;
          const [x, z] = P(t + STALL.w / 2, o0 + STALL.d / 2); if (!clear(x, z)) continue;
          const s = { x, z, heading: Math.atan2(out[0], out[1]), a: P(t, o0), f, out, lot: lot.gen || 'osm' };
          stalls.push(s); const k = cellOf(x, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s);
        }
      }
    };
    // a car park whose roads leave no room for stalls is marked along its long middle line instead
    for (const A of aisles) lay(A);
    if (stalls.length === before) for (const A of middle()) lay(A);
  }
  return stalls;
}
