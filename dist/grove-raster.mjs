/* Coconut Grove drive surface: a 1 m raster over the district (pure JS, used by the physics and the Node
 * tests). Every cell holds a surface code; the physics reads grip from it and treats solid codes as walls.
 * Paint order (later wins): outside, land grass, bay water, inland water, parks, plazas/paths, parking,
 * buildings, roads, I-95 and its ramps, airport, docks, the dirt loop, barriers. Roads are painted over
 * buildings on purpose so an OSM drive into a parking structure never leaves a gap. */
export const S = { OUT: 0, GRASS: 1, ROAD: 2, PAVE: 3, DIRT: 4, DOCK: 5, WATER: 6, BUILDING: 7, RUNWAY: 8, BARRIER: 9, SAND: 10, KERB: 11 };
export const SURFACE = [
  { name: 'outside', grip: 0, solid: true }, { name: 'grass', grip: .58, drag: 2.2 }, { name: 'asphalt', grip: 1 }, { name: 'concrete', grip: .94 },
  { name: 'dirt', grip: .66, drag: .5, loose: true }, { name: 'dock', grip: .82 }, { name: 'water', grip: 0, solid: true },
  { name: 'building', grip: 0, solid: true }, { name: 'runway', grip: 1 }, { name: 'barrier', grip: 0, solid: true },
  { name: 'sand', grip: .5, drag: 3, loose: true }, { name: 'kerb', grip: .9 }
];

