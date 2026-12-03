/* v110.101: Miami International's 09/27 runway is lengthened east, past the old map edge, to 2.6 km, so the aircraft can
 * take off and land on realistic figures (the owner's choice: the town stays as it is; the old longest runway was 573 m).
 * buildDesign() applies it to the loaded world data, so the game, the minimap, the raster and the tests all see it.
 * layout.airport.extension is the strip of airfield ground that carries the new part. */
export const RUNWAY_LENGTH = 2600;
export function extendRunway(data) {
  const A = data.layout.airport; if (A.extension) return data;
  const r = A.runways.find(q => q.ends.includes('09')); if (!r) return data;
  const dx = r.from[0] - r.to[0], dz = r.from[1] - r.to[1], l = Math.hypot(dx, dz), u = [dx / l, dz / l], n = [-u[1], u[0]];
  const old = r.from, from = [r.to[0] + u[0] * RUNWAY_LENGTH, r.to[1] + u[1] * RUNWAY_LENGTH];
  const P = (q, along, side) => [q[0] + u[0] * along + n[0] * side, q[1] + u[1] * along + n[1] * side];
  A.extension = [P(old, -80, 45), P(from, 90, 45), P(from, 90, -45), P(old, -80, -45)];
  r.from = from; r.width = 45;   // a real airliner runway is about 45 m wide
  return data;
}
/* take out the pieces of any barrier that stand on the airfield strip (in place: `barriers` is the design's list) */
export function openForRunway(barriers, A) {
  const poly = A.extension; if (!poly) return;
  const inside = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  const out = [];
  for (const line of barriers) {
    let part = [line[0]], cut = false;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      if (inside((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) || inside(a[0], a[1]) || inside(b[0], b[1])) { cut = true; if (part.length > 1) out.push(part); part = [b]; }
      else part.push(b);
    }
    if (!cut) out.push(line); else if (part.length > 1) out.push(part);
  }
  barriers.length = 0; barriers.push(...out);
}
