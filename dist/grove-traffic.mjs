/* Coconut Grove street life (pure JS, shared by the page and the Node tests):
 *  - a road graph from the mapped streets (OSM ways split at shared nodes), one-way streets respected;
 *  - district traffic: cars keep right in their lane, follow the car ahead, slow for the player, pick a street at
 *    every junction and stop for red lights;
 *  - traffic signals at the junctions where the main streets (tertiary and up) cross: two phases by approach
 *    direction, 16 s green, 3 s amber, all-red 1 s;
 *  - parking slots along residential streets and in the mapped lots (parked cars are drawn from a pool near you);
 *  - footpaths for pedestrians (park paths, the waterfront, sidewalks of the main streets).
 * Heading convention: forward = (sin h, cos h); the right of travel is (-cos h, sin h). */
import { S } from './grove-raster.mjs';

const TRAFFIC_CLASSES = { trunk: 15, primary: 14, secondary: 13, tertiary: 11.5, residential: 8.5, unclassified: 8.5, primary_link: 11, secondary_link: 10, tertiary_link: 9, trunk_link: 11 };
const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
const key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1);
const hd = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
export const PHASE = { green: 16, amber: 3, allRed: 1 };
const CYCLE = 2 * (PHASE.green + PHASE.amber + PHASE.allRed);


/* Both lanes of an edge are sampled every metre against the drive raster. A street that runs off the drivable map
 * (clipped at the district edge or at I-95's barrier) is cut back to its longest clean stretch; one blocked in the
 * middle is dropped (e.dead). Cars reaching a cut end are recycled. */
const DRIVABLE = new Set([S.ROAD, S.PAVE, S.KERB, S.DOCK, S.RUNWAY]);
function clipLanes(e, raster) {
  const lanes = lanesOf(e), n = Math.max(2, Math.ceil(e.L)), ok = [];
  for (let i = 0; i <= n; i++) {
    const s = e.L * i / n; let good = true;
    for (const dir of e.oneway ? [1] : [1, -1]) {
      for (const lane of lanes) {
        const p = poseOn(e, dir > 0 ? s : e.L - s, dir, lane), f = [Math.sin(p.heading), Math.cos(p.heading)], r = [-f[1], f[0]];
        // the car's footprint at this point: centre and both sides (1 m out)
        for (const k of [0, -1, 1]) if (!DRIVABLE.has((raster.trafficAt || raster.at)(p.x + r[0] * k, p.z + r[1] * k))) good = false;
      }
    }
    ok.push(good);
  }
  if (ok.every(Boolean)) return;
  // longest run of clean samples
  let best = [0, -1], start = -1;
  for (let i = 0; i <= n + 1; i++) { if (i <= n && ok[i]) { if (start < 0) start = i; } else if (start >= 0) { if (i - 1 - start > best[1] - best[0]) best = [start, i - 1]; start = -1; } }
  const s0 = e.L * best[0] / n, s1 = e.L * best[1] / n;
  // a cut is only acceptable at an end (the street leaves the map); a blocked middle drops the street
  if (s1 - s0 < 12 || (best[0] > 0 && best[1] < n)) { e.dead = true; return; }
  const at = s => poseOn(e, s, 1, 0), pts = [[at(s0).x, at(s0).z]];
  for (let i = 1; i < e.pts.length - 1; i++) if (e.len[i] > s0 + .5 && e.len[i] < s1 - .5) pts.push(e.pts[i]);
  pts.push([at(s1).x, at(s1).z]);
  const len = [0]; for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
  Object.assign(e, { pts, len, L: len.at(-1), clipped: true });
}

