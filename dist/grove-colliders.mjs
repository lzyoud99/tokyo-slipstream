/* Claude: colliders for the small and thin solids the drive raster (1 m cells) cannot represent: sign posts, gantry
 * legs, closure bollards, traffic-signal poles, tree trunks (circles); fences, sign panels and gantry crossbars
 * (segments). The renderer registers each one where it draws it (same position, its real radius / half thickness, and
 * the height band it occupies), so the collision matches what is visible.
 *
 * v110.47 (QA): exact shapes, no padding.
 *  - Before, everything was a point test against circles padded to at least 0.25 m (the car's outline was sampled
 *    every 0.4 m, so a thinner post could slip between two samples): up to 19 cm of invisible clearance round a sign
 *    post. Fences were raster strokes 0.5 m wide on the 1 m grid, which missed whole cells (driven through), and sign
 *    panels had no collider at all (the Roadster flew through them).
 *  - Now the car is tested as its real rectangle against each shape (box()): a circle or a capsule (segment + half
 *    thickness) overlapping the rectangle is a contact, however thin it is, and the rectangle cannot jump across a
 *    shape in one 0.25 m sweep step because the rectangle is metres long.
 *  - Every collider has a height band [y0, h] above the ground: a sign panel 5.8-7.5 m up stops a Roadster flying
 *    at that height and lets cars drive underneath; a fence (0-1.08 m) is cleared by a car flying above it.
 * hit(x, z, alt, top)    the collider under a point (people's samples, ragdolls, debris); the object spans [alt, top]
 * circle(x, z, R, ...)   a round body of radius R (a person) against the colliders
 * box(x, z, heading, hw, hl, alt, top) -> { p, nx, nz } | null   the car's rectangle (hw, hl: half width / length);
 *                        n points from the car into the collider (the contact normal for the physics' slide)
 * The collision overlay draws them (all). */
