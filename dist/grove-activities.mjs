/* Claude (Coconut Grove gameplay slice): the two activities' content and rules, pure (no PlayCanvas, no DOM) so the
 * activity builder (tools/grove/build-activities.mjs), the Node tests (tools/grove/activities-test.mjs) and the page
 * (grove-activities-page.mjs) share one source.
 *
 *  1. Bayshore Precision: a signed point-to-point course on real streets, in three sections:
 *     Launch & Brake (South Bayshore Drive into the hard right onto SW 27th Avenue, with a speed trap at the turn),
 *     Cornelia Corners (the winding residential Cornelia Drive and the Tigertail hairpin, apex gates) and
 *     Clean Line (Tigertail Avenue and SW 27th Avenue north to a stop box by the garage drive, where contacts and
 *     running off the road cost double). Score = time + penalties - stop bonus; medals per tier; best kept per tier.
 *  2. Chop Shop deliveries: curated hot spots where parked cars are always waiting, named escape routes from each to
 *     the drop-off, and an objective tracker that says what to do next and why a delivery failed.
 *
 * Coordinates are world metres (x, z); heading h faces (sin h, cos h). The minimap draws +x to the west and +z to the
 * north, so compass words are avoided here: directions are given by street names and landmarks. */
import { streetGraph, pathLength } from './grove-street-graph.mjs';

export const ACTIVITY_VERSION = 1;
const kmh = v => v / 3.6;

/* ------------------------------------------------------------------------------------------------- the course */
export const PRECISION = {
  id: 'bayshore-precision', name: 'Bayshore Precision',
  // the streets it follows, in order (routed on the all-roads graph without service lanes)
  via: [[-440, 94], [-260, -143], [-258, -78], [-254, 41], [-254, 128], [-256, 156], [-256, 200], [-272, 206], [-290, 223], [-347, 271], [-468, 128]],
  // the start box is centred `startBack` m before the start line; the stop box `stopAfter` m past the finish line
  startBack: 7, stopAfter: 13,
  marks: [
    { id: 'start', kind: 'start', at: [-432, 84], name: 'Start' },
    { id: 'bay1', kind: 'gate', at: [-354, -22], name: 'Bayshore', section: 'brake' },
    { id: 'trap', kind: 'trap', at: [-279, -122], name: '27th Avenue turn', section: 'brake' },
    { id: 'c1', kind: 'apex', at: [-257, 60], name: '27th Avenue split', section: 'corner' },
    { id: 'c2', kind: 'apex', at: [-259, 199], name: 'Tigertail curl', section: 'corner' },
    { id: 'c3', kind: 'apex', at: [-270, 205], name: 'Tigertail S', section: 'corner' },
    { id: 'c4', kind: 'apex', at: [-351, 266], name: 'Darwin turn', section: 'corner' },
    { id: 'l1', kind: 'gate', at: [-397, 212], name: 'Darwin Street', section: 'clean' },
    { id: 'finish', kind: 'finish', at: [-448, 151], name: 'Finish', section: 'clean' }
  ],
  sections: [
    { id: 'brake', name: 'Launch & Brake', test: 'braking', from: 'start', to: 'trap',
      brief: 'Full throttle up the Bayshore carriageway, then brake inside the red-and-white box: the trap at the 27th Avenue turn has a speed limit.' },
    { id: 'corner', name: 'Tigertail Corners', test: 'cornering', from: 'trap', to: 'c4',
      brief: 'Four apex gates: the 27th Avenue split, the Tigertail curl, the Tigertail S and the turn into Darwin Street. Pass between each pair of pylons.' },
    { id: 'clean', name: 'Clean Line', test: 'clean driving', from: 'c4', to: 'finish',
      brief: 'Darwin Street between the parked cars to the chequered line: contacts and wheels off the road cost double here. Then stop in the box before Bayshore.' }
  ],
  // braking boards before the trap (metres to go)
  boards: [150, 100, 50]
};

/* tiers: the trap limit, what each fault costs, what voids a run, the stop bonus, and the cars allowed */
export const TIERS = {
  rookie: { id: 'rookie', name: 'Rookie', trap: kmh(70), trapCost: .1, contact: 1, offroad: .5, miss: 5, wide: 2, voidMiss: false, maxContacts: Infinity,
    stopTol: 3, stopBonus: 2, ownCarOnly: false, medalK: [1.18, 1.38, 1.7] },
  pro: { id: 'pro', name: 'Pro', trap: kmh(55), trapCost: .25, contact: 2, offroad: 1, miss: 10, wide: 4, voidMiss: false, maxContacts: 6,
    stopTol: 2, stopBonus: 3, ownCarOnly: false, medalK: [1.08, 1.22, 1.45] },
  master: { id: 'master', name: 'Master', trap: kmh(45), trapCost: .5, contact: 3, offroad: 2, miss: 0, wide: 6, voidMiss: true, maxContacts: 3,
    stopTol: 1, stopBonus: 4, ownCarOnly: true, medalK: [1.03, 1.12, 1.3] }
};
export const TIER_IDS = ['rookie', 'pro', 'master'];