export function buildRoadGraph(data, raster) {
  const roads = data.roads.filter(r => TRAFFIC_CLASSES[r.c] && r.p.length > 1);
  // count how many ways use each point: shared points (and way ends) become nodes
  const uses = new Map();
  for (const r of roads) r.p.forEach((p, i) => { const k = key(p); uses.set(k, (uses.get(k) || 0) + (i === 0 || i === r.p.length - 1 ? 2 : 1)); });
  const nodes = new Map(), edges = [];
  const nodeOf = p => { const k = key(p); if (!nodes.has(k)) nodes.set(k, { id: nodes.size, k, x: p[0], z: p[1], out: [], major: 0 }); return nodes.get(k); };
  for (const r of roads) {
    let run = [r.p[0]];
    for (let i = 1; i < r.p.length; i++) {
      run.push(r.p[i]);
      if (i === r.p.length - 1 || uses.get(key(r.p[i])) > 1) {
        const pts = run, len = [0];
        for (let j = 1; j < pts.length; j++) len.push(len[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
        if (len.at(-1) > 2) {
          const e = { id: edges.length, pts, len, L: len.at(-1), w: r.w, oneway: !!r.o, cls: r.c, name: r.n, speed: TRAFFIC_CLASSES[r.c] };
          if (raster) clipLanes(e, raster);
          const a = nodeOf(e.pts[0]), b = nodeOf(e.pts.at(-1)); e.a = a; e.b = b;
          // a street that runs off the drivable map (clipped at the I-95 edge) is not used
          const mid = e.pts[Math.floor(e.pts.length / 2)];
          if (!raster || (e.L > 2 && raster.at(mid[0], mid[1]) === S.ROAD && !e.dead)) {
            edges.push(e);
            a.out.push({ e, dir: 1 }); if (!e.oneway) b.out.push({ e, dir: -1 });
            if (MAJOR.has(r.c)) { a.major++; b.major++; }
          }
        }
        run = [r.p[i]];
      }
    }
  }
  // stop lines: for each street end, the distance from the junction at which a waiting car's nose is clear of
  // every other street meeting there (shallow merges such as Bayshore into SW 27th Avenue need far more than 9 m)
  const polyDist = (p, pts) => { let m = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)); m = Math.min(m, Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1])); } return m; };
  for (const e of edges) for (const end of ['a', 'b']) {
    const node = e[end], dir = end === 'b' ? 1 : -1, lane = laneOf(e);
    // the heading into the junction, and each other street's heading out of it: the straight-on continuation of
    // the same road (within 35 degrees) is not a crossing street
    const inH = poseOn(e, dir > 0 ? e.L - .5 : .5, dir, 0).heading;
    const others = edges.filter(o => {
      if (o === e || (o.a !== node && o.b !== node)) return false;
      const out = poseOn(o, Math.min(4, o.L / 2), o.a === node ? 1 : -1, 0).heading;
      return o.name !== e.name || Math.abs(Math.atan2(Math.sin(out - inH), Math.cos(out - inH))) > .6;   // same street straight on: not a crossing
    });
    let stop = 9;
    for (let d = 6; d < Math.min(45, e.L); d += 1) {
      const p = poseOn(e, dir > 0 ? e.L - d : d, dir, lane), f = [Math.sin(p.heading), Math.cos(p.heading)], r = [-f[1], f[0]];
      const nose = [p.x + f[0] * 2.6, p.z + f[1] * 2.6], corners = [[nose[0] + r[0] * 1.1, nose[1] + r[1] * 1.1], [nose[0] - r[0] * 1.1, nose[1] - r[1] * 1.1]];
      if (others.every(o => corners.every(q => polyDist(q, o.pts) > o.w / 2 + .6))) { stop = Math.max(9, d); break; }
      stop = d + 1;
    }
    e['stop' + end.toUpperCase()] = stop;
  }
  // degree including incoming one-way edges; half the widest street at each node (where waiting cars stop)
  for (const e of edges) { e.a.deg = (e.a.deg || 0) + 1; e.b.deg = (e.b.deg || 0) + 1; for (const n of [e.a, e.b]) n.clear = Math.max(n.clear || 0, e.w / 2 + 1); }
  // signals: junctions of 3+ ways where at least two are main streets, not closer than 60 m to another signal
  const lights = [];
  for (const n of nodes.values()) {
    if ((n.deg || 0) < 3 || n.major < 2) continue;
    if (lights.some(l => Math.hypot(l.x - n.x, l.z - n.z) < 60)) continue;
    const approaches = edges.filter(e => e.a === n || e.b === n).map(e => {
      const atA = e.a === n, p0 = atA ? e.pts[0] : e.pts.at(-1), p1 = atA ? e.pts[1] : e.pts.at(-2);
      return { e, end: atA ? 0 : 1, heading: hd(p1, p0), w: e.w };     // heading of travel INTO the junction
    });
    const ref = approaches.reduce((m, a) => MAJOR.has(a.e.cls) && (!m || a.w > m.w) ? a : m, null) || approaches[0];
    for (const a of approaches) { const d = Math.abs(Math.sin(a.heading - ref.heading)); a.group = d < .7 ? 0 : 1; }
    // v110.82: where each approach's crosswalk is (metres from the junction; drawn there, and traffic stops before it).
    // It moves back until it is clear of every other street, or is left out where a short street has no room for one.
    for (const a of approaches) {
      a.cross = null; if (a.e.oneway && a.end === 0) continue;
      for (let d = Math.max(4.6, a.w / 2 + 2.6); d < 24 && d < a.e.L - 12; d += .5) {
        const p = poseOn(a.e, a.e.L - d, a.end ? 1 : -1, 0), f = [Math.sin(p.heading), Math.cos(p.heading)], r = [-f[1], f[0]], pts = [];
        for (const u of [-1.3, 1.3]) for (const v of [-1, -.5, 0, .5, 1]) pts.push([p.x + f[0] * u + r[0] * v * a.w / 2, p.z + f[1] * u + r[1] * v * a.w / 2]);
        if (edges.every(o => o === a.e || pts.every(q => polyDist(q, o.pts) > o.w / 2 + .2))) { a.cross = d; break; }
      }
    }
    const l = { id: lights.length, node: n, x: n.x, z: n.z, approaches, offset: (n.id * 7.3) % CYCLE };
    n.light = l; lights.push(l);
  }
  return { nodes: [...nodes.values()], edges, lights };
}

