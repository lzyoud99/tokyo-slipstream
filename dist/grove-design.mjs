/* Coconut Grove game design on top of the mapped world (pure JS: shared by the renderer, the drive-surface
 * raster and the Node tests). Coordinates: world X/Z (see tools/grove/build-grove.mjs); M(x, y) converts the
 * map package's local metres (x east, y south) to world space. Heading convention: forward = (sin h, cos h). */
export const M = (x, y) => [-x, -y];
export function pointInPolygon(poly, [x, y]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c;
  }
  return c;
}
export const headingOf = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);

// Closed (or open) Catmull-Rom through control points, sampled every `step` metres.
export function spline(points, closed = true, step = 2) {
  const n = points.length, out = [];
  const P = i => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

export function buildDesign(data) {
  const L = data.layout;
  /* ---- Regatta Park dirt loop (owner's brief): inside the park's open lawn between its inner footpaths, clear of
   * the waterfront path and the oval path; entered from Pan American Drive. A short straight down the east side
   * (build speed), two linked sweepers round the south and west, and a tighter corner at the north-west that
   * brings you back onto the straight. Map metres. */
  const loopCP = [[386, 170], [388, 203], [387, 234], [376, 261], [352, 274], [329, 265], [317, 241], [326, 216], [318, 193], [331, 174], [357, 165]].map(p => M(...p));
  const loop = spline(loopCP, true, 1.5);
  const entryCP = [[455, 98], [432, 112], [410, 136], [394, 156], [386, 170]].map(p => M(...p));
  const entry = spline(entryCP, false, 1.5);
  // timber post-and-rail fences on both sides of the run-off (4.5 m beyond the track edge), open where the entry
  // lane from Pan American Drive joins
  const fences = [];
  for (const side of [-1, 1]) {
    let run = [];
    for (let i = 0; i < loop.length; i++) {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length], h = headingOf(a, b), off = 5 + 4.5;
      const q = [loop[i][0] - Math.cos(h) * off * side, loop[i][1] + Math.sin(h) * off * side];
      const gap = entry.some(e => Math.hypot(e[0] - q[0], e[1] - q[1]) < 11) || Math.hypot(loop[0][0] - q[0], loop[0][1] - q[1]) < 22;
      if (gap) { if (run.length > 1) fences.push(run); run = []; } else run.push(q);
    }
    if (run.length > 1) { if (fences.length && side === fences.side) fences.push(run); else fences.push(run); }
  }
  const track = { center: loop, width: 10, entry, entryWidth: 7, fences, start: { x: loop[0][0], z: loop[0][1], heading: headingOf(loop[0], loop[3]) },
    gate: { x: entry[0][0], z: entry[0][1], heading: headingOf(entry[0], entry[4]) }, name: 'Regatta Park dirt loop' };

  /* ---- Garage: Grove at Grand Bay, 2669 South Bayshore Drive. The door is in the west face of the south tower,
   * on the private service drive between the towers (it joins SW 27th Avenue and South Bayshore Drive). */
  // the service drive is map x 299-302 here; the tower's facade starts at x 303
  const door = M(303, -14), outside = M(300.5, -14);
  const garage = { name: 'Grove at Grand Bay', door: { x: door[0], z: door[1], heading: headingOf(outside, door) },
    entry: { x: outside[0], z: outside[1] },
    exit: { x: M(300.5, -10)[0], z: M(300.5, -10)[1], heading: headingOf(M(300.5, -10), M(300.5, -22)) }, radius: 4.5 };

  /* ---- I-95: the north end continues into the endless run, the south end is closed for now. */
  const hw = L.highway;
  const i95 = { line: hw, width: 25, north: { x: hw[0][0], z: hw[0][1], heading: headingOf(hw[1], hw[0]) },
    northEntry: { x: hw[1][0] + (hw[0][0] - hw[1][0]) * .6, z: hw[1][1] + (hw[0][1] - hw[1][1]) * .6, heading: headingOf(hw[0], hw[1]) },
    south: { x: hw.at(-1)[0], z: hw.at(-1)[1], heading: headingOf(hw.at(-2), hw.at(-1)) }, ramps: L.junctions };

  /* ---- Future gameplay entrances (Coming soon) and landmarks. Positions are set on the nearest drivable spot by
   * the raster (snapMarkers). */
  const centroidOf = pts => pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
  const find = (list, re) => list.find(i => re.test(i.n || ''));
  const markerAt = (id, name, kind, text, feature, fallback) => {
    const c = feature ? centroidOf(feature.p) : fallback;
    return { id, name, kind, text, x: c[0], z: c[1], radius: 14 };
  };
  const A = L.airport;
  const terminal = centroidOf(A.terminal);
  const markers = [
    markerAt('marina', 'Dinner Key Marina', 'boat', 'Boats · Coming soon', find(data.water, /^Dinner Key Marina$/) || find(data.docks, /^Dinner Key Marina$/)),
    markerAt('sailing', 'US Sailing Center', 'sail', 'Sailing · Coming soon', find(data.buildings, /^US Sailing Center$/)),
    markerAt('yachtclub', 'Coral Reef Yacht Club', 'sail', 'Sailing · Coming soon', find(data.water, /^Coral Reef Yacht Club$/) || find(data.docks, /^Coral Reef Yacht Club$/)),
    markerAt('airport', 'Miami International Airport', 'plane', 'Flying · Coming soon', null, [terminal[0], terminal[1] - 26]),
    markerAt('gp', 'Miami GP', 'race', 'Miami GP · Coming soon (via I-95 north)', null, [hw[3][0], hw[3][1]]),
    { id: 'drift', name: 'Regatta Park dirt loop', kind: 'dirt', text: 'Dirt loop · Open', x: track.gate.x, z: track.gate.z, radius: 10 },
    { id: 'garage', name: 'Garage · Grove at Grand Bay', kind: 'garage', text: 'Garage · Drive in', x: garage.door.x, z: garage.door.z, radius: 0 }
  ];
  const landmarks = ['CocoWalk', 'Peacock Park', 'Regatta Park', 'Dinner Key Marina', 'Dinner Key Picnic Islands', "Monty's Raw Bar",
    'Coral Reef Yacht Club', 'US Sailing Center', 'Grove Harbour Marina', 'The Barnacle Historic State Park', 'Miami City Hall', 'Grove at Grand Bay']
    .map(n => { const f = find(data.buildings, new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\']/g, '.') + '$')) || find(data.greens, new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\']/g, '.') + '$')) ||
      find(data.water, new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\']/g, '.') + '$')) || find(data.places, new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\']/g, '.') + '$'));
      if (!f) return null; const c = f.p.length && Array.isArray(f.p[0]) ? centroidOf(f.p) : f.p; return { name: n, x: c[0], z: c[1] }; })
    .filter(Boolean);

  /* ---- Jersey barriers along I-95's inner (district) side, open at the ramps and the airport exit. */
  const openings = [...L.junctions.map(j => j.anchor), L.airport.highwayRoad[0]];
  const barriers = [];
  {
    const side = 12.5 + .4;
    let run = [];
    const dense = spline(hw, false, 6);
    for (let i = 0; i < dense.length; i++) {
      const a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)], h = headingOf(a, b);
      // inner side = towards the district = the side away from the map edge: in world space that is +right of travel south
      const nx = Math.cos(h), nz = -Math.sin(h);
      const p = dense[i], open = openings.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 46);
      // the district side: whichever offset lies inside the district outline
      const qa = [p[0] - nx * side, p[1] - nz * side], qb = [p[0] + nx * side, p[1] + nz * side];
      const q = pointInPolygon(data.outline, qa) ? qa : qb;
      if (open || i === 0 || i === dense.length - 1) { if (run.length > 1) barriers.push(run); run = []; } else run.push(q);
    }
    if (run.length > 1) barriers.push(run);
    // the closed south end
    const s = hw.at(-1), h = headingOf(hw.at(-2), s), nx = Math.cos(h), nz = -Math.sin(h);
    barriers.push([[s[0] - nx * 13, s[1] - nz * 13], [s[0] + nx * 13, s[1] + nz * 13]]);
  }
  return { track, garage, i95, markers, landmarks, barriers, spawn: garage.exit };
}
