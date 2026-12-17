/* Claude (v110.115): the Grove expansion's three street connections, measured from the authored map.
 *
 * Each connection is an existing street end on a land edge of the Coconut Grove map, continued outward by the
 * generated city (grove-expansion.mjs). The seam is a single shared definition: a point, a heading, a half width, the
 * lanes each way and a road class. Beyond it the generated road starts exactly there, straight on for its first
 * metres; behind it the authored map (its raster, terrain and drawn road) is unchanged except for the I-95 outer
 * wall, which gets an opening where a connection crosses it.
 *   A  SW 27th Avenue, north-west: the divided pair at the I-95 mouth, across the six lanes and through the outer wall
 *   B  Grand Avenue, west: across I-95 through the outer wall
 *   C  SW 18th Avenue, north: off the top edge of the map (no wall there)
 * Everything is measured: the street's heading from its last metres, its width from the drawn road (the pair at A is
 * measured across both carriageways), lanes from the width, and the seam where the line from the street end meets the
 * outer wall (A, B) or the district outline (C). */
const headingOf = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);

// which streets, and the stretch of each that points out of the map (its last two points, outward)
export const LINK_SPEC = [
  { id: 'A', name: 'Southwest 27th Avenue', dir: 'north-west', end: [-252, 220], toward: [-246, 245], pair: true, wall: true },
  { id: 'B', name: 'Grand Avenue', dir: 'west', end: [248, -212], toward: [289, -214], wall: true },
  { id: 'C', name: 'Southwest 18th Avenue', dir: 'north', end: [-1619, 1840], toward: [-1616, 1937], wall: false }
];

// where a ray from p along heading h first meets a polyline (or null)
function rayHit(p, h, line, maxD = 200) {
  const dx = Math.sin(h), dz = Math.cos(h); let best = null;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], ex = b[0] - a[0], ez = b[1] - a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * dz - (a[1] - p[1]) * dx) / den;
    if (t > 0 && t < maxD && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, x: p[0] + dx * t, z: p[1] + dz * t, i, wallHeading: Math.atan2(ex, ez) };
  }
  return best;
}

/* measure the links. data: the map; outerWall: I-95's outer wall line; outline: the district outline */
export function measureLinks(data, { outerWall, outline }) {
  const out = [];
  for (const L of LINK_SPEC) {
    // the drawn street(s) of that name ending near `end`
    const near = data.roads.filter(r => r.n === L.name && r.p.some(p => Math.hypot(p[0] - L.end[0], p[1] - L.end[1]) < 40));
    const h = headingOf(L.end, L.toward);
    // width: one carriageway's drawn width; for the divided pair, the span across both (centre to centre + one width)
    let w = near.length ? Math.max(...near.map(r => r.w)) : 7;
    if (L.pair) {
      // the divided pair: both carriageways' ends at the mouth (the second is drawn without a name), measured across
      const cls = near[0]?.c, ends = data.roads.filter(r => r.c === cls).flatMap(r => [r.p[0], r.p.at(-1)]).filter(p => Math.hypot(p[0] - L.end[0], p[1] - L.end[1]) < 9);
      const rx = -Math.cos(h), rz = Math.sin(h), lats = ends.map(q => (q[0] - L.end[0]) * rx + (q[1] - L.end[1]) * rz);
      if (lats.length >= 2) w = Math.max(...lats) - Math.min(...lats) + w;
    }
    // about 3 m a lane, the rest is parking and gutter
    const hw = Math.max(3.2, w / 2), lanes = Math.max(1, Math.floor(w / 2 / 3 + .15));
    const hit = L.wall ? rayHit(L.end, h, outerWall) : rayHit(L.end, h, [...outline, outline[0]]);
    if (!hit) throw new Error('link ' + L.id + ': no seam found');
    out.push({ id: L.id, name: L.name, dir: L.dir, x: hit.x, z: hit.z, heading: h, hw, lanes, width: w, cls: lanes >= 2 ? 'arterial' : hw >= 5 ? 'avenue' : 'street', wall: L.wall, wallHeading: hit.wallHeading, from: L.end });
  }
  return out;
}

/* open a barrier polyline where a link crosses it: every point within `gap` (each side of the crossing, along the
 * wall) is removed, splitting the line in two */
export function cutWall(line, links, gap = 2.5) {
  const runs = []; let run = [];
  const blocked = p => links.some(L => L.wall && Math.hypot(p[0] - L.x, p[1] - L.z) < L.hw / Math.max(.4, Math.abs(Math.sin(L.heading - L.wallHeading))) + gap);
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    // also cut a segment that straddles the opening without either end inside it
    const mid = i ? [(p[0] + line[i - 1][0]) / 2, (p[1] + line[i - 1][1]) / 2] : p;
    if (blocked(p) || blocked(mid)) { if (run.length > 1) runs.push(run); run = []; }
    else run.push(p);
  }
  if (run.length > 1) runs.push(run);
  return runs;
}