// signal state for an approach group at time t: 'green' | 'amber' | 'red'
export function signal(light, group, t) {
  const c = ((t + light.offset) % CYCLE + CYCLE) % CYCLE, half = CYCLE / 2, local = group === 0 ? c : (c + half) % CYCLE;
  return local < PHASE.green ? 'green' : local < PHASE.green + PHASE.amber ? 'amber' : 'red';
}

// the stop line is STOP_LINE metres behind the middle of the crosswalk; a car's nose stops just short of it (the 1 m is
// the gap the signal code leaves in front of the point it stops at)
export const STOP_LINE = 2.3;
const stopBefore = (a, car) => a.cross ? a.cross + STOP_LINE + .5 + car.length / 2 - 1 : 0;

// position on an edge at distance s (from a), with a lateral offset to the right of travel in direction dir
export function poseOn(e, s, dir, lateral) {
  const d = dir > 0 ? s : e.L - s;
  let i = 1; while (i < e.len.length - 1 && e.len[i] < d) i++;
  const a = e.pts[i - 1], b = e.pts[i], t = (d - e.len[i - 1]) / Math.max(1e-6, e.len[i] - e.len[i - 1]);
  const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
  const h = dir > 0 ? hd(a, b) : hd(b, a);
  return { x: x - Math.cos(h) * lateral, z: z + Math.sin(h) * lateral, heading: h };
}
/* v110.38: real lanes, matching the painted markings (playcanvas-grove.mjs). Offsets to the right of travel:
 *   one-way, 6.5 m and wider: two lanes either side of the dashed centre line (before, cars drove on the line);
 *   one-way, narrower: one lane down the middle;
 *   two-way, 12.8 m and wider: two lanes each way, inner and kerb side of a dashed divider (before, cars sat on
 *     the line between them at a fixed 3.2 m);
 *   two-way, narrower: one lane each way, centred in its half. */
export const lanesOf = e => {
  if (e.oneway) return e.w >= 6.5 ? [-e.w / 4, e.w / 4] : [0];
  const half = e.w / 2;
  return half >= 6.4 ? [half * .25, half * .75] : [Math.max(1.3, Math.min(3.2, e.w / 4))];
};
export const laneOf = e => lanesOf(e).at(-1);          // the kerb-side lane (stop lines, tests)

// oriented boxes (length x 2*width, heading convention as above) closer than `margin`; `dims` lends a pose its size
export function boxesOverlap(a, b, margin = 0, dims = a) {
  const ax = [[Math.sin(a.heading), Math.cos(a.heading)], [Math.cos(a.heading), -Math.sin(a.heading)]], bx = [[Math.sin(b.heading), Math.cos(b.heading)], [Math.cos(b.heading), -Math.sin(b.heading)]];
  const ha = [dims.length / 2 + margin, (dims.width || 1) + margin], hb = [b.length / 2, b.width || 1], d = [b.x - a.x, b.z - a.z];
  for (const n of [...ax, ...bx]) {
    const ra = ha[0] * Math.abs(ax[0][0] * n[0] + ax[0][1] * n[1]) + ha[1] * Math.abs(ax[1][0] * n[0] + ax[1][1] * n[1]);
    const rb = hb[0] * Math.abs(bx[0][0] * n[0] + bx[0][1] * n[1]) + hb[1] * Math.abs(bx[1][0] * n[0] + bx[1][1] * n[1]);
    if (Math.abs(d[0] * n[0] + d[1] * n[1]) > ra + rb) return false;
  }
  return true;
}

