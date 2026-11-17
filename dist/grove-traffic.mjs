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
          const a = nodeOf(pts[0]), b = nodeOf(pts.at(-1));
          const e = { id: edges.length, a, b, pts, len, L: len.at(-1), w: r.w, oneway: !!r.o, cls: r.c, name: r.n, speed: TRAFFIC_CLASSES[r.c] };
          // a street that runs off the drivable map (clipped at the I-95 edge) is not used
          const mid = pts[Math.floor(pts.length / 2)];
          if (!raster || raster.at(mid[0], mid[1]) === S.ROAD) {
            edges.push(e);
            a.out.push({ e, dir: 1 }); if (!e.oneway) b.out.push({ e, dir: -1 });
            if (MAJOR.has(r.c)) { a.major++; b.major++; }
          }
        }
        run = [r.p[i]];
      }
    }
  }
  // degree including incoming one-way edges
  for (const e of edges) { e.a.deg = (e.a.deg || 0) + 1; e.b.deg = (e.b.deg || 0) + 1; }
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

// position on an edge at distance s (from a), with a lateral offset to the right of travel in direction dir
export function poseOn(e, s, dir, lateral) {
  const d = dir > 0 ? s : e.L - s;
  let i = 1; while (i < e.len.length - 1 && e.len[i] < d) i++;
  const a = e.pts[i - 1], b = e.pts[i], t = (d - e.len[i - 1]) / Math.max(1e-6, e.len[i] - e.len[i - 1]);
  const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
  const h = dir > 0 ? hd(a, b) : hd(b, a);
  return { x: x - Math.cos(h) * lateral, z: z + Math.sin(h) * lateral, heading: h };
}
export const laneOf = e => e.oneway ? Math.min(1.6, e.w / 4) * 0 : Math.max(1.3, Math.min(3.2, e.w / 4));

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
  function place(car, near, minD, maxD) {
    const e = randomEdge(near, minD, maxD) || randomEdge(near, 0, maxD * 2) || usable[0];
    const dir = e.oneway ? 1 : rnd() < .5 ? 1 : -1;
    Object.assign(car, { edge: e, dir, s: 2 + rnd() * Math.max(1, e.L - 4), speed: e.speed * .6, cruise: e.speed * (.85 + rnd() * .25), dynamic: false, external: true, stopped: 0, w: 0 });
    pose(car); car.heading = car.targetHeading;
  }
  function pose(car) {
    const p = poseOn(car.edge, car.s, car.dir, laneOf(car.edge));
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
  function update(cars, dt, t, player) {
    // bucket cars by edge for following
    const byEdge = new Map();
    for (const c of cars) if (!c.dynamic) { if (!byEdge.has(c.edge)) byEdge.set(c.edge, []); byEdge.get(c.edge).push(c); }
    for (const c of cars) {
      if (c.dynamic) continue;
      const e = c.edge, togo = e.L - c.s;
      let target = c.cruise;
      // the car ahead on this edge, same direction
      for (const o of byEdge.get(e) || []) {
        if (o === c || o.dir !== c.dir) continue;
        const gap = (o.s - c.s) - (c.length + o.length) / 2;
        if (gap > -1 && o.s > c.s && gap < 40) target = Math.min(target, Math.max(0, o.speed + (gap - 4) / 1.3));
      }
      // signals at the node ahead
      const node = c.dir > 0 ? e.b : e.a;
      if (node.light && togo < 45) {
        const ap = node.light.approaches.find(a => a.e === e && a.end === (c.dir > 0 ? 1 : 0));
        if (ap) {
          const st = signal(node.light, ap.group, t), stopAt = togo - Math.max(5, e.w * .5 + 2.5);
          if (st === 'red' || (st === 'amber' && stopAt > c.speed * 1.2)) target = Math.min(target, Math.max(0, (stopAt - 1) / 1.4));
          c.atLight = st;
        }
      } else c.atLight = null;
      // slow down near junctions
      if (togo < 14 && (node.deg || 0) > 2) target = Math.min(target, 7.5);
      // the player in front (in or near this lane)
      if (player) {
        const fx = Math.sin(c.targetHeading), fz = Math.cos(c.targetHeading), dx = player.x - c.x, dz = player.z - c.z;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (ahead > 0 && ahead < 30 && side < 2.6) target = Math.min(target, Math.max(0, (ahead - c.length / 2 - 4) / 1.4));
      }
      c.braking = target < c.speed - .3;
      c.speed += Math.max(-7 * dt, Math.min(2.4 * dt, target - c.speed));
      if (c.speed < 0) c.speed = 0;
      c.s += c.speed * dt;
      c.wheelTravel = (c.wheelTravel || 0) + c.speed * dt;
      if (c.s >= e.L) {
        const nx = nextEdge(c);
        if (!nx) { c.recycle = true; c.s = e.L - .01; c.speed = 0; }
        else { const over = c.s - e.L; c.edge = nx.e; c.dir = nx.dir; c.s = Math.min(over, nx.e.L - .1); c.cruise = nx.e.speed * (.85 + rnd() * .25); }
      }
      pose(c);
      // turn smoothly toward the lane direction
      const dh = Math.atan2(Math.sin(c.targetHeading - c.heading), Math.cos(c.targetHeading - c.heading));
      c.heading += dh * Math.min(1, dt * 6);
      c.stopped = c.speed < .3 ? c.stopped + dt : 0;
    }
  }
  return { place, update, pose, randomEdge };
}

/* Parking slots: along residential/unclassified streets (both kerbs, every ~6.5 m, only where the kerb side is
 * pavement or lawn and not a driveway into a building) and in the mapped lots (rows of 2.6 m bays). */
export function parkingSlots(data, raster, rnd = Math.random) {
  const slots = [];
  const free = (x, z, r = 2.6) => { for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const c = raster.at(x + dx, z + dz); if (c === S.BUILDING || c === S.WATER || c === S.OUT || c === S.DIRT) return false; } return true; };
  for (const r of data.roads) {
    if (r.c !== 'residential' && r.c !== 'unclassified') continue;
    let acc = 0;
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 8) { acc += l; continue; }
      const h = hd(a, b);
      for (let t = 6; t < l - 6; t += 6.5) {
        if (rnd() > .42) continue;
        for (const side of [-1, 1]) {
          if (rnd() > .5) continue;
          const off = r.w / 2 + 1.1, x = a[0] + (b[0] - a[0]) * t / l - Math.cos(h) * off * side, z = a[1] + (b[1] - a[1]) * t / l + Math.sin(h) * off * side;
          const c = raster.at(x, z);
          if ((c === S.PAVE || c === S.GRASS) && free(x, z, 1.4)) slots.push({ x, z, heading: h + (side < 0 ? Math.PI : 0), kerb: true });
        }
      }
      acc += l;
    }
  }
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