/* who may enter (checked at the start and through the run) */
export const RESTRICTIONS = {
  precision: [
    'Cars only: bikes (Ninja H2) cannot start.',
    'No flight: the Roadster may run, but lifting off on its jets voids the run.',
    'No police: you cannot start while wanted, and a wanted star during the run voids it.',
    'Master: your own garage car only (no stolen cars), so times compare like for like.'
  ],
  chop: [
    'Stolen cars only: parked cars and stopped traffic, taken with the driver fight and the hotwire timing.',
    'Not your own car, and not the Ninja or the Roadster (they are garage cars).',
    'The police must be lost before the counter will deal; every scratch lowers the payout (up to 65%).'
  ]
};

/* ------------------------------------------------------------------------------------------------ Chop Shop */
// hot spots: where parked cars always wait (fixed kerbside and lot slots, filled by the page's parking pool)
export const HOTSPOTS = [
  { id: 'lot72', name: 'Lot 72 (Aviation Avenue)', at: [-639, 187], kind: 'lot', why: 'A big lot by Aviation Avenue: lots of cars, far from the shop (long delivery, three ways back).' },
  { id: 'marina', name: 'Dinner Key Marina lot', at: [-476, -317], kind: 'lot', why: 'The marina car park behind City Hall: two ways out, through the park or along Pan American Drive.' },
  { id: 'florida', name: 'Florida Avenue kerbside', at: [16, -100], kind: 'kerb', why: 'Quiet residential kerbs past Mary Street: a short run down busy Mary Street, or the long Grand Avenue loop.' }
];
// escape routes to the drop-off; `via` points are routed on the street graph. `service` allows service lanes.
export const ESCAPES = [
  { id: 'lot72-bayshore', from: 'lot72', name: 'Bayshore Run', style: 'fast',
    via: [[-639, 187], [-650, 268], [-468, 128], [-361, -13], [-260, -143]],
    note: 'Straight up the one-way Bayshore carriageway: fastest, but in plain sight of any unit behind you.' },
  { id: 'lot72-darwin', from: 'lot72', name: 'Darwin Back Streets', style: 'cover',
    via: [[-639, 187], [-478, 116], [-347, 271], [-290, 223], [-256, 180], [-254, 41]],
    note: 'Darwin Street and the Tigertail curl, then 27th Avenue past the garage: slower, but buildings and trees break line of sight. About 110 m runs against a one-way.' },
  { id: 'lot72-charthouse', from: 'lot72', name: 'Charthouse Waterfront', style: 'shortcut',
    via: [[-639, 187], [-660, -47], [-426, 76], [-361, -13], [-260, -143]],
    note: 'The marina service lane past the boat yards: tight, few police, rejoins Bayshore at Pan American Drive.' },
  { id: 'marina-park', from: 'marina', name: 'Regatta Park Cut', style: 'cover',
    via: [[-476, -317], [-316, -317], [-263, -216], [-261, -162]],
    note: 'The park road round Regatta Park to the quiet end of 27th Avenue: the shortest delivery of all.' },
  { id: 'marina-panam', from: 'marina', name: 'Pan American', style: 'fast',
    via: [[-476, -317], [-557, -193], [-481, -122], [-378, -15], [-361, -13], [-260, -143]],
    note: 'Pan American Drive to Bayshore: wide and quick, long sight lines for the police.' },
  { id: 'florida-mary', from: 'florida', name: 'Mary Street', style: 'fast',
    via: [[16, -100], [-52, -95], [-54, -143], [-122, -259], [-223, -194], [-261, -162]],
    note: 'Mary Street to the Bayshore carriageway toward the shop: short and busy.' },
  { id: 'florida-grand', from: 'florida', name: 'Grand Avenue Loop', style: 'decoy',
    via: [[16, -100], [-52, -95], [-54, -143], [-63, -192], [30, -204], [-1, -397], [-122, -259], [-223, -194], [-261, -162]],
    note: 'Out along Grand Avenue and back down McFarlane and Bayshore: twice the distance, for shaking a unit off before the shop.' }
];
export const RECOMMENDED = { precision: 'rookie', chop: 'lot72-darwin' };