const PLAYER = { isPlayer: true };   // the player as an obstacle (bypass)
export function makeTraffic(graph, rnd = Math.random) {
  const usable = graph.edges.filter(e => e.L > 12);
  const weights = usable.map(e => e.L * (MAJOR.has(e.cls) ? 3 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  function randomEdge(near, minD = 0, maxD = Infinity) {
    for (let tries = 0; tries < 60; tries++) {
      let r = rnd() * total, i = 0; while (r > weights[i]) { r -= weights[i]; i++; }
      const e = usable[Math.min(i, usable.length - 1)], m = e.pts[Math.floor(e.pts.length / 2)];
      const d = near ? Math.hypot(m[0] - near.x, m[1] - near.z) : 0;
      if (d >= minD && d <= maxD) return e;
    }
    return null;
  }
  let fleet = [];   // the cars of the last update (spawn spacing)
  const holds = new Map();   // junction node -> the car crossing it
  function place(car, near, minD, maxD) {
    // a free spot: at least 14 m from every other car and clear of junctions (8 m from either end)
    for (let tries = 0; tries < 24; tries++) {
      const e = randomEdge(near, minD, maxD) || randomEdge(near, 0, maxD * 2) || usable[0];
      const dir = e.oneway ? 1 : rnd() < .5 ? 1 : -1;
      if (e.L < 18 && tries < 20) continue;
      Object.assign(car, { laneIx: rnd() < .5 ? 0 : 1, lat: undefined, edge: e, dir, s: 8 + rnd() * Math.max(1, e.L - 16), speed: e.speed * .6, cruise: e.speed * (.85 + rnd() * .25), dynamic: false, external: true, stopped: 0, w: 0, next: null });
      pose(car); car.heading = car.targetHeading;
      if (!fleet.some(o => o !== car && o.x !== undefined && Math.hypot(o.x - car.x, o.z - car.z) < 14)) return;
    }
  }
  // the car's lane on its street (it keeps its lane index from street to street); after a junction it eases across
  // to the new street's lane instead of jumping sideways
  const laneTarget = car => { const L = lanesOf(car.edge); return L[Math.min(car.laneIx || 0, L.length - 1)]; };
  function pose(car, dt = 0) {
    const want = car.bypass ? car.bypass.lat : laneTarget(car), lat0 = car.lat;   // v110.43: round a wreck on its bypass line
    if (car.lat === undefined || !dt) car.lat = want;
    else car.lat += Math.max(-1, Math.min(1, want - car.lat)) * Math.min(1, dt * Math.max(1.2, car.speed * .35));
    car.latVel = dt && lat0 !== undefined ? (car.lat - lat0) / dt : 0;
    const p = poseOn(car.edge, car.s, car.dir, car.lat);
    car.x = p.x; car.z = p.z; car.targetHeading = p.heading;
  }
  // next edge at the node the car is driving into
  function nextEdge(car) {
    const node = car.dir > 0 ? car.edge.b : car.edge.a;
    const opts = node.out.filter(o => o.e !== car.edge && o.e.L > 4);
    if (!opts.length) return null;
    // prefer going roughly straight on main streets, any way otherwise; never a hairpin when another way exists
    const inH = car.targetHeading;
    const scored = opts.map(o => { const p = poseOn(o.e, Math.min(6, o.e.L / 2), o.dir, 0), turn = Math.atan2(Math.sin(p.heading - inH), Math.cos(p.heading - inH));
      return { o, w: (Math.abs(turn) > 2.6 ? .05 : 1) * (Math.abs(turn) < .5 ? 2.2 : 1) * (MAJOR.has(o.e.cls) ? 1.6 : 1) * (.5 + rnd()) }; });
    scored.sort((a, b) => b.w - a.w);
    return scored[0].o;
  }
  // the bypass line round an obstacle o: beside it with room for both, on the street, not into oncoming traffic
  function tryBypass(c, o, cars) {
    const e = c.edge, h = c.targetHeading, rx = -Math.cos(h), rz = Math.sin(h), fx = Math.sin(h), fz = Math.cos(h);
    const rightOff = (o.x - c.x) * rx + (o.z - c.z) * rz, ahead = (o.x - c.x) * fx + (o.z - c.z) * fz, clear = (o.width || 1) + c.width + .7;
    const lim = e.w / 2 - c.width * .7, base = c.lat ?? 0;
    const sides = rightOff >= 0 ? [-1, 1] : [1, -1];
    for (const sd of sides) {
      const lat = base + rightOff + sd * clear;
      if (Math.abs(lat) > lim) continue;
      // crossing the centre of a two-way street: nobody coming the other way in the next 60 m
      if (!e.oneway && lat < .4) {
        const along = c.s + ahead;
        if (cars.some(q => q !== c && q.edge === e && q.dir !== c.dir && !q.dynamic && e.L - q.s > c.s - 5 && e.L - q.s < along + 60)) return false;
      }
      c.bypass = { o, edge: e, lat, until: c.s + ahead + (o.length || 4.6) / 2 + c.length / 2 + 5 };
      c.blockT = 0; return true;
    }
    return false;
  }
  function update(cars, dt, t, player) {
    // bucket cars by edge for following
    fleet = cars;
    const byEdge = new Map();
    for (const c of cars) if (!c.dynamic) { if (!byEdge.has(c.edge)) byEdge.set(c.edge, []); byEdge.get(c.edge).push(c); }
    // junction occupancy: a junction is held by one car from 14 m before it until 9 m after it; the hold sticks
    // until that car is through, then goes to the closest waiting car (others queue at the line)
    // a junction is claimed far enough out to stop at the line from cruising speed (7 m/s2): stop line + v^2/14 + 6 m
    const claimAt = c => Math.max(14, ((c.dir > 0 ? c.edge.stopB : c.edge.stopA) || 9) + c.speed * c.speed / 14 + 6);
    const inZone = (c, n) => !c.dynamic && (((c.dir > 0 ? c.edge.b : c.edge.a) === n && c.edge.L - c.s < claimAt(c) && c.atLight !== 'red') || ((c.dir > 0 ? c.edge.a : c.edge.b) === n && c.s < 9));
    for (const [n, h] of holds) if (!cars.includes(h) || !inZone(h, n)) holds.delete(n);
    for (const c of [...cars].sort((a, b) => (a.edge.L - a.s) - (b.edge.L - b.s))) {
      if (c.dynamic) continue;
      const inNode = c.dir > 0 ? c.edge.b : c.edge.a, outNode = c.dir > 0 ? c.edge.a : c.edge.b;
      if (c.s < 9 && !holds.has(outNode) && (outNode.deg || 0) > 2) holds.set(outNode, c);
      if (c.edge.L - c.s < claimAt(c) && c.atLight !== 'red' && c.atLight !== 'amber' && !holds.has(inNode) && (inNode.deg || 0) > 2) holds.set(inNode, c);
    }
    const holder = holds;
    const follow = (c, o, gap) => Math.max(0, o.speed + (gap - 4) / 1.3);
    for (const c of cars) {
      if (c.dynamic) continue;
      const e = c.edge, togo = e.L - c.s;
      let target = c.cruise;
      // the car ahead on this edge, same direction
      for (const o of byEdge.get(e) || []) {
        if (o === c || o.dir !== c.dir || Math.abs((o.lat ?? 0) - (c.lat ?? 0)) > 1.6) continue;   // the car ahead in this lane
        const gap = (o.s - c.s) - (c.length + o.length) / 2;
        if (o.s > c.s && gap < 40) target = Math.min(target, gap < 0 ? 0 : follow(c, o, gap));
      }
      // the street after the junction: choose it early and follow whoever is on it
      if (togo < 40 && c.next == null) c.next = nextEdge(c) || false;
      if (c.next) for (const o of byEdge.get(c.next.e) || []) {
        if (o === c || o.dir !== c.next.dir) continue;
        const gap = togo + o.s - (c.length + o.length) / 2;
        if (gap < 40) target = Math.min(target, gap < 0 ? 0 : follow(c, o, gap));
        // don't block the junction: no room past it for the whole car -> wait at the stop line
        if (o.s - o.length / 2 < c.length + 3 && o.speed < 2 && togo > 3) {
          const line = Math.max(9, (c.dir > 0 ? e.stopB : e.stopA) || 9);
          target = Math.min(target, Math.max(0, (togo - line) / 1.4));
        }
      }
      // any car (on any street: crossings the map does not join, merges, a car stopped across the lane) in the
      // corridor just ahead; when two cars see each other, the one later in the list gives way
      let blocker = null;
      if (c.bypass && (c.edge !== c.bypass.edge || c.s > c.bypass.until)) c.bypass = null;   // past it: back to the lane
      { const fx = Math.sin(c.heading), fz = Math.cos(c.heading), reach = c.length / 2 + 3 + c.speed * .9;
        for (let j = 0; j < cars.length; j++) {
          const o = cars[j]; if (o === c) continue;
          const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > reach + 8 || Math.abs(dz) > reach + 8) continue;
          if (Math.sin(o.heading) * fx + Math.cos(o.heading) * fz < -.7 && Math.abs(dx * fz - dz * fx) > 1.4) continue;   // oncoming, own lane
          const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx), halfO = o.length / 2;
          if (ahead <= 0 || ahead > reach + halfO || side > c.width + (o.width || 1) + .5) continue;
          // does o see c too? then only the earlier car in the list keeps going
          const ofx = Math.sin(o.heading), ofz = Math.cos(o.heading), oAhead = -dx * ofx - dz * ofz, oSide = Math.abs(-dx * ofz + dz * ofx);
          const mutual = oAhead > 0 && oAhead < (o.length || 4.6) / 2 + 3 + (o.speed || 0) * .9 + c.length / 2 && oSide < c.width + (o.width || 1) + .5;
          // priority: the car holding a junction it is in or entering, then the earlier car in the list
          const holdsAny = car => { const a = car.dir > 0 ? car.edge.b : car.edge.a, b2 = car.dir > 0 ? car.edge.a : car.edge.b; return holds.get(a) === car || holds.get(b2) === car; };
          const cH = holdsAny(c), oH = !o.dynamic && o.edge && holdsAny(o);
          if (mutual && (cH && !oH || (cH === oH && cars.indexOf(c) < j))) continue;
          if (!mutual && cH && !oH && o.speed < .5 && ahead > c.length / 2 + halfO + 1.5) { /* holder, stopped car well clear: keep the follow below */ }
          const gap = ahead - c.length / 2 - halfO;
          const still = (o.dynamic || o.wrecked) && Math.hypot(o.vx || 0, o.vz || 0) < .5 && Math.abs(o.w || 0) < .2;
          if (c.bypass && c.bypass.o === o) { target = Math.min(target, gap > .8 ? 2 : 0); continue; }   // creeping round it
          if (still && gap < 12) blocker = o;
          target = Math.min(target, gap < .5 ? 0 : Math.max(0, (o.speed || 0) * Math.max(0, ofx * fx + ofz * fz) + (gap - 2) / 1.2));
        }
      }
      // someone else is crossing the junction ahead: wait at the line
      { const node = c.dir > 0 ? e.b : e.a, h = holder.get(node);
        const line = Math.max(9, (c.dir > 0 ? e.stopB : e.stopA) || 9);   // the approach's stop line (clear of the other streets)
        if (h && h !== c && (node.deg || 0) > 2 && togo > 2.5) target = Math.min(target, Math.max(0, (togo - line) / 1.4)); }
      // signals at the node ahead
      const node = c.dir > 0 ? e.b : e.a;
      if (node.light && togo < 45) {
        const ap = node.light.approaches.find(a => a.e === e && a.end === (c.dir > 0 ? 1 : 0));
        if (ap) {
          const st = signal(node.light, ap.group, t), stopAt = togo - Math.max(5, e.w * .5 + 2.5, (c.dir > 0 ? e.stopB : e.stopA) || 0, stopBefore(ap, c));
          if (st === 'red' || (st === 'amber' && stopAt > c.speed * 1.2)) target = Math.min(target, Math.max(0, (stopAt - 1) / 1.4));
          c.atLight = st;
        }
      } else c.atLight = null;
      // a signal at the far end of a short next street (the stop line can be closer than the current junction)
      if (c.next && c.next.e.L < 45) {
        const ne = c.next.e, nn = c.next.dir > 0 ? ne.b : ne.a, end = c.next.dir > 0 ? 1 : 0;
        const ap = nn.light && nn.light.approaches.find(a => a.e === ne && a.end === end);
        if (ap) {
          const st = signal(nn.light, ap.group, t), stopAt = togo + ne.L - Math.max(5, ne.w * .5 + 2.5, stopBefore(ap, c));
          if (st === 'red' || (st === 'amber' && stopAt > c.speed * 1.2)) target = Math.min(target, Math.max(0, (stopAt - 1) / 1.4));
        }
      }
      // slow down near junctions
      if (togo < 14 && (node.deg || 0) > 2) target = Math.min(target, 7.5);
      // the player in front (in or near this lane)
      if (player) {
        const fx = Math.sin(c.targetHeading), fz = Math.cos(c.targetHeading), dx = player.x - c.x, dz = player.z - c.z;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (c.bypass && c.bypass.o === PLAYER) { if (ahead > 0 && ahead < 30 && side < 2.6) target = Math.min(target, ahead - c.length / 2 - 2.3 > .8 ? 2 : 0); }
        else if (ahead > 0 && ahead < 30 && side < 2.6) {
          target = Math.min(target, Math.max(0, (ahead - c.length / 2 - 4) / 1.4));
          if (Math.abs(player.speed || 0) < .5 && ahead < 16) blocker = Object.assign(PLAYER, { x: player.x, z: player.z, heading: player.heading, width: 1, length: 4.6 });
        }
      }
      // v110.43 a wreck or a stopped player in the lane: wait a moment, then pull round it when the other side is clear;
      // everyone slows past a wreck
      if (blocker && !c.bypass && c.speed < .6) { c.blockT = (c.blockT || 0) + dt; if (c.blockT > 2.5) tryBypass(c, blocker, cars); }
      else if (!blocker) c.blockT = 0;
      if (c.bypass) target = Math.min(target, 4.5);
      for (const o of cars) if (o.wrecked && Math.abs(o.x - c.x) < 28 && Math.abs(o.z - c.z) < 28) { target = Math.min(target, 5.5); break; }
      c.braking = target < c.speed - .3;
      c.speed += Math.max(-7 * dt, Math.min(2.4 * dt, target - c.speed));
      if (c.speed < 0) c.speed = 0;
      const before = { s: c.s, edge: c.edge, dir: c.dir, next: c.next, x: c.x, z: c.z, heading: c.heading, lat: c.lat, recycle: c.recycle };
      c.s += c.speed * dt;
      c.wheelTravel = (c.wheelTravel || 0) + c.speed * dt;
      if (c.s >= e.L) {
        const nx = c.next || nextEdge(c); c.next = null;
        if (!nx) { c.recycle = true; c.s = e.L - .01; c.speed = 0; }
        else { const over = c.s - e.L; c.edge = nx.e; c.dir = nx.dir; c.s = Math.min(over, nx.e.L - .1); c.cruise = nx.e.speed * (.85 + rnd() * .25); }
      }
      pose(c, dt);
      // turn smoothly toward the lane direction (and into a lane change: +lat is to the right, which turns the nose right)
      const th = c.targetHeading - Math.atan2(c.latVel || 0, Math.max(c.speed, 1.5)) * .8;
      const dh = Math.atan2(Math.sin(th - c.heading), Math.cos(th - c.heading));
      c.heading += dh * Math.min(1, dt * 6);
      c._before = before;
      c.stopped = c.speed < .3 ? c.stopped + dt : 0;
      if (c.stopped > 40 && c.atLight !== 'red') c.recycle = true;   // gridlocked: respawn elsewhere
    }
    // last resort, after everyone has moved: two cars that were apart and now overlap. One goes back; if the other has
    // moved into that place too, both go back (v110.82: two cars moving into each other in the same step were both let
    // through). Going back can meet a third car, so repeat until nothing changes; each car goes back at most once, and
    // if everyone went back they would all be where they were.
    const undone = new Set(), was = c => !c.dynamic && c._before && !undone.has(c) ? c._before : c;
    const moved = c => { const b = was(c); return b !== c && (b.x !== c.x || b.z !== c.z || b.heading !== c.heading); };
    const undo = c => { const b = c._before; Object.assign(c, { s: b.s, edge: b.edge, dir: b.dir, next: b.next, x: b.x, z: b.z, heading: b.heading, lat: b.lat, speed: 0, recycle: b.recycle }); c.targetHeading = c.heading; undone.add(c); };
    for (let changed = true; changed;) {
      changed = false;
      for (const c of cars) for (const o of cars) {
        if (!moved(c)) break;
        const r = (c.length + o.length) / 2 + 3;   // two 11 m buses touch with their centres 10 m apart
        if (o === c || o.x === undefined || Math.abs(o.x - c.x) > r || Math.abs(o.z - c.z) > r || !boxesOverlap(c, o)) continue;
        const b = was(o); if (boxesOverlap(was(c), b === o ? o : { ...b, length: o.length, width: o.width }, 0, c)) continue;   // already touching before this step
        undo(c); changed = true;
        if (moved(o) && boxesOverlap(c, o)) undo(o);
      }
    }
  }
  return { place, update, pose, randomEdge, setFleet: list => { fleet = list; } };
}

