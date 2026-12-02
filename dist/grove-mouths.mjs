/* v110.82: every place a street or ramp meets I-95 (pure JS). The drawn wall, the solid wall, the paving and the road
 * markings are all made from this one list, so a gap you can see is a gap you can drive through.
 *   mouths    the openings: the gap runs from `s0` to `s1` metres along the inner wall line; `polys` is the paving of
 *             the flared corners and of the strip between the wall line and the carriageway
 *   deadEnds  none since v110.84: every street that reaches the wall opens (kept for the renderer and the tests)
 * u is the direction along the street away from I-95; t is the direction along the wall. */
const seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return Math.hypot(a[0] + dx * k - p[0], a[1] + dz * k - p[1]); };
export const lineDistance = (p, line) => { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, seg(p, line[i - 1], line[i])); return d; };
export const pathLength = line => { const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); return at; };
export function pointAt(line, at, s) {
  const S = Math.max(0, Math.min(at.at(-1), s)); let i = 1; while (i < line.length - 1 && at[i] < S) i++;
  const k = (S - at[i - 1]) / (at[i] - at[i - 1] || 1), a = line[i - 1], b = line[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
/* the part of a line from s0 to s1 metres, with exact ends */
export function subLine(line, at, s0, s1) {
  const out = [pointAt(line, at, s0)];
  for (let i = 0; i < line.length; i++) if (at[i] > s0 + .05 && at[i] < s1 - .05) out.push(line[i]);
  out.push(pointAt(line, at, s1)); return out;
}

/* Streets that open onto I-95. Main roads were cut off by the wall before v110.82; the three small streets have no other
 * way out. `near` picks the crossing, as some streets meet the motorway more than once. */
const OPEN = [
  { name: 'South Dixie Highway', near: [-1385, 1573], reach: 45, flare: 8 },
  { name: 'Southwest 22nd Avenue', near: [-1033, 969], flare: 10 },
  { name: 'Aviation Avenue', near: [-490, 455], flare: 10 },
  { name: 'Tigertail Avenue', near: [-150, 90], reach: 40, flare: 10 },
  { name: 'Mary Street', near: [-50, 2], flare: 10 },
  { name: 'Hibiscus Street', near: [920, -712], flare: 6, pocket: true },
  { name: 'Southwest 25th Terrace', near: [-1430, 1690], flare: 6, pocket: true },
  { name: 'service', near: [-1373, 1490], flare: 6, pocket: true }
];

export function buildMouths({ roads, ramps, airportRoad, wall, inward }) {
  const at = pathLength(wall), mouths = [], deadEnds = [];
  /* every point where a line crosses the wall: where, how far along the wall, and the direction away from I-95 */
  const crossings = line => {
    const out = [];
    for (let i = 1; i < line.length; i++) for (let k = 1; k < wall.length; k++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], [cx, cz] = wall[k - 1], [dx, dz] = wall[k];
      if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(az, bz) < Math.min(cz, dz) || Math.max(cz, dz) < Math.min(az, bz)) continue;
      const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, det = rx * sz - rz * sx; if (Math.abs(det) < 1e-9) continue;
      const q = ((cx - ax) * sz - (cz - az) * sx) / det, v = ((cx - ax) * rz - (cz - az) * rx) / det; if (q < 0 || q > 1 || v < 0 || v > 1) continue;
      const p = [ax + rx * q, az + rz * q], l = Math.hypot(rx, rz), wl = Math.hypot(sx, sz), n = inward(p);   // n: from the wall towards the carriageway
      let u = [rx / l, rz / l]; if (u[0] * n[0] + u[1] * n[1] > 0) u = [-u[0], -u[1]];
      out.push({ p, s: at[k - 1] + wl * v, u, t: [sx / wl, sz / wl], n });
    }
    return out;
  };
  const open = (name, kind, line, w, flare, c, extra = {}) => {
    // the stretch of wall the road itself covers, from its middle outwards, then the flared corners
    const half = w / 2, covered = s => lineDistance(pointAt(wall, at, s), line) < half;
    let e0 = c.s, e1 = c.s; while (e0 > 0 && covered(e0 - .1)) e0 -= .1; while (e1 < at.at(-1) && covered(e1 + .1)) e1 += .1;
    const s0 = Math.max(0, e0 - flare), s1 = Math.min(at.at(-1), e1 + flare), polys = [];
    // the middle of the road from the wall out to where the corners start, following its bends
    const lineAt = pathLength(line), whole = lineAt.at(-1); let here = 0, best = Infinity;
    for (let s = 0; s <= whole; s += .1) { const q = pointAt(line, lineAt, s), d = Math.hypot(q[0] - c.p[0], q[1] - c.p[1]); if (d < best) { best = d; here = s; } }
    const probe = pointAt(line, lineAt, here + .5), from = pointAt(line, lineAt, here), step = (probe[0] - from[0]) * c.u[0] + (probe[1] - from[1]) * c.u[1] > 0 || here < .5 ? 1 : -1;
    const spine = [c.p]; let u = c.u;
    for (let d = 1; d <= flare; d++) {
      const s = here + step * d, p = spine.at(-1), q = s >= 0 && s <= whole ? pointAt(line, lineAt, s) : [p[0] + u[0], p[1] + u[1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l > .2) u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; spine.push(q);
    }
    for (const [e, g] of [[e0, s0], [e1, s1]]) {
      const E = pointAt(wall, at, e), G = pointAt(wall, at, g), sd = (E[0] - c.p[0]) * -c.u[1] + (E[1] - c.p[1]) * c.u[0] > 0 ? 1 : -1, Q = spine.at(-1);
      const B = [Q[0] - u[1] * half * sd, Q[1] + u[0] * half * sd];   // on the road's own edge
      // each corner starts on the middle of the road, so a curved road leaves no unpaved wedge beside it
      const poly = [...spine, B];
      for (let k = 1; k <= 8; k++) { const q = k / 8, a = (1 - q) ** 2, b = 2 * q * (1 - q), d = q * q; poly.push([a * B[0] + b * E[0] + d * G[0], a * B[1] + b * E[1] + d * G[1]]); }
      poly.push(...subLine(wall, at, Math.min(g, c.s), Math.max(g, c.s)).slice(1, -1).sort((a, b) => Math.hypot(b[0] - c.p[0], b[1] - c.p[1]) - Math.hypot(a[0] - c.p[0], a[1] - c.p[1])));
      polys.push(poly);
    }
    const edge = subLine(wall, at, s0, s1); polys.push([...edge, ...[...edge].reverse().map(p => { const n = inward(p); return [p[0] + n[0] * 1.2, p[1] + n[1] * 1.2]; })]);
    mouths.push({ name, kind, at: c.p, u: c.u, t: c.t, n: c.n, w, line, s: c.s, s0, s1, edge, polys, spine, ...extra });
  };
  for (const r of ramps) { const c = crossings(r.dense)[0]; if (c) open(r.name, 'ramp', r.dense, 9, 14, c); }
  { const c = crossings(airportRoad)[0]; if (c) open('Miami International Airport', 'airport', airportRoad, 9, 14, c); }
  for (const r of roads) for (const c of crossings(r.p)) {
    const o = OPEN.find(q => q.name === (r.n || r.c) && Math.hypot(c.p[0] - q.near[0], c.p[1] - q.near[1]) < (q.reach || 25));
    // v110.84: every street that reaches the wall opens onto I-95 (the owner: "actually remove the wall")
    if (o) open(o.name, 'street', r.p, r.w, o.flare, c, { oneway: !!r.o, pocket: !!o.pocket, road: r });
    else open(r.n || r.c, 'street', r.p, r.w, Math.min(8, Math.max(5, r.w)), c, { oneway: !!r.o, pocket: false, road: r });
  }
  // the openings along the wall, joined where less than 6 m of wall would be left between two of them
  const gaps = [];
  for (const m of [...mouths].sort((a, b) => a.s0 - b.s0)) { const g = gaps.at(-1); if (g && m.s0 - g[1] < 6) g[1] = Math.max(g[1], m.s1); else gaps.push([m.s0, m.s1]); }
  const walls = []; let from = at[1];   // the first and last pieces stay clear of the closures at both ends, as before
  for (const [a, b] of [...gaps, [at.at(-2), at.at(-1)]]) { if (a - from > 2) walls.push(subLine(wall, at, from, a)); from = b; }
  // a street that reaches an opening made for another road is not a dead end; one barricade for each street end
  const dead = deadEnds.filter((d, i) => !gaps.some(([a, b]) => d.s > a - d.w / 2 && d.s < b + d.w / 2) && !deadEnds.slice(0, i).some(q => Math.hypot(q.at[0] - d.at[0], q.at[1] - d.at[1]) < 7));
  return { mouths, gaps, walls, deadEnds: dead, wall, at };
}