export function makePropColliders() {
  const G = 8, grid = new Map(), all = [];
  const put = (p, x0, z0, x1, z1) => {
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
      const k = gx + ',' + gz; if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(p); }
  };
  function add(x, z, r, h = 3, kind = 'post', y0 = 0) {
    const p = { type: 'c', x, z, r, visR: r, h, y0, kind }; all.push(p);
    put(p, x - r, z - r, x + r, z + r); return p;
  }
  function addSegment(a, b, r, h = 1, kind = 'rail', y0 = 0) {
    const p = { type: 's', ax: a[0], az: a[1], bx: b[0], bz: b[1], x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r, visR: r, h, y0, kind }; all.push(p);
    put(p, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r); return p;
  }
  const addLine = (pts, r, h, kind, y0 = 0) => { for (let i = 1; i < pts.length; i++) addSegment(pts[i - 1], pts[i], r, h, kind, y0); };
  // an oriented box (centre, heading: local +z = (sin h, cos h), local +x = (cos h, -sin h); w along x, d along z) as its
  // exact outline (the car and people only ever meet it from outside)
  const addBox = (x, z, h, w, d, top, kind = 'box', y0 = 0) => { const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), c = (u, v) => [x + rx * u + fx * v, z + rz * u + fz * v];
    addLine([c(-w / 2, -d / 2), c(w / 2, -d / 2), c(w / 2, d / 2), c(-w / 2, d / 2), c(-w / 2, -d / 2)], .02, top, kind, y0); };
  // the closest point of a collider's core (its centre, or its segment) to (x, z)
  const core = (p, x, z) => {
    if (p.type === 'c') return [p.x, p.z];
    const dx = p.bx - p.ax, dz = p.bz - p.az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((x - p.ax) * dx + (z - p.az) * dz) / l2));
    return [p.ax + dx * t, p.az + dz * t];
  };
  const band = (p, alt, top) => alt < p.h && top > p.y0;
  const candidates = (x0, z0, x1, z1) => {
    const out = new Set();
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++) for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) { const s = grid.get(gx + ',' + gz); if (s) for (const p of s) out.add(p); }
    return out;
  };
  function hit(x, z, alt = 0, top = alt + 1.4) {
    const s = grid.get(Math.floor(x / G) + ',' + Math.floor(z / G)); if (!s) return null;
    for (const p of s) { if (!band(p, alt, top)) continue; const [cx, cz] = core(p, x, z); if ((x - cx) ** 2 + (z - cz) ** 2 < p.r * p.r) return p; }
    return null;
  }
  function circle(x, z, R, alt = 0, top = alt + 1.8) {
    for (const p of candidates(x - R, z - R, x + R, z + R)) { if (!band(p, alt, top)) continue; const [cx, cz] = core(p, x, z); if ((x - cx) ** 2 + (z - cz) ** 2 < (p.r + R) ** 2) return p; }
    return null;
  }
  // rectangle (centre x, z; heading h: forward (sin h, cos h); hw half width, hl half length) against the colliders
  function box(x, z, h, hw, hl, alt = 0, top = alt + 1.4) {
    const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);   // local +x: (cos h, -sin h)
    const ext = Math.abs(fx) * hl + Math.abs(rx) * hw, ezt = Math.abs(fz) * hl + Math.abs(rz) * hw;
    const toL = (px, pz) => { const dx = px - x, dz = pz - z; return [dx * rx + dz * rz, dx * fx + dz * fz]; };
    const clampR = (u, v) => [Math.max(-hw, Math.min(hw, u)), Math.max(-hl, Math.min(hl, v))];
    let best = null;
    for (const p of candidates(x - ext - 1, z - ezt - 1, x + ext + 1, z + ezt + 1)) {
      if (!band(p, alt, top)) continue;
      // closest pair between the collider's core (point or segment, local frame) and the rectangle
      let d2 = Infinity, cp = null, rp = null;
      if (p.type === 'c') { const c = toL(p.x, p.z), q = clampR(c[0], c[1]); d2 = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2; cp = c; rp = q; }
      else {
        const a = toL(p.ax, p.az), b = toL(p.bx, p.bz);
        // the segment crossing the rectangle (Liang-Barsky clip): touching, distance 0
        let t0 = 0, t1 = 1; const dx0 = b[0] - a[0], dz0 = b[1] - a[1];
        for (const [pp, qq] of [[-dx0, a[0] + hw], [dx0, hw - a[0]], [-dz0, a[1] + hl], [dz0, hl - a[1]]]) {
          if (Math.abs(pp) < 1e-12) { if (qq < 0) { t0 = 2; break; } continue; }
          const r = qq / pp; if (pp < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
        }
        if (t0 <= t1) { const t = (t0 + t1) / 2, s = [a[0] + dx0 * t, a[1] + dz0 * t]; d2 = 0; cp = s; rp = s; }
        // otherwise the nearest of: each end against the rectangle
        else for (const s of [a, b]) { const q = clampR(s[0], s[1]), dd = (s[0] - q[0]) ** 2 + (s[1] - q[1]) ** 2; if (dd < d2) { d2 = dd; cp = s; rp = q; } }
        // and the rectangle's corners against the segment (a corner poking past a long rail)
        if (d2 > 0) for (const [u, v] of [[hw, hl], [-hw, hl], [hw, -hl], [-hw, -hl]]) { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dz) / l2)), s = [a[0] + dx * t, a[1] + dz * t], dd = (s[0] - u) ** 2 + (s[1] - v) ** 2; if (dd < d2) { d2 = dd; cp = s; rp = [u, v]; } }
      }
      if (d2 >= p.r * p.r) continue;
      // contact normal (car -> collider): from the rectangle's touching point to the collider's core; deep inside, from
      // the car's centre
      let nu = cp[0] - rp[0], nv = cp[1] - rp[1]; if (Math.hypot(nu, nv) < 1e-4) { nu = cp[0]; nv = cp[1]; }
      const l = Math.hypot(nu, nv) || 1; nu /= l; nv /= l;
      const pen = p.r - Math.sqrt(d2);
      if (!best || pen > best.pen) best = { p, pen, nx: nu * rx + nv * fx, nz: nu * rz + nv * fz, cx: x + rp[0] * rx + rp[1] * fx, cz: z + rp[0] * rz + rp[1] * fz };   // cx, cz: where on the car it touches
    }
    return best;
  }
  const near = (x, z, d) => all.filter(p => p.type === 'c' ? Math.abs(p.x - x) < d && Math.abs(p.z - z) < d
    : Math.max(Math.min(p.ax, p.bx) - x, x - Math.max(p.ax, p.bx)) < d && Math.max(Math.min(p.az, p.bz) - z, z - Math.max(p.az, p.bz)) < d);
  return { add, addSegment, addLine, addBox, hit, circle, box, near, all };
}

/* The Regatta Park dirt loop's solids, shared by the renderer (playcanvas-grove.mjs draws them) and the Node tests:
 * the post-and-rail fences (posts 0.14 m, rails to 1.08 m: 0.07 m half thickness), the start gantry's two legs (the
 * drawn 0.16 m radius, 7.4 m tall) and its sign panel (11 m wide, 1.7 m tall, centred 6.6 m up: 5.75-7.45 m). */
export function addTrackColliders(props, T) {
  for (const f of T.fences || []) props.addLine(f, .07, 1.08, 'fence');
  const s0 = T.center[0], h = T.start.heading, cx = Math.cos(h), cz = -Math.sin(h), half = T.width / 2 + 1, a = (T.width + 1) / 2;
  for (const sd of [-1, 1]) props.add(s0[0] + cx * sd * half, s0[1] + cz * sd * half, .16, 7.4, 'gantry leg');
  props.addSegment([s0[0] - cx * a, s0[1] - cz * a], [s0[0] + cx * a, s0[1] + cz * a], .06, 6.6 + .85, 'sign panel', 6.6 - .85);
  return { s0, h, cx, cz, half, sign: { y0: 5.75, y1: 7.45, w: T.width + 1 } };
}