/* Parking slots: along residential/unclassified streets (both kerbs, every ~6.5 m, only where the kerb side is
 * pavement or lawn and not a driveway into a building) and in the mapped lots (rows of 2.6 m bays). */
/* v110.83: marked bays beside the small streets. The same bays every time, as the curb stops for each one and its lines
 * are drawn (grove-relief.mjs, playcanvas-grove.mjs) and cars park in it. A bay keeps clear of driveways, other streets,
 * turning circles, I-95's entrances and other bays. */
export const BAY = { length: 6, depth: 2.15, at: 1.1 };   // at: from the road's edge to the middle of the parked car
export function parkingBays(data, raster, design = null) {
  let seed = 8311; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bays = [];
  const near = (p, pts) => { let m = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * k - p[0], a[1] + dz * k - p[1])); } return m; };
  const boxed = pts => [Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[1]))];
  const lines = [...(raster.driveways || []).map(p => ({ p, d: 2 })), ...(raster.accessLanes || []).map(p => ({ p, d: 2.2 })), ...data.roads.map(r => ({ p: r.p, d: r.w / 2 + .3, r })),
    ...(design?.i95?.mouths || []).flatMap(m => m.polys.map(q => ({ p: [...q, q[0]], d: 1 })))].map(l => ({ ...l, b: boxed(l.p) }));
  for (const r of data.roads) {
    if (r.c !== 'residential' && r.c !== 'unclassified') continue;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 14) continue;
      const h = hd(a, b), fx = Math.sin(h), fz = Math.cos(h);
      for (let t = 7; t < l - 7; t += 6.5) for (const side of [-1, 1]) {
        if (rnd() > .24) continue;
        const rx = -fz * side, rz = fx * side, P = (u, v) => [a[0] + fx * (t + u) + rx * (r.w / 2 + v), a[1] + fz * (t + u) + rz * (r.w / 2 + v)];
        const pts = []; for (const u of [-3.2, -1.6, 0, 1.6, 3.2]) for (const v of [.9, 1.5, BAY.depth]) pts.push(P(u, v));
        if (!pts.every(p => { const c = raster.at(p[0], p[1]); return c === S.PAVE || c === S.GRASS; })) continue;
        if (pts.some(p => lines.some(q => q.r !== r && p[0] > q.b[0] - 9 && p[0] < q.b[1] + 9 && p[1] > q.b[2] - 9 && p[1] < q.b[3] + 9 && near(p, q.p) < q.d))) continue;
        const [x, z] = P(0, BAY.at);
        if ((raster.culdesacs || []).some(c => Math.hypot(c.x - x, c.z - z) < c.r + 7) || bays.some(q => Math.hypot(q.x - x, q.z - z) < 6.6)) continue;
        bays.push({ x, z, heading: side > 0 ? h : h + Math.PI, kerb: true, a: P(-BAY.length / 2, 0), b: P(BAY.length / 2, 0), out: [rx, rz], road: r });
      }
    }
  }
  return bays;
}
export function parkingSlots(data, raster, rnd = Math.random, bays = parkingBays(data, raster), stalls = null) {
  const slots = bays.map(({ x, z, heading }) => ({ x, z, heading, kerb: true }));
  // v110.84: the marked stalls in the car parks (grove-lots.mjs), about half taken
  if (stalls) { for (const s of stalls) if (rnd() < .55) slots.push({ x: s.x, z: s.z, heading: s.heading, kerb: false }); return slots; }
  const free = (x, z, r = 2.6) => { for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const c = raster.at(x + dx, z + dz); if (c === S.BUILDING || c === S.WATER || c === S.OUT || c === S.DIRT) return false; } return true; };
  for (const p of data.parking) {
    const xs = p.p.map(q => q[0]), zs = p.p.map(q => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    if ((x1 - x0) * (z1 - z0) > 60000) continue;
    for (let z = z0 + 3; z < z1 - 3; z += 6) for (let x = x0 + 2; x < x1 - 2; x += 2.7) {
      if (rnd() > .6 || raster.at(x, z) !== S.PAVE || !inside(p.p, x, z) || !free(x, z, 2.6)) continue;
      slots.push({ x, z, heading: (Math.floor((z - z0) / 6) % 2) * Math.PI, kerb: false });
    }
  }
  return slots;
}
function inside(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; }

/* Footpaths for pedestrians: the mapped paths (parks, waterfront) plus the sidewalks of main streets. */
export function walkways(data, raster) {
  const out = [];
  for (const p of data.paths) if (p.p.length > 1) out.push(p.p);
  for (const r of data.roads) {
    if (!MAJOR.has(r.c) || r.p.length < 2) continue;
    for (const side of [-1, 1]) {
      const pts = r.p.map((q, i) => { const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], h = hd(a, b), off = r.w / 2 + 1.6;
        return [q[0] - Math.cos(h) * off * side, q[1] + Math.sin(h) * off * side]; });
      const ok = pts.filter(q => { const c = raster.at(q[0], q[1]); return c === S.PAVE || c === S.GRASS; }).length > pts.length * .7;
      if (ok) out.push(pts);
    }
  }
  return out.map(pts => { const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, len, L: len.at(-1) }; })
    .filter(w => w.L > 15);
}
export function walkPose(w, s) {
  let i = 1; while (i < w.len.length - 1 && w.len[i] < s) i++;
  const a = w.pts[i - 1], b = w.pts[i], t = (s - w.len[i - 1]) / Math.max(1e-6, w.len[i] - w.len[i - 1]);
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, heading: hd(a, b) };
}