export function buildRaster(data, design, cell = 1) {
  // bounds: the district, the airport and the full I-95 line, with a margin
  const all = [...data.outline, ...data.layout.airport.siteRing, ...data.layout.highway];
  const x0 = Math.floor(Math.min(...all.map(p => p[0])) - 40), x1 = Math.ceil(Math.max(...all.map(p => p[0])) + 40);
  const z0 = Math.floor(Math.min(...all.map(p => p[1])) - 40), z1 = Math.ceil(Math.max(...all.map(p => p[1])) + 40);
  const W = Math.ceil((x1 - x0) / cell), H = Math.ceil((z1 - z0) / cell);
  const codes = new Uint8Array(W * H);                       // all OUT
  const toCell = ([x, z]) => [(x - x0) / cell, (z - z0) / cell];
  const at = (x, z) => {
    const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell);
    if (cx < 0 || cz < 0 || cx >= W || cz >= H) return S.OUT;
    return codes[cz * W + cx];
  };

  // even-odd scanline fill of one or more rings; `test(code)` decides which cells may be overwritten
  function fill(rings, code, test = null) {
    rings = rings.filter(r => r && r.length > 2).map(r => r.map(toCell));
    if (!rings.length) return;
    let minY = Infinity, maxY = -Infinity;
    for (const r of rings) for (const p of r) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    const ys = Math.max(0, Math.floor(minY)), ye = Math.min(H - 1, Math.ceil(maxY));
    const xs = [];
    for (let y = ys; y <= ye; y++) {
      const cy = y + .5; xs.length = 0;
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, ay] = r[i], [bx, by] = r[j];
        if ((ay > cy) !== (by > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.ceil(xs[k] - .5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - .5));
        const row = y * W;
        for (let x = a; x <= b; x++) if (!test || test(codes[row + x])) codes[row + x] = code;
      }
    }
  }
  // thick polyline: each segment as a quad plus round joins
  function stroke(points, width, code, test = null) {
    const hw = width / 2;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
      if (l < 1e-6) continue;
      const nx = -dz / l * hw, nz = dx / l * hw;
      fill([[[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]], code, test);
    }
    for (const p of points) disc(p, hw, code, test);
  }
  function disc([x, z], r, code, test = null) {
    const [cx, cz] = toCell([x, z]), rc = r / cell;
    for (let y = Math.max(0, Math.floor(cz - rc)); y <= Math.min(H - 1, Math.ceil(cz + rc)); y++)
      for (let xx = Math.max(0, Math.floor(cx - rc)); xx <= Math.min(W - 1, Math.ceil(cx + rc)); xx++)
        if ((xx + .5 - cx) ** 2 + (y + .5 - cz) ** 2 <= rc * rc) { const i = y * W + xx; if (!test || test(codes[i])) codes[i] = code; }
  }

  let landMask = null;
  const A = data.layout.airport;
  // district land (grass) and the airport site; then the bay (outside the coast) back to water
  fill([data.outline], S.GRASS);
  fill([A.siteRing], S.GRASS);
  {
    // water = district cells that are neither on the mainland nor on an island
    const land = new Uint8Array(W * H), save = codes.slice();
    codes.fill(0); fill([data.land], 1); for (const r of data.islands) fill([r], 1);
    land.set(codes); codes.set(save); landMask = land;
    for (let i = 0; i < codes.length; i++) if (codes[i] === S.GRASS && !land[i]) codes[i] = S.WATER;
    // keep the airport dry even where the relocated site overlaps old shoreline
    fill([A.siteRing], S.GRASS);
  }
  for (const w of data.water) fill([w.p], S.WATER, c => c !== S.OUT);
  for (const p of data.paths) stroke(p.p, p.c === 'cycleway' ? 2.4 : 1.8, S.PAVE, c => c === S.GRASS);
  for (const p of data.parking) fill([p.p], S.PAVE, c => c !== S.OUT && c !== S.WATER);
  for (const b of data.buildings) fill([b.p], S.BUILDING, c => c !== S.OUT && c !== S.WATER);
  for (const r of data.roads) stroke(r.p, r.w, S.ROAD, c => c !== S.OUT || insideStreet(r));
  // I-95 (on the district edge, so painted over OUT) and its ramps
  stroke(data.layout.highway, design.i95.width, S.ROAD, () => true);
  for (const j of data.layout.junctions) stroke(j.road, 9, S.ROAD, () => true);
  // a mapped building that the roads mostly cover (OSM areas along I-95 and its ramps) is dropped entirely: its
  // remaining cells become pavement and the renderer skips it (b.skip), so nothing is drawn where you can drive
  for (const b of data.buildings) {
    const xs = b.p.map(p => p[0]), zs = b.p.map(p => p[1]);
    let n = 0, solid = 0;
    for (let x = Math.min(...xs) + .5; x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs) + .5; z < Math.max(...zs); z += 1.5) {
      if (!inPoly(b.p, x, z)) continue; n++; if (at(x, z) === S.BUILDING) solid++;
    }
    b.skip = n > 0 && solid / n < .6;
    if (b.skip) fill([b.p], S.PAVE, c => c === S.BUILDING);
  }
  // airport: site grass, aprons, runways, taxiways, roads, buildings
  fill([A.apron], S.PAVE); fill([A.cargoApron], S.PAVE); fill([A.parking], S.PAVE);
  for (const r of A.runways) stroke([r.from, r.to], r.width + 6, S.RUNWAY, () => true);
  for (const t of A.taxiways) stroke(t, 9, S.RUNWAY, () => true);
  stroke(A.terminalRoad, 9, S.ROAD, () => true); stroke(A.highwayRoad, 9, S.ROAD, () => true);
  fill([A.terminal], S.BUILDING); for (const h of A.hangars) fill([h], S.BUILDING);
  for (const c of A.concourses) stroke(c.roof, 10, S.BUILDING, () => true);
  // docks: platforms over the water
  for (const d of data.docks) { if (d.closed) fill([d.p], S.DOCK, () => true); else stroke(d.p, 2.6, S.DOCK, () => true); }
  // gangways: a dock that stops short of the sea wall gets a short walkway to the nearest dry ground
  const dry = c => c === S.ROAD || c === S.PAVE || c === S.GRASS;
  for (const d of data.docks) {
    for (const end of [d.p[0], d.p.at(-1), ...d.p]) {
      const near = nearest({ at: (x, z) => at(x, z), cell }, end[0], end[1], dry, 12);
      if (!near) continue;
      if (Math.hypot(near[0] - end[0], near[1] - end[1]) > 1.2) stroke([end, near], 2.6, S.DOCK, c => c === S.WATER || c === S.OUT);
      break;
    }
  }
  // the Regatta Park dirt loop, its run-off aprons and the entry lane from Pan American Drive
  const T = design.track;
  stroke([...T.center, T.center[0]], T.width + 4, S.DIRT, c => c === S.GRASS || c === S.PAVE);
  stroke([...T.center, T.center[0]], T.width, S.DIRT, c => c !== S.WATER && c !== S.BUILDING);
  stroke(T.entry, T.entryWidth, S.DIRT, c => c !== S.WATER && c !== S.BUILDING && c !== S.ROAD);
  // I-95 jersey barriers
  for (const b of design.barriers) stroke(b, .8, S.BARRIER, () => true);
  function insideStreet() { return false; }
  function inPoly(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }

  const solid = code => !!SURFACE[code]?.solid;
  const landAt = (x, z) => { const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell); return cx >= 0 && cz >= 0 && cx < W && cz < H ? !!landMask[cz * W + cx] : true; };
  return { x0, z0, W, H, cell, codes, at, landAt, solid, grip: code => SURFACE[code]?.grip ?? .5, surface: code => SURFACE[code] };
}