/* ----------------------------------------------------------------------------------------------- the builder */
const lerp = (a, b, t) => a + (b - a) * t;
function resample(pts, step) {
  const out = [[pts[0][0], pts[0][1]]]; let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    let d = step - carry;
    while (d <= L) { out.push([lerp(a[0], b[0], d / L), lerp(a[1], b[1], d / L)]); d += step; }
    carry = L - (d - step);
  }
  const last = pts.at(-1); if (Math.hypot(last[0] - out.at(-1)[0], last[1] - out.at(-1)[1]) > step * .3) out.push([last[0], last[1]]);
  return out;
}
// a path as arrays with cumulative distance and the road width at each sample
function pathOf(route, step = 2) {
  const pts = resample(route.map(p => [p.x, p.z]), step), widths = route.map(p => p.w || 7);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // width: of the nearest original vertex's road
  const W = pts.map(p => { let bi = 0, bd = Infinity; route.forEach((q, i) => { const d = Math.hypot(q.x - p[0], q.z - p[1]); if (d < bd) { bd = d; bi = i; } }); return widths[bi]; });
  const names = pts.map(p => { let bn = '', bd = Infinity; for (const q of route) { const d = Math.hypot(q.x - p[0], q.z - p[1]); if (d < bd) { bd = d; bn = q.name; } } return bn; });
  return { pts, S, W, names, length: S.at(-1) };
}
export function nearestOnPath(path, x, z, from = 0, to = path.pts.length - 1) {
  let bi = from, bd = Infinity;
  for (let i = Math.max(0, from); i <= Math.min(path.pts.length - 1, to); i++) { const d = (path.pts[i][0] - x) ** 2 + (path.pts[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return { i: bi, d: Math.sqrt(bd) };
}
const tangentAt = (path, i) => { const a = path.pts[Math.max(0, i - 2)], b = path.pts[Math.min(path.pts.length - 1, i + 2)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
// a point on the path at distance s, and its heading
export function pointAt(path, s) {
  s = Math.max(0, Math.min(path.length, s));
  let i = 1; while (i < path.S.length - 1 && path.S[i] < s) i++;
  const t = (s - path.S[i - 1]) / ((path.S[i] - path.S[i - 1]) || 1), a = path.pts[i - 1], b = path.pts[i];
  return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), heading: Math.atan2(b[0] - a[0], b[1] - a[1]), w: path.W[i], i };
}
export const roundPts = pts => pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);

/* everything the page and the handoff need, built from the map data (and the live Chop Shop, which the world places) */
// the asphalt either side of (x, z) across heading h: distances to the left and right road edges (codeAt: the raster's
// exact surface code; road and kerb count, gaps under .75 m are bridged)
export function roadSpan(codeAt, road, x, z, h, max = 14) {
  const lx = Math.cos(h), lz = -Math.sin(h), edge = sd => { let last = 0, gap = 0; for (let u = .25; u <= max; u += .25) { if (road.includes(codeAt(x + lx * u * sd, z + lz * u * sd))) { last = u; gap = 0; } else if ((gap += .25) > .75) break; } return last; };
  return { left: edge(1), right: edge(-1) };
}
export function buildActivities(data, { chopShop = null, drivable = null, codeAt = null, road = [], bad = [] } = {}) {
  // drivable(ax, az, bx, bz): false where a solid (a wall, a building) crosses a mapped road segment
  const graph = streetGraph(data, { skip: ['service', 'track', 'construction'], drivable });
  const graphAll = streetGraph(data, { skip: ['track', 'construction'], cost: { service: 2.5 }, drivable, wrongWay: 2.5 });
  // --- the precision course
  const route = graph.route(PRECISION.via);
  if (!route) throw new Error('precision course: no route');
  const path = pathOf(route, 2);
  const gates = PRECISION.marks.map(m => {
    const n = nearestOnPath(path, m.at[0], m.at[1]), p = path.pts[n.i], h = tangentAt(path, n.i);
    return { ...m, x: p[0], z: p[1], heading: h, s: path.S[n.i], half: path.W[n.i] / 2 + (m.kind === 'apex' ? .6 : 1.4), street: path.names[n.i] };
  }).sort((a, b) => a.s - b.s);
  // with the raster: centre each gate on the real asphalt and size it to the road edges (pylons just off the road)
  if (codeAt) for (const q of gates) {
    const sp = roadSpan(codeAt, road, q.x, q.z, q.heading), off = (sp.left - sp.right) / 2, lx = Math.cos(q.heading), lz = -Math.sin(q.heading);
    if (sp.left + sp.right > 3) { q.x += lx * off; q.z += lz * off; q.half = (sp.left + sp.right) / 2 + (q.kind === 'apex' ? .35 : .9); q.road = +(sp.left + sp.right).toFixed(1); }
  }
  const g = id => gates.find(q => q.id === id);
  const start = pointAt(path, g('start').s - PRECISION.startBack), stop = pointAt(path, Math.min(path.length - 3, g('finish').s + PRECISION.stopAfter));
  for (const b of codeAt ? [start, stop] : []) { const sp = roadSpan(codeAt, road, b.x, b.z, b.heading), off = (sp.left - sp.right) / 2;
    if (sp.left + sp.right > 3) { b.x += Math.cos(b.heading) * off; b.z -= Math.sin(b.heading) * off; b.w = Math.min(sp.left + sp.right, 9); } }
  const sections = PRECISION.sections.map(sec => ({ ...sec, s0: g(sec.from).s, s1: g(sec.to).s, length: Math.round(g(sec.to).s - g(sec.from).s),
    streets: [...new Set(path.names.filter((_, i) => path.S[i] >= g(sec.from).s && path.S[i] <= g(sec.to).s))] }));
  const trap = g('trap');
  const brakeBox = { s0: trap.s - 40, s1: trap.s - 2 };
  const boards = PRECISION.boards.map(d => ({ d, ...pointAt(path, trap.s - d) }));
  const precision = {
    id: PRECISION.id, name: PRECISION.name, length: Math.round(g('finish').s - g('start').s),
    start: { x: start.x, z: start.z, heading: start.heading, w: start.w, box: [6, 5.2] },
    finish: { x: g('finish').x, z: g('finish').z, heading: g('finish').heading },
    stop: { x: stop.x, z: stop.z, heading: stop.heading, w: stop.w, box: [3.4, 6] },
    gates, sections, brakeBox, boards, path: { pts: path.pts, S: path.S, W: path.W, names: path.names, length: path.length },
    streets: [...new Set(path.names)]
  };
  // --- Chop Shop: hot spots and escape routes to the drop-off approach
  const shop = chopShop ? { x: chopShop.x, z: chopShop.z, heading: chopShop.heading, approach: chopShop.approach, counter: chopShop.counter } : null;
  const toShop = shop ? shop.approach : [-255, -123];
  const hotspots = HOTSPOTS.map(h => ({ ...h, slots: hotspotSlots(data, h).filter(sl => !codeAt || ![...road, ...bad].includes(codeAt(sl.x, sl.z))) }));
  const escapes = ESCAPES.map(e => {
    const r = graphAll.route([...e.via, toShop]);
    if (!r) return { ...e, pts: null, length: 0, streets: [] };
    const pts = r.map(p => [p.x, p.z]); if (shop) pts.push([shop.x + Math.sin(shop.heading) * 2, shop.z + Math.cos(shop.heading) * 2]);
    const streets = []; for (const p of r) { const n = p.name; if (n && streets.at(-1) !== n && !/^(service|secondary|secondary_link|tertiary_link)$/.test(n)) streets.push(n); }
    const wrongWay = Math.round(r.reduce((a, p, i) => a + (i && p.wrong ? Math.hypot(p.x - r[i - 1].x, p.z - r[i - 1].z) : 0), 0));
    return { ...e, pts: roundPts(pts), length: Math.round(pathLength(r)), streets, wrongWay };
  });
  return { version: ACTIVITY_VERSION, precision, chop: { shop, hotspots, escapes, recommended: RECOMMENDED.chop }, tiers: TIERS, restrictions: RESTRICTIONS };
}

/* fixed parked-car slots at a hot spot: a lot gets a row along its longest edge, a kerb its residential street */
function hotspotSlots(data, h) {
  const slots = [];
  if (h.kind === 'lot') {
    let best = null; for (const p of data.parking) { const c = p.p.reduce((m, q) => [m[0] + q[0] / p.p.length, m[1] + q[1] / p.p.length], [0, 0]), d = Math.hypot(c[0] - h.at[0], c[1] - h.at[1]); if (d < 60 && (!best || d < best.d)) best = { p, d, c }; }
    if (!best) return slots;
    const P = best.p.p; let bi = 0, bl = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; bi = i; } }
    const a = P[bi], b = P[(bi + 1) % P.length], hd = Math.atan2(b[0] - a[0], b[1] - a[1]);
    // inward normal: toward the lot's centre
    let nx = Math.cos(hd), nz = -Math.sin(hd); if ((best.c[0] - a[0]) * nx + (best.c[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
    for (let t = 4; t < bl - 4 && slots.length < 6; t += 3) {
      const x = a[0] + (b[0] - a[0]) * t / bl + nx * 3.2, z = a[1] + (b[1] - a[1]) * t / bl + nz * 3.2;
      slots.push({ x, z, heading: Math.atan2(-nx, -nz), kerb: false, hotspot: h.id });
    }
  } else {
    // kerbside along the nearest residential street, both sides, every 7 m
    let best = null; for (const r of data.roads) { if (r.c !== 'residential') continue; for (const p of r.p) { const d = Math.hypot(p[0] - h.at[0], p[1] - h.at[1]); if (d < 80 && (!best || d < best.d)) best = { r, d }; } }
    if (!best) return slots;
    const pts = resample(best.r.p, 7);
    for (let i = 1; i < pts.length - 1 && slots.length < 6; i += 2) {
      const a = pts[i - 1], b = pts[i + 1], hd = Math.atan2(b[0] - a[0], b[1] - a[1]), off = best.r.w / 2 + 1.1;
      for (const side of [1, -1]) slots.push({ x: pts[i][0] - Math.cos(hd) * off * side, z: pts[i][1] + Math.sin(hd) * off * side, heading: hd + (side < 0 ? Math.PI : 0), kerb: true, hotspot: h.id });
    }
  }
  return slots;
}

/* the runtime course from dist/grove-activities.json (what the page loads): distances rebuilt from the polyline */
export function courseFromJson(J) {
  const P = J.precision, pts = P.path.pts, S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const W = pts.map(() => 7);
  const path = { pts, S, W, length: S.at(-1) };
  const gates = P.gates.map(g => ({ ...g, half: g.halfWidth, s: S[nearestOnPath(path, g.x, g.z).i] })).sort((a, b) => a.s - b.s);
  for (const g of gates) { const i = nearestOnPath(path, g.x, g.z).i; for (let k = Math.max(0, i - 6); k <= Math.min(pts.length - 1, i + 6); k++) W[k] = Math.max(W[k], (g.half - (g.kind === 'apex' ? .6 : 1.4)) * 2); }
  const g = id => gates.find(q => q.id === id), startS = g('start').s;
  const sections = P.sections.map(sec => ({ ...sec, s0: g(sec.from).s, s1: g(sec.to).s }));
  const trapS = g('trap').s, boards = (P.boards || []).map(b => { const p = pointAt(path, trapS - b.metresToTrap); return { d: b.metresToTrap, x: p.x, z: p.z, heading: p.heading, w: 7 }; });
  return { ...P, path, gates, sections, boards, brakeBox: { s0: startS + P.brakeBox.from, s1: startS + P.brakeBox.to } };
}

/* ------------------------------------------------------------------------------------------- the precision run
 * makePrecisionRun(course, tierId) -> run; run.update(sample, dt) once a frame, returns events:
 *   { kind: 'armed' | 'count' | 'go' | 'falsestart' | 'gate' | 'trap' | 'miss' | 'wide' | 'section' | 'void' | 'finish' | 'result', ... }
 * sample = { x, z, speed (m/s), heading, contacts (cumulative counter), onRoad, airborne, wanted, bike, ownCar, place, mode } */
export function checkEntry(sample, tier) {
  if (sample.place !== 'roam' || sample.mode !== 'driving') return 'Drive to the start box on South Bayshore Drive.';
  if (sample.bike) return 'Cars only: bikes cannot run Bayshore Precision.';
  if (sample.wanted) return 'Lose the police first.';
  if (sample.airborne) return 'Land first: flying voids the run.';
  if (tier.ownCarOnly && !sample.ownCar) return 'Master needs your own garage car.';
  return null;
}
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function inStartBox(course, s) {
  const st = course.start, dx = s.x - st.x, dz = s.z - st.z, fx = Math.sin(st.heading), fz = Math.cos(st.heading);
  const along = dx * fx + dz * fz, lat = dx * fz - dz * fx;
  return Math.abs(along) < st.box[1] && Math.abs(lat) < st.w / 2 + .6 && Math.abs(angleDiff(s.heading, st.heading)) < .5;
}
export function makePrecisionRun(course, tierId = 'rookie') {
  const tier = TIERS[tierId] || TIERS.rookie, path = course.path, gates = course.gates;
  const R = { tier, stage: 'idle', t: 0, count: 0, idx: 0, next: 0, pen: { contact: 0, offroad: 0, trap: 0, miss: 0, wide: 0 }, contacts: 0, faults: [], trapSpeed: null,
    passed: [], section: 0, lastContacts: null, prev: null, stopT: 0, result: null, voidWhy: null, sectionTimes: [], s: 0, offT: 0 };
  const sectionAt = s => { let k = 0; course.sections.forEach((sec, i) => { if (s >= sec.s0) k = i; }); return k; };
  const total = () => R.pen.contact + R.pen.offroad + R.pen.trap + R.pen.miss + R.pen.wide;
  R.penalties = total;
  R.update = (s, dt) => {
    const ev = [];
    if (R.stage === 'done' || R.stage === 'void') return ev;
    if (R.stage === 'idle' || R.stage === 'armed') {
      const why = checkEntry(s, tier), inBox = inStartBox(course, s);
      if (R.stage === 'idle' && !why && inBox && Math.abs(s.speed) < .8) { R.stage = 'armed'; R.count = 3; ev.push({ kind: 'armed' }); }
      else if (R.stage === 'armed') {
        if (why || !inBox) { R.stage = 'idle'; ev.push({ kind: 'falsestart', why: why || 'Left the start box.' }); return ev; }
        if (Math.abs(s.speed) > 1.2 && R.count > 0) { R.stage = 'idle'; ev.push({ kind: 'falsestart', why: 'Moved before the green light.' }); return ev; }
        const before = Math.ceil(R.count); R.count -= dt;
        if (Math.ceil(R.count) < before && R.count > 0) ev.push({ kind: 'count', n: Math.ceil(R.count) });
        if (R.count <= 0) { R.stage = 'running'; R.t = 0; R.idx = nearestOnPath(path, s.x, s.z).i; R.next = 0; R.lastContacts = s.contacts; R.prev = { x: s.x, z: s.z }; ev.push({ kind: 'go' }); }
      }
      return ev;
    }
    if (R.stage === 'running') {
      R.t += dt;
      // where along the course (a window round the last index, so a hairpin's far side is not picked)
      const n = nearestOnPath(path, s.x, s.z, R.idx - 15, R.idx + 40); R.idx = n.i; R.s = path.S[n.i];
      const secIdx = sectionAt(R.s), clean = course.sections[secIdx]?.id === 'clean' ? 2 : 1;
      if (secIdx !== R.section) { R.sectionTimes[R.section] = R.t; R.section = secIdx; ev.push({ kind: 'section', index: secIdx, name: course.sections[secIdx].name, brief: course.sections[secIdx].brief }); }
      // voids
      const voidWith = why => { R.stage = 'void'; R.voidWhy = why; ev.push({ kind: 'void', why }); return ev; };
      if (s.bike) return voidWith('Bikes are not allowed.');
      if (s.airborne) return voidWith('Flying voids the run: stay on the ground.');
      if (s.wanted) return voidWith('Police chase: a wanted star voids the run.');
      if (s.place !== 'roam' || s.mode !== 'driving') return voidWith('You left the car.');
      if (n.d > 28) return voidWith('Left the course: follow the pylons and arrows.');
      // contacts and off-road (doubled in the Clean Line section)
      const dc = Math.max(0, (s.contacts ?? 0) - (R.lastContacts ?? 0)); R.lastContacts = s.contacts;
      if (dc) { R.contacts += dc; R.pen.contact += dc * tier.contact * clean; ev.push({ kind: 'contact', cost: dc * tier.contact * clean }); R.faults.push({ t: R.t, what: 'contact', cost: dc * tier.contact * clean }); }
      if (R.contacts > tier.maxContacts) return voidWith(`More than ${tier.maxContacts} contacts.`);
      // off the road: counted after .25 s continuously off (a wheel brushing the kerb line costs nothing)
      R.offStreak = !s.onRoad && Math.abs(s.speed) > 2 ? (R.offStreak || 0) + dt : 0;
      if (R.offStreak > .25) { R.pen.offroad += dt * tier.offroad * clean; R.offT += dt; }
      // gates in order: crossing the gate's line (signed distance along its heading turns positive)
      const pos = { x: s.x, z: s.z };
      while (R.next < gates.length) {
        const gt = gates[R.next], fx = Math.sin(gt.heading), fz = Math.cos(gt.heading);
        const a0 = (R.prev.x - gt.x) * fx + (R.prev.z - gt.z) * fz, a1 = (pos.x - gt.x) * fx + (pos.z - gt.z) * fz, lat = Math.abs((pos.x - gt.x) * fz - (pos.z - gt.z) * fx);
        const crossed = a0 < 0 && a1 >= 0 && lat < gt.half + 12, beyond = R.s > gt.s + 30;
        if (!crossed && !beyond) break;
        R.next++;
        if (gt.kind === 'start') { R.passed.push(gt.id); continue; }
        if (!crossed) {
          if (tier.voidMiss) return voidWith(`Missed the ${gt.name} gate.`);
          R.pen.miss += tier.miss; R.faults.push({ t: R.t, what: 'missed ' + gt.name, cost: tier.miss }); ev.push({ kind: 'miss', gate: gt, cost: tier.miss }); continue;
        }
        if (lat > gt.half) { R.pen.wide += tier.wide; R.faults.push({ t: R.t, what: 'wide at ' + gt.name, cost: tier.wide }); ev.push({ kind: 'wide', gate: gt, cost: tier.wide, by: lat - gt.half }); }
        else ev.push({ kind: 'gate', gate: gt });
        R.passed.push(gt.id);
        if (gt.kind === 'trap') {
          R.trapSpeed = Math.abs(s.speed); const over = (R.trapSpeed - tier.trap) * 3.6;
          if (over > 0) { const c = Math.round(over * tier.trapCost * 10) / 10; R.pen.trap += c; R.faults.push({ t: R.t, what: `trap ${Math.round(R.trapSpeed * 3.6)} km/h`, cost: c }); }
          ev.push({ kind: 'trap', speed: R.trapSpeed, limit: tier.trap, cost: over > 0 ? Math.round(over * tier.trapCost * 10) / 10 : 0 });
        }
        if (gt.kind === 'finish') { R.sectionTimes[R.section] = R.t; R.stage = 'stopping'; R.finishT = R.t; R.stopT = 0; ev.push({ kind: 'finish', t: R.t }); break; }
      }
      R.prev = pos;
      return ev;
    }
    if (R.stage === 'stopping') {
      // the precision stop: come to rest in the box within 8 s; the bonus shrinks with the distance from its centre
      R.stopT += dt;
      const dc = Math.max(0, (s.contacts ?? 0) - (R.lastContacts ?? 0)); R.lastContacts = s.contacts;
      if (dc) { R.contacts += dc; R.pen.contact += dc * tier.contact * 2; R.faults.push({ t: R.t, what: 'contact', cost: dc * tier.contact * 2 }); }
      if (Math.abs(s.speed) < .3 || R.stopT > 8) {
        const st = course.stop, dx = s.x - st.x, dz = s.z - st.z, fx = Math.sin(st.heading), fz = Math.cos(st.heading);
        const off = Math.hypot(dx * fx + dz * fz, (dx * fz - dz * fx) * .5), stopped = Math.abs(s.speed) < .3;
        const bonus = stopped ? Math.max(0, Math.round(tier.stopBonus * (1 - off / tier.stopTol) * 10) / 10) : 0;
        const score = Math.round((R.finishT + total() - bonus) * 100) / 100;
        R.result = { tier: tier.id, time: Math.round(R.finishT * 100) / 100, penalties: Math.round(total() * 100) / 100, bonus, score, stopOff: Math.round(off * 100) / 100, stopped,
          contacts: R.contacts, offroad: Math.round(R.offT * 10) / 10, trapSpeed: R.trapSpeed, faults: R.faults, sections: R.sectionTimes.map(v => Math.round(v * 100) / 100),
          clean: R.contacts === 0 && R.pen.offroad === 0 && R.pen.miss === 0 && R.pen.wide === 0 && R.pen.trap === 0, medal: medalFor(course, tier.id, score) };
        R.stage = 'done'; ev.push({ kind: 'result', result: R.result });
      }
    }
    return ev;
  };
  return R;
}
export function medalFor(course, tierId, score) {
  const m = course.medals?.[tierId]; if (!m) return null;
  return score <= m.gold ? 'gold' : score <= m.silver ? 'silver' : score <= m.bronze ? 'bronze' : null;
}
// the best result per tier (localStorage, its own key: it touches no career / economy state)
const BEST_KEY = 'slipstream-grove-activities-v1';
export function loadBest(storage) {
  let best = {}; try { best = JSON.parse(storage.getItem(BEST_KEY)) || {}; } catch {}
  return {
    get: id => best[id] || null, all: () => best,
    offer(id, result) { const cur = best[id]; if (cur && cur.score <= result.score) return false; best[id] = { score: result.score, time: result.time, penalties: result.penalties, medal: result.medal, clean: result.clean, at: Date.now() }; try { storage.setItem(BEST_KEY, JSON.stringify(best)); } catch {} return true; }
  };
}

/* ------------------------------------------------------------------------------------- Chop Shop objective
 * chopObjective(snap) -> { step, title, detail } for the tracker; snap is built by the page from phase2 each frame:
 *   { place, mode, inStolen, theft: { stage, hits, steps, alarm } | null, wanted, stolenParked: { dist, inBay } | null,
 *     inBay, speed, nearCounter, shopDist, hotspotDist, hotspotName, damage, payout, fullPayout, route }
 * makeChopTracker() watches the snapshots and reports a failed delivery with its reason (and a successful one). */
export function chopObjective(s) {
  if (s.place !== 'roam') return null;
  if (s.theft) {
    const t = s.theft;
    if (t.stage === 'fight') return { step: 'fight', title: 'Fight off the driver', detail: `Face them and punch (V or click). Back away when they wind up: ${3 - (t.hits || 0)} hit${3 - (t.hits || 0) === 1 ? '' : 's'} and they win.` };
    if (t.stage === 'ready') return { step: 'hotwire', title: 'Hotwire the car', detail: 'Go back to the driver\'s door and press E.' };
    return { step: 'ignite', title: `Hotwire · ${t.steps || 0} / 3`, detail: 'Press E (or Tap) while the needle is inside the green mark. A miss sets off the alarm and calls the police.' };
  }
  if (s.inStolen) {
    if (s.wanted) return { step: 'escape', title: 'Lose the police', detail: `The shop won't deal while you're wanted. Break line of sight: side streets, trees and buildings. ${s.route ? 'Try ' + s.route + '.' : ''}`, tone: 'warn' };
    if (s.inBay && Math.abs(s.speed) > .4) return { step: 'stop', title: 'Stop in the bay', detail: 'Come to a stop between the yellow lines.' };
    if (s.inBay) return { step: 'exit', title: 'Get out', detail: 'Press E to step out, then walk to the counter under the green COUNTER sign.' };
    if (s.shopDist < 25) return { step: 'park', title: 'Pull into the drop-off bay', detail: 'Drive through the open door and stop between the yellow lines.' };
    return { step: 'deliver', title: `Deliver to the Chop Shop · ${Math.round(s.shopDist)} m`, detail: `${s.route ? 'Suggested: ' + s.route + '. ' : ''}Follow the arrows. ${s.payout == null ? '' : s.payout < s.fullPayout ? `Damage has cut the payout to $${s.payout.toLocaleString('en-US')} (undamaged $${s.fullPayout.toLocaleString('en-US')}).` : `Worth $${s.payout.toLocaleString('en-US')} undamaged: every hit lowers it.`}` };
  }
  if (s.stolenParked) {
    const p = s.stolenParked;
    if (s.wanted) return { step: 'escape', title: 'Lose the police', detail: 'You cannot sell while wanted. Get back in the car and break line of sight.', tone: 'warn' };
    if (!p.inBay) return { step: 'rebay', title: 'The car is not in the bay', detail: `It's parked ${p.dist < 30 ? 'outside the yellow lines' : Math.round(p.dist) + ' m away'}. Get back in (E) and stop inside the bay.`, tone: 'warn' };
    return { step: 'counter', title: 'Walk to the counter', detail: s.nearCounter ? 'Press E to sell the car.' : 'Follow the green arrows on the floor to the COUNTER sign inside.' };
  }
  return { step: 'find', title: 'Steal a car for the Chop Shop', detail: s.hotspotName ? `Nearest hot spot: ${s.hotspotName}, ${Math.round(s.hotspotDist)} m (orange on the map). Walk up to a parked car and press E.` : 'Walk up to a parked car and press E.' };
}
export function makeChopTracker() {
  const T = { had: false, carRef: null, t: 0, hotspot: null, lastBust: 0, lastPlace: 'roam' };
  T.update = (s, dt) => {
    const ev = [];
    const holding = s.inStolen || !!s.stolenParked;
    if (holding && !T.had) { T.had = true; T.carRef = s.carRef; T.t = 0; T.hotspot = s.hotspotNear || null; ev.push({ kind: 'started' }); }
    if (T.had) T.t += dt;
    if (T.had) {
      const fail = (why, detail) => { T.had = false; T.carRef = null; ev.push({ kind: 'fail', why, detail }); };
      if (s.sold) { T.had = false; ev.push({ kind: 'delivered', payout: s.sold, t: T.t }); }
      else if (s.busted) fail('Busted', 'A police unit stayed within 7 m of you, stopped or on foot, for 3 seconds. Keep moving and break line of sight until the stars go.');
      else if (s.place === 'garage' && T.lastPlace !== 'garage') fail('Delivery abandoned', 'You went to the garage: the stolen car was left behind.');
      else if (s.destroyed) fail('Car wrecked', 'The stolen car is destroyed. The shop only buys cars that still drive in: find another.');
      else if (holding && s.carRef && T.carRef && s.carRef !== T.carRef) { T.carRef = s.carRef; ev.push({ kind: 'warn', why: 'Swapped cars', detail: 'The last stolen car was left behind; this one counts now.' }); }
      else if (!holding) fail('Car lost', 'The stolen car is gone (you left it or took another).');
      else if (s.stolenParked && s.stolenParked.dist > 90 && !T.farWarned) { T.farWarned = true; ev.push({ kind: 'warn', why: 'Car left behind', detail: 'You walked away from the stolen car: it is still where you left it.' }); }
      if (s.stolenParked && s.stolenParked.dist < 40) T.farWarned = false;
    }
    if (s.counterRefusal) ev.push({ kind: 'refused', why: s.counterRefusal });
    T.lastPlace = s.place;
    return ev;
  };
  return T;
}
// why the counter would refuse right now (so the tracker can say it before the player asks)
export function counterRefusal(s) {
  if (!s.stolenParked) return 'No stolen car in the bay: drive one in first.';
  if (s.wanted) return 'Lose the police first: the shop won\'t deal while you\'re wanted.';
  if (!s.stolenParked.inBay) return 'Park the car between the yellow lines first.';
  return null;
}
