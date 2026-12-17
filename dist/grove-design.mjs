/* Coconut Grove game design on top of the mapped world (pure JS: shared by the renderer, the drive-surface
 * raster and the Node tests). Coordinates: world X/Z (see tools/grove/build-grove.mjs); M(x, y) converts the
 * map package's local metres (x east, y south) to world space. Heading convention: forward = (sin h, cos h). */
import { extendRunway, openForRunway } from './grove-runway.mjs';
import { buildMouths } from './grove-mouths.mjs';
import { measureLinks, cutWall } from './grove-links.mjs';   // v110.115: the expansion's street connections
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
  extendRunway(data);   // v110.101: the long runway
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

  /* ---- Grove at Grand Bay: OSM maps each tower as a jagged union of all its floor plates, which reaches over the
   * service drive. The ground floor of the twisting model (grove-landmarks.mjs: a floor plate from the mapped parts,
   * centred on the tower and turned back 38 degrees) is used as the footprint instead, so the drawn tower, the
   * collision raster and the service drive agree. */
  // the single-storey floor parts are drawn by the landmark, never as their own buildings or obstacles
  for (const b of data.buildings) if (/^w15282122\d\d$/.test(b.id)) b.part = true;
  for (const [id, part] of [['w1529521451', 'w1528212240'], ['w1529521452', 'w1528212261']]) {
    const b = data.buildings.find(q => q.id === id), p = data.buildings.find(q => q.id === part);
    if (!b || !p || b.groundPlate) continue;
    const open = r => r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r.slice(0, -1) : r;
    const ring = open(b.p), plate = open(p.p), mean = r => r.reduce((m, q) => [m[0] + q[0] / r.length, m[1] + q[1] / r.length], [0, 0]);
    const c = mean(ring), pc = mean(plate), a = -38 * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
    const g = plate.map(q => { const x = q[0] - pc[0], z = q[1] - pc[1]; return [c[0] + x * cs - z * sn, c[1] + x * sn + z * cs]; });
    b.p = [...g, g[0]]; b.groundPlate = true; b.centre = c;
  }

  // the garage door sits on the new tower face: walk west from the service drive to the ground plate
  { const b = data.buildings.find(q => q.id === 'w1529521452');
    if (b && b.groundPlate) { let x = garage.entry.x; const z = garage.door.z;
      const solid = q => data.buildings.some(o => !o.part && pointInPolygon(o.p, q));
      while (x > garage.entry.x - 30 && !solid([x - .35, z])) x -= .25;
      garage.door.x = x; garage.door.wall = true; } }

  /* ---- MIA parked jets: one per gate, nose-in to its concourse, placed so the whole aircraft (fuselage, wings,
   * tail) sits on the apron, clear of every concourse and of the other jets. Shared by the renderer (jet models)
   * and the raster (a solid fuselage and engines for the car). Headings: the nose points along (sin h, cos h). */
  const jets = [];
  {
    const AP = L.airport, segDist = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); return Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]); };
    const lineDist = (p, line) => { let m = 1e9; for (let i = 1; i < line.length; i++) m = Math.min(m, segDist(p, line[i - 1], line[i])); return m; };
    const JL = 34, outline = (x, z, h, k) => { const fx = Math.sin(h), fz = Math.cos(h), sx = Math.cos(h), sz = -Math.sin(h), P = (a, b) => [x + (fx * a + sx * b) * k, z + (fz * a + sz * b) * k];
      const pts = []; for (let a = -JL / 2; a <= JL / 2 + 3; a += 3) pts.push(P(a, 0)); for (let b = -15; b <= 15; b += 3) pts.push(P(-6, b)); pts.push(P(-18, 0), P(-9, 15), P(-9, -15)); return pts; };
    for (const c of AP.concourses) for (const g of c.gates) {
      // the concourse segment at the gate and its two sides
      let best = null;
      for (let i = 1; i < c.roof.length; i++) { const d = segDist(g, c.roof[i - 1], c.roof[i]); if (!best || d < best.d) best = { d, a: c.roof[i - 1], b: c.roof[i] }; }
      const h0 = headingOf(best.a, best.b), n = [Math.cos(h0), -Math.sin(h0)];
      let placed = null;
      // full-size first, then a regional jet (0.75 scale); nose-in, then angled stands
      for (const k of [1, .75]) for (const side of [1, -1]) for (const turn of [0, .35, -.35, .7, -.7, 1.05, -1.05]) {
        if (placed) break;
        const nx = n[0] * side, nz = n[1] * side, h = Math.atan2(-nx, -nz) + turn;       // nose toward the concourse
        const back = 5 + 3 + (JL / 2 + 3) * k * Math.abs(Math.cos(turn)) + 15 * k * Math.abs(Math.sin(turn));
        const x = g[0] - Math.sin(h - turn) * back, z = g[1] - Math.cos(h - turn) * back;
        const pts = outline(x, z, h, k);
        if (!pts.every(p => pointInPolygon(AP.apron, p))) continue;
        if (pts.some(p => AP.concourses.some(o => lineDist(p, o.roof) < 6.5))) continue;
        if (jets.some(j => Math.hypot(j.x - x, j.z - z) < 36 * Math.max(k, j.k) * .9)) continue;
        placed = { x, z, h, k, seed: Math.abs(Math.round(g[0] * 7 + g[1] * 3)) % 6, gate: g };
      }
      if (placed) jets.push(placed);
    }
  }

  /* ---- I-95: the north end continues into the endless run, the south end is closed for now. */
  const hw = L.highway;
  const i95 = { line: hw, dense: spline(hw, false, 6), width: 25, north: { x: hw[0][0], z: hw[0][1], heading: headingOf(hw[1], hw[0]) },
    northEntry: { x: hw[1][0] + (hw[0][0] - hw[1][0]) * .6, z: hw[1][1] + (hw[0][1] - hw[1][1]) * .6, heading: headingOf(hw[0], hw[1]) },
    south: { x: hw.at(-1)[0], z: hw.at(-1)[1], heading: headingOf(hw.at(-2), hw.at(-1)) }, ramps: L.junctions.map(j => ({ ...j, dense: spline(j.road, false, 3) })) };   // ramps: the same curve is drawn and driven on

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
    markerAt('marina', 'Dinner Key Marina', 'boat', 'Marina · E to pick a boat', find(data.water, /^Dinner Key Marina$/) || find(data.docks, /^Dinner Key Marina$/)),
    markerAt('sailing', 'US Sailing Center', 'sail', 'Sailing · E to pick a boat', find(data.buildings, /^US Sailing Center$/)),
    markerAt('yachtclub', 'Coral Reef Yacht Club', 'sail', 'Boats · E to pick a boat', find(data.water, /^Coral Reef Yacht Club$/) || find(data.docks, /^Coral Reef Yacht Club$/)),
    markerAt('airport', 'Miami International Airport', 'plane', 'Flying · E to pick an aircraft', null, [terminal[0], terminal[1] - 26]),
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

  /* ---- Jersey barriers along I-95's inner (district) side, open where grove-mouths.mjs says. */
  const barriers = [];
  {
    const side = 12.5 + .4;
    const dense = i95.dense;
    const frame = i => { const a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)], h = headingOf(a, b); return [Math.cos(h), -Math.sin(h)]; };
    // the district side is chosen ONCE for the whole motorway (majority of samples whose offset lies inside the district
    // outline). Choosing it per point flipped sides where I-95 runs along the outline, and the barrier then cut
    // diagonally across all six lanes.
    let vote = 0;
    for (let i = 0; i < dense.length; i++) { const [nx, nz] = frame(i), p = dense[i];
      vote += (pointInPolygon(data.outline, [p[0] + nx * side, p[1] + nz * side]) ? 1 : 0) - (pointInPolygon(data.outline, [p[0] - nx * side, p[1] - nz * side]) ? 1 : 0); }
    const sgn = vote >= 0 ? 1 : -1;
    const inner = dense.map((p, i) => { const [nx, nz] = frame(i); return [p[0] + sgn * nx * side, p[1] + sgn * nz * side]; });
    // from a point near the wall straight towards the carriageway
    const inward = p => { let b = 0, bd = Infinity; for (let i = 0; i < dense.length; i++) { const d = Math.hypot(dense[i][0] - p[0], dense[i][1] - p[1]); if (d < bd) { bd = d; b = i; } } const [nx, nz] = frame(b); return [-sgn * nx, -sgn * nz]; };
    Object.assign(i95, buildMouths({ roads: data.roads, ramps: i95.ramps, airportRoad: L.airport.highwayRoad, wall: inner, inward }));
    barriers.push(...i95.walls);
    // the outer (non-district) side: one wall, open only where an expansion street crosses I-95 (grove-links.mjs)
    i95.inner = sgn; i95.outer = -sgn;
    const outerWall = dense.map((p, i) => { const [nx, nz] = frame(i); return [p[0] - sgn * nx * side, p[1] - sgn * nz * side]; });
    i95.links = measureLinks(data, { outerWall, outline: data.outline });
    barriers.push(...cutWall(outerWall, i95.links)); i95.outerWall = outerWall;
    // beyond both map edges the motorway carries on (drawn only) a short way, closed by a barricade across all lanes;
    // v110.115: 150 m (was 900) so the generated city beyond can meet it. North: the barricade stands 70 m past the end.
    const ext = (p, q, len) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]), ux = (p[0] - q[0]) / l, uz = (p[1] - q[1]) / l, out = [];
      for (let d = 0; d <= len; d += 6) out.push([p[0] + ux * d, p[1] + uz * d]); return out; };
    i95.extN = ext(dense[0], dense[3], 150); i95.extS = ext(dense.at(-1), dense.at(-4), 150);
    const across = (pts, d) => { const i = Math.round(d / 6), a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], h = headingOf(a, b), nx = Math.cos(h), nz = -Math.sin(h), p = pts[i];
      return { p, h, line: [[p[0] - nx * 13.2, p[1] - nz * 13.2], [p[0] + nx * 13.2, p[1] + nz * 13.2]] }; };
    i95.closures = [{ id: 'north', ...across(i95.extN, 72), label: 'I-95 NORTH CLOSED' }, { id: 'south', ...across(i95.extS, 0), label: 'I-95 SOUTH CLOSED' }];
    barriers.push(i95.closures[0].line);
    // walls along the open stretch north of the end, up to its barricade
    for (const s2 of [1, -1]) barriers.push(i95.extN.slice(0, 13).map((p, i, a) => { const q = a[Math.min(a.length - 1, i + 1)], o = a[Math.max(0, i - 1)], h = headingOf(o, q); return [p[0] + s2 * Math.cos(h) * side, p[1] - s2 * Math.sin(h) * side]; }));
    // the closed south end
    const s = hw.at(-1), h = headingOf(hw.at(-2), s), nx = Math.cos(h), nz = -Math.sin(h);
    barriers.push([[s[0] - nx * 13, s[1] - nz * 13], [s[0] + nx * 13, s[1] + nz * 13]]);
  }
  openForRunway(barriers, L.airport);   // v110.101: the long runway crosses the old map edge, and the wall that ran there
  return { track, garage, i95, markers, landmarks, barriers, jets, spawn: garage.exit, links: i95.links };
}