/* Nearest cell matching `ok` to (x, z), searching outwards in rings (for snapping markers and spawns). */
export function nearest(raster, x, z, ok, maxR = 120) {
  for (let r = 0; r <= maxR; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const px = x + dx * raster.cell, pz = z + dz * raster.cell;
      if (ok(raster.at(px, pz))) return [px, pz];
    }
  }
  return null;
}

/* Connected drivable region from a start point (4-neighbour flood fill over non-solid cells). */
export const ROAD_ONLY = c => c === S.ROAD || c === S.PAVE || c === S.DIRT || c === S.DOCK || c === S.RUNWAY || c === S.KERB;
export function reachable(raster, x, z, drivableTest = null) {
  const { W, H, codes, cell, x0, z0 } = raster, seen = new Uint8Array(W * H);
  const sx = Math.floor((x - x0) / cell), sz = Math.floor((z - z0) / cell), q = new Int32Array(W * H);
  let h = 0, t = 0; q[t++] = sz * W + sx; seen[sz * W + sx] = 1;
  const drivable = drivableTest || (c => c === S.ROAD || c === S.PAVE || c === S.DIRT || c === S.DOCK || c === S.RUNWAY || c === S.KERB || c === S.GRASS || c === S.SAND);
  while (h < t) {
    const i = q[h++], cx = i % W, cz = (i - cx) / W;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const j = nz * W + nx; if (seen[j] || !drivable(codes[j])) continue;
      seen[j] = 1; q[t++] = j;
    }
  }
  return { seen, has: (px, pz) => { const cx = Math.floor((px - x0) / cell), cz = Math.floor((pz - z0) / cell); return cx >= 0 && cz >= 0 && cx < W && cz < H && !!seen[cz * W + cx]; } };
}

/* Put each marker on the nearest cell you can drive to on roads (so every entrance is reachable). */
export function snapMarkers(raster, markers, reach) {
  for (const m of markers) {
    if (!m.radius) continue;
    const p = nearest(raster, m.x, m.z, c => ROAD_ONLY(c), 150);
    let best = null;
    for (let r = 0; r <= 150 && !best; r += 1) {
      for (let k = 0; k < 64 && !best; k++) {
        const a = k / 64 * Math.PI * 2, x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r;
        if (ROAD_ONLY(raster.at(x, z)) && (!reach || reach.has(x, z))) best = [x, z];
      }
    }
    const q = best || p;
    if (q) { m.x = q[0]; m.z = q[1]; }
  }
  return markers;
}
